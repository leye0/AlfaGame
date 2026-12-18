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
 return String((await r.json()).text||'').trim().slice(0,80)
}
export function segment(rate,emit,onSpeech){
 let frames=[],voiced=0,silence=0,total=0,started=false,floor=.0006
 return data=>{
  let sq=0
  for(const n of data)sq+=n*n
  const energy=Math.sqrt(sq/data.length)
  const loud=energy>Math.max(.0012,Math.min(.025,floor*2.3))
  if(!started&&!loud)floor=.92*floor+.08*energy
  frames.push(data);total+=data.length
  if(loud){voiced+=data.length;silence=0}
  else silence+=data.length
  if(!started&&voiced>=rate*.055){started=true;onSpeech()}
  if(!started){
   if(silence>rate*.08)voiced=0
   while(total>rate*.26&&frames.length>1)total-=frames.shift().length
   return
  }
  if(silence<rate*.32&&total<rate*3.6)return
  const samples=new Float32Array(total)
  let offset=0
  for(const f of frames){samples.set(f,offset);offset+=f.length}
  let peak=.001
  for(const n of samples)peak=Math.max(peak,Math.abs(n))
  if(peak<.22){
   const gain=Math.min(16,.65/peak)
   for(let i=0;i<samples.length;i++)samples[i]*=gain
  }
  emit(wav(samples,rate))
 }
}
const loaded=new WeakMap()
export function microphone(){
 let stream,node,source,ctx,reader,version=0,pending,manual,limit,watch
 const live=()=>stream?.getAudioTracks()[0]?.readyState==='live'
 function disarm(){
  reader=null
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
  const media=await navigator.mediaDevices.getUserMedia({audio:true,video:false})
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
 function arm(cb,onSpeech,meter,quiet){
  if(!live())return false
  disarm();resume()
  const detect=ctx&&segment(ctx.sampleRate,bytes=>{disarm();cb(bytes)},onSpeech)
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
   const parts=[]
   rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
   const error=()=>{if(manual===rec){disarm();fail()}}
   rec.onerror=error
   rec.onstop=async()=>{
    if(manual!==rec)return
    clearTimeout(limit)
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
 return {open,arm,record,send,live,resume,disarm,release,
  get recording(){return !!manual},
  pause(value){disarm();stream?.getAudioTracks().forEach(t=>t.enabled=!value);if(!value)resume()}
 }
}
