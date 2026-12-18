let ctx,source,enabled=true,serial=0,done,objectURL,timer
const player=new Audio()
player.setAttribute('playsinline','')
player.preload='auto'
const buffers=new Map()
let capturing=false
export function captureMode(value){
 capturing=value
 session(value?'play-and-record':'playback')
 return context()
}
export function session(type){
 if(capturing)type='play-and-record'
 try{if(navigator.audioSession&&navigator.audioSession.type!==type)navigator.audioSession.type=type}catch{}
}
function context(){
 try{
  if(!ctx||ctx.state==='closed')ctx=new (window.AudioContext||window.webkitAudioContext)()
 }catch{}
 return ctx
}
export function unlock(){
 session('playback')
 context()?.resume().catch(()=>{})
}
export function startCrowd(){
 if(!enabled)return
 unlock()
 player.src='public.mp3'
 player.play().catch(()=>{})
}
export async function decode(data){
 const type=new Uint8Array(data)[0]===82?'audio/wav':'audio/mpeg'
 const blob=new Blob([data],{type})
 const buffer=await context()?.decodeAudioData(data.slice(0)).catch(()=>null)
 return {blob,buffer}
}
export function preload(file){
 if(typeof file!=='string'||!file||buffers.has(file))return
 buffers.set(file,null)
 fetch(file).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()}).then(decode)
 .then(clip=>buffers.set(file,clip)).catch(()=>buffers.delete(file))
}
function play(buf,rate=1,volume=1){
 const node=ctx.createBufferSource(),gain=ctx.createGain()
 node.buffer=buf;node.playbackRate.value=rate;gain.gain.value=volume
 node.connect(gain).connect(ctx.destination);node.start()
 return node
}
export function mute(){
 enabled=!enabled
 if(!enabled){const cb=done;stop();cb?.()}
 else unlock()
 return enabled
}
function detach(){
 clearTimeout(timer)
 player.onended=player.onerror=player.onplaying=null
 player.pause()
 if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null}
}
export function stop(){
 serial++;done=null;detach()
 if(source){source.onended=null;source.stop();source=null}
 window.speechSynthesis?.cancel()
}
export function speak(text,file,cb,onStart){
 stop()
 if(!enabled){onStart?.();return cb()}
 unlock()
 const id=serial,clip=typeof file==='string'?buffers.get(file):file
 let started=false
 function begin(){
  if(serial!==id||started)return
  started=true
  onStart?.()
 }
 const retry=document.getElementById('retryAudio')
 done=cb
 function finish(){
  if(serial!==id)return
  stop();cb()
 }
 function failed(){
  if(serial!==id)return
  retry.hidden=false;finish()
 }
 function synthetic(){
  if(serial!==id)return
  clearTimeout(timer)
  if(!window.speechSynthesis)return failed()
  const line=new SpeechSynthesisUtterance(text)
  line.lang=document.documentElement.lang;line.rate=1.15
  const voices=speechSynthesis.getVoices().filter(v=>v.lang.startsWith('fr'))
  line.voice=voices.find(v=>v.lang===line.lang)||voices[0]||null
  line.onend=finish;line.onerror=failed
  line.onstart=()=>{clearTimeout(timer);begin()}
  timer=setTimeout(()=>{if(!speechSynthesis.speaking)failed()},5000)
  speechSynthesis.speak(line)
 }
 let fallbackUsed=false
 function fallback(){
  if(id!==serial||fallbackUsed)return
  fallbackUsed=true;detach()
  if(ctx?.state==='running'&&clip?.buffer){
   source=play(clip.buffer);source.onended=finish;begin()
  }else synthetic()
 }
 if(!file)return synthetic()
 // Keep a single media element across gestures and microphone interruptions on iOS.
 player.src=typeof file==='string'?file:(objectURL=URL.createObjectURL(clip.blob))
 player.playbackRate=1
 player.onended=finish;player.onerror=fallback
 // Only recover a stalled player. Duration metadata can be wrong on mobile.
 let lastTime=-1
 function watch(){
  if(id!==serial||fallbackUsed)return
  if(player.ended)return finish()
  if(player.currentTime<=lastTime&&!document.hidden)return fallback()
  lastTime=player.currentTime
  timer=setTimeout(watch,4000)
 }
 player.onplaying=()=>{
  if(id!==serial)return
  begin()
  retry.hidden=true
  clearTimeout(timer)
  lastTime=-1;watch()
 }
 timer=setTimeout(watch,3000)
 player.play().catch(fallback)
}
function note(hz,delay,duration,vol=.06,type='sine',to=hz){
 const osc=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+delay
 osc.type=type;osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(to,t+duration)
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
 osc.connect(g).connect(ctx.destination);osc.start(t);osc.stop(t+duration)
}
export function fx(name){
 if(!enabled||!ctx)return
 if(name==='bad'){note(190,0,.19,.04,'triangle',78);note(134,0,.18,.025,'sawtooth',70);return}
 if(name==='tick'){note(1360,0,.08,.025);return}
 if(name==='beat'){note(95,0,.29,.038,'sine',48);note(330,.23,.1,.009);return}
 const seq={start:[330,494,660,784,988],good:[784,1175],end:[392,494,587,784,988,1175,1568]}[name]
 seq.forEach((f,i)=>{note(f,i*.079,.42,.065,'triangle');note(f/2,i*.079,.39,.045)})
 if(name==='end'&&buffers.get('public.mp3')?.buffer)play(buffers.get('public.mp3').buffer,1,.5)
}
