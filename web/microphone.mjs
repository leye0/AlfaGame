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
 if(!r.ok)throw Error('Transcription HTTP '+r.status)
 return String((await r.json()).text||'').trim().slice(0,80)
}
export function segment(rate,emit,onSpeech){
 let frames=[],voiced=0,silence=0,total=0,started=false,floor=.003
 return data=>{
  let sq=0
  for(const n of data)sq+=n*n
  const energy=Math.sqrt(sq/data.length)
  const loud=energy>Math.max(.009,Math.min(.045,floor*3))
  if(!started&&!loud)floor=.92*floor+.08*energy
  frames.push(data);total+=data.length
  if(loud){voiced+=data.length;silence=0}
  else silence+=data.length
  if(!started&&voiced>=rate*.075){started=true;onSpeech()}
  if(!started){
   if(silence>rate*.08)voiced=0
   while(total>rate*.26&&frames.length>1)total-=frames.shift().length
   return
  }
  if(silence<rate*.32&&total<rate*3.6)return
  const samples=new Float32Array(total)
  let offset=0
  for(const f of frames){samples.set(f,offset);offset+=f.length}
  emit(wav(samples,rate))
 }
}
export function microphone(){
 let stream,node,source,ctx,reader,version=0,pending
 function disarm(){reader=null}
 function release(){
  version++;pending=null;disarm()
  stream?.getTracks().forEach(t=>{t.onended=null;t.stop()})
  node?.disconnect();source?.disconnect()
  stream=node=source=null
 }
 async function connect(audio,onLost,id){
  const media=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false})
  if(id!==version){media.getTracks().forEach(t=>t.stop());return}
  ctx=audio;stream=media
  const track=media.getAudioTracks()[0]
  track.onended=()=>{if(id===version){release();onLost()}}
  source=ctx.createMediaStreamSource(media)
  const processor=ctx.createScriptProcessor(1024,1,1)
  node=processor
  processor.onaudioprocess=e=>{
   if(reader&&id===version)reader(e.inputBuffer.getChannelData(0).slice())
  }
  // Output is always silence. Never monitor the input through the speakers.
  source.connect(node);node.connect(ctx.destination)
  await ctx.resume()
 }
 return {
  open(audio,onLost){
   if(pending)return pending
   if(stream)return Promise.resolve()
   const id=++version
   pending=connect(audio,onLost,id).catch(e=>{if(id===version)release();throw e})
    .finally(()=>{if(id===version)pending=null})
   return pending
  },
  arm(cb,onSpeech){
   if(!stream||stream.getAudioTracks()[0]?.readyState!=='live')return false
   reader=segment(ctx.sampleRate,bytes=>{disarm();cb(bytes)},onSpeech)
   return true
  },
  pause(value){disarm();stream?.getAudioTracks().forEach(t=>t.enabled=!value)},
  disarm,release
 }
}
