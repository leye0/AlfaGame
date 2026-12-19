import {createVad} from './fvad.mjs'
// Hold the same stream for the whole round. No samples leave the browser
// until a short utterance has been detected in an active response window.
export function wav(samples,rate){
 const size=Math.floor(samples.length*16000/rate)
 const bytes=new Uint8Array(44+size*2),v=new DataView(bytes.buffer)
 function ascii(p,s){for(const c of s)v.setUint8(p++,c.charCodeAt(0))}
 function word(p,n){v.setUint16(p,n,true)}
 function dword(p,n){v.setUint32(p,n,true)}
 ascii(0,'RIFF');dword(4,bytes.length-8);ascii(8,'WAVEfmt ');dword(16,16)
 word(20,1);word(22,1);dword(24,16000);dword(28,32000);word(32,2);word(34,16)
 ascii(36,'data');dword(40,size*2)
 for(let i=0,j=0;i<size;i++){
  const end=Math.max(j+1,Math.floor((i+1)*rate/16000))
  let sum=0,start=j
  while(j<end)sum+=samples[j++]||0
  v.setInt16(44+i*2,Math.max(-1,Math.min(1,sum/(end-start)))*32767,true)
 }
 return bytes
}
export async function transcribe(token,bytes,signal,format='wav'){
 let binary=''
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
 const r=await fetch('https://openrouter.ai/api/v1/audio/transcriptions',{
  method:'POST',signal,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({model:'openai/whisper-large-v3-turbo',language:'fr',input_audio:{format,data:btoa(binary)}})
 })
 if(!r.ok)throw Object.assign(Error('Transcription HTTP '+r.status),{status:r.status})
 return String((await r.json()).text||'').trim()
}
// RMS of the raw signal, before normalization. Require at least 80 ms
// above -44 dBFS in addition to WebRTC's speech decision.
const minRms=10**(-44/20)
// WebRTC VAD takes exactly 20 ms of 16 kHz signed PCM, independently
// of the browser's sample rate and AudioWorklet block boundaries.
export function segment(rate,emit,onSpeech,lead=null){
 const vad=createVad(),frame=new Float32Array(Math.round(rate/50)),pcm=new Int16Array(320)
 const frames=[],votes=[]
 let pos=0,elapsed=0,started=false,finished=false,quiet=0
 function finish(){
  if(!started||finished)return false
  finished=true
  const samples=new Float32Array(frames.length*frame.length)
  let peak=.001
  frames.forEach((f,i)=>{samples.set(f,i*frame.length)})
  for(const n of samples)peak=Math.max(peak,Math.abs(n))
  if(peak<.22){
   const gain=Math.min(16,.65/peak)
   for(let i=0;i<samples.length;i++)samples[i]*=gain
  }
  // Only attach the lead-in to answers that started right away.
  // The end of the host's voice can never trigger a request on its own.
  if(lead?.length&&elapsed===frames.length*20){
   const joined=new Float32Array(lead.length+samples.length)
   joined.set(lead);joined.set(samples,lead.length)
   emit(wav(joined,rate))
  }else emit(wav(samples,rate))
  return true
 }
 function measure(){
  let sq=0
  for(let i=0,j=0;i<320;i++){
   const end=Math.floor((i+1)*frame.length/320),first=j
   let sum=0
   while(j<end)sum+=frame[j++]
   const v=sum/(end-first)
   sq+=v*v
   pcm[i]=Math.max(-1,Math.min(1,v))*32767
  }
  const level=Math.sqrt(sq/320)
  // Ignore the VAD's trailing positive frames if the signal is already silent.
  const voice=vad?vad(pcm)&&level>.003:level>.009
  return voice?level:0
 }
 // Count a continuous onset straddling the host/player boundary. Never emit
 // from the ring alone. Keep post-roll votes separate from the pre-roll.
 let early=0
 if(lead?.length&&vad){
  for(let off=lead.length%frame.length;off+frame.length<=lead.length;off+=frame.length){
   frame.set(lead.subarray(off,off+frame.length))
   early=measure()>=minRms?Math.min(3,early+1):0
  }
 }
 function analyse(){
  elapsed+=20
  const level=measure(),voice=level>0
  frames.push(frame.slice())
  if(!started){
   if(frames.length>22)frames.shift()
   votes.push(level)
   if(votes.length>12)votes.shift()
   if(!voice||elapsed>120)early=0
   if(votes.filter(Boolean).length+early<(vad?6:9))return
   if(votes.filter(v=>v>=minRms).length<Math.max(3,4-early))return
   started=true;onSpeech()
  }
  quiet=voice?0:quiet+20
  if((quiet>=680&&elapsed>=1300)||frames.length>=180)finish()
 }
 function feed(data){
  for(let offset=0;offset<data.length&&!finished;){
   const count=Math.min(data.length-offset,frame.length-pos)
   frame.set(data.subarray(offset,offset+count),pos)
   offset+=count;pos+=count
   if(pos===frame.length){pos=0;analyse()}
  }
 }
 feed.finish=finish
 return feed
}
const loaded=new WeakMap()
export function microphone(){
 let stream,node,source,ctx,reader,detect,version=0,pending,manual,limit,watch
 const live=()=>stream?.getAudioTracks()[0]?.readyState==='live'
 let lead=null
 function prime(){
  if(!live()||!ctx)return
  disarm();resume()
  const ring=new Float32Array(Math.round(ctx.sampleRate*.15))
  let written=0
  reader=data=>{
   for(const x of data)ring[written++%ring.length]=x
  }
  lead=()=>{
   const start=Math.max(0,written-ring.length),out=new Float32Array(written-start)
   for(let i=start;i<written;i++)out[i-start]=ring[i%ring.length]
   return out
  }
 }
 function disarm(){
  lead=null
  reader=detect=null
  clearTimeout(limit);clearTimeout(watch)
  const old=manual;manual=null
  if(old?.state==='recording')old.stop()
 }
 function disconnect(){
  if(node?.port)node.port.onmessage=null
  if(node&&'onaudioprocess' in node)node.onaudioprocess=null
  node?.disconnect();source?.disconnect()
  node=source=null
 }
 function release(){
  version++;pending=null;disarm()
  stream?.getTracks().forEach(t=>{t.onended=null;t.stop()})
  stream=null;disconnect()
 }
 function resume(){
  if(ctx&&ctx.state!=='running'&&ctx.state!=='closed')ctx.resume().catch(()=>{})
 }
 async function wire(id){
  if(!ctx||id!==version)return
  const accept=data=>{if(id===version&&reader)reader(data)}
  try{
   if(!ctx.audioWorklet)throw Error()
   if(!loaded.has(ctx))loaded.set(ctx,ctx.audioWorklet.addModule(new URL('./capture.mjs',import.meta.url)))
   await Promise.race([loaded.get(ctx),new Promise((_,reject)=>setTimeout(reject,1200))])
   if(id!==version)return
   node=new AudioWorkletNode(ctx,'alfa-input',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]})
   node.port.onmessage=e=>accept(e.data)
  }catch{
   if(id!==version)return
   node=ctx.createScriptProcessor(1024,1,1)
   node.onaudioprocess=e=>{if(reader)accept(e.inputBuffer.getChannelData(0).slice())}
  }
  source=ctx.createMediaStreamSource(stream)
  source.connect(node);node.connect(ctx.destination)
 }
 async function connect(audio,onLost,id){
  ctx=audio
  resume()
  const media=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true},video:false})
  if(id!==version){media.getTracks().forEach(t=>t.stop());return}
  stream=media
  if(!live())throw Error('Aucune piste')
  const track=media.getAudioTracks()[0]
  track.onended=()=>{if(id===version){release();onLost()}}
  track.onunmute=resume
  resume()
  try{await wire(id)}catch{disconnect()}
 }
 function open(audio,onLost){
  if(pending)return pending
  if(live()){resume();return Promise.resolve()}
  release()
  const id=version
  let timer
  const deadline=new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(new DOMException('Micro','TimeoutError')),12000)
  })
  pending=Promise.race([connect(audio,onLost,id),deadline])
   .catch(e=>{if(id===version)release();throw e})
   .finally(()=>{clearTimeout(timer);if(id===version)pending=null})
  return pending
 }
 function arm(cb,onSpeech,meter,quiet,prefix=null){
  if(!live())return false
  disarm();resume()
  detect=ctx&&segment(ctx.sampleRate,bytes=>{disarm();cb(bytes)},onSpeech,prefix)
  let peak=0,frames=0
  reader=data=>{
   let sq=0
   for(const n of data)sq+=n*n
   const level=Math.sqrt(sq/data.length)
   peak=Math.max(peak,level)
   if(++frames%2===0)meter(level)
   detect?.(data)
  }
  watch=setTimeout(()=>{
   if(!frames||peak<.0001){resume();quiet(stream?.getAudioTracks()[0]?.muted?'muted':frames?'silent':'stalled')}
  },2300)
  return true
 }
 // The native recorder works from the original track even if Web Audio is interrupted.
 function record(cb,fail){
  if(!live()||!window.MediaRecorder)return false
  disarm();resume()
  try{
   const mimeType=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus']
    .find(t=>MediaRecorder.isTypeSupported(t))
   const rec=manual=new MediaRecorder(stream,mimeType?{mimeType}:undefined)
   // If the Web Audio tap is working, check manual captures too.
   // Keep MediaRecorder available when Web Audio delivers no samples.
   let measured=0,loud=0
   reader=data=>{
    let sum=0
    for(const x of data)sum+=x*x
    measured+=data.length
    if(sum>=data.length*minRms*minRms)loud+=data.length
   }
   const parts=[]
   rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
   const error=()=>{if(manual===rec){disarm();fail()}}
   rec.onerror=error
   rec.onstop=async()=>{
    if(manual!==rec)return
    clearTimeout(limit)
    reader=null
    if(measured&&loud<ctx.sampleRate*.08){
     manual=null
     fail('quiet')
     return
    }
    try{
     const blob=new Blob(parts,{type:rec.mimeType})
     if(blob.size<300)return error()
     const bytes=new Uint8Array(await blob.arrayBuffer())
     if(manual!==rec)return
     manual=null
     cb(bytes,/mp4|aac/.test(rec.mimeType)?'m4a':rec.mimeType.includes('ogg')?'ogg':'webm')
    }catch{error()}
   }
   rec.start()
   limit=setTimeout(send,3600)
   return true
  }catch{disarm();return false}
 }
 function send(){
  if(manual?.state==='recording')manual.stop()
 }
 return {open,arm,record,send,live,resume,disarm,release,prime,leadIn:()=>lead?.(),
  flush(){return detect?.finish()||false},
  get recording(){return !!manual},
  pause(value){disarm();stream?.getAudioTracks().forEach(t=>t.enabled=!value);if(!value)resume()}
 }
}
