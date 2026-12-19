let ctx,source,enabled=true,serial=0,done,objectURL,timer
const questionRate=1.5,overlap=1.3
let overlapTimer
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
// One shuffled cycle per pool. Never repeat the clip at a cycle boundary.
export function cycle(files,random=Math.random){
 let pool=[],last
 return ()=>{
  if(!pool.length)pool=[...files]
  const choices=pool.length===1?pool:pool.filter(x=>x!==last)
  last=choices[Math.floor(random()*choices.length)]
  pool.splice(pool.indexOf(last),1)
  return last
 }
}
const short=[1,2,3,4].map(n=>'public-'+n+'.mp3')
const long=['public-5.mp3','public-6.mp3','public.mp3']
const cheer=cycle(short),ovation=cycle(long)
let crowd,crowdGain,cheerTimer
// The timer belongs to this playback only, including when the player interrupts.
export function cheerAfterSpeech(){
 clearTimeout(cheerTimer)
 const id=serial
 cheerTimer=setTimeout(()=>{
  if(id===serial&&enabled)applause(false,true)
 },450)
}
function fadeCrowd(target,duration){
 const t=ctx.currentTime,gain=crowdGain.gain
 if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(t)
 else{
  const current=gain.value
  gain.cancelScheduledValues(t)
  gain.setValueAtTime(current,t)
 }
 gain.linearRampToValueAtTime(target,t+duration)
}
export function warmCrowd(){
 return Promise.all([...short,...long].map(preload))
}
export function hush(){
 clearTimeout(cheerTimer)
 if(!crowd)return
 const t=ctx.currentTime
 fadeCrowd(0,.07)
 crowd.stop(t+.09)
 crowd=crowdGain=null
}
export function applause(final=false,underVoice=false){
 if(!enabled)return
 unlock();hush()
 const file=final?ovation():cheer()
 const clip=buffers.get(file)?.buffer
 if(!clip||!ctx)return
 const node=crowd=ctx.createBufferSource()
 crowdGain=ctx.createGain()
 const t=ctx.currentTime
 crowdGain.gain.setValueAtTime(0,t)
 crowdGain.gain.linearRampToValueAtTime(final ? .85 : underVoice ? .32 : .46,t+.6)
 node.buffer=clip
 node.connect(crowdGain).connect(ctx.destination)
 node.onended=()=>{if(node===crowd)crowd=crowdGain=null}
 node.start()
}
export async function startCrowd(){
 if(!enabled)return
 unlock();hush();warmCrowd()
 player.src=ovation()
 player.playbackRate=1
 let timeout
 try{
  await Promise.race([player.play(),new Promise((_,reject)=>{
   timeout=setTimeout(()=>reject(new DOMException('Audio','TimeoutError')),5000)
  })])
 }catch(error){
  if(error.name==='NotAllowedError'||error.name==='TimeoutError')throw error
  // An unavailable audience clip must not suppress the host.
 }finally{clearTimeout(timeout)}
}
export async function decode(data){
 const type=new Uint8Array(data)[0]===82?'audio/wav':'audio/mpeg'
 const blob=new Blob([data],{type})
 const buffer=await context()?.decodeAudioData(data.slice(0)).catch(()=>null)
 return {blob,buffer}
}
export function preload(file){
 if(typeof file!=='string'||!file)return
 if(buffers.has(file))return buffers.get(file)
 const loading=fetch(file).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()}).then(decode)
 .then(clip=>{buffers.set(file,clip);return clip}).catch(()=>{buffers.delete(file)})
 buffers.set(file,loading)
 return loading
}
let mediaGain,bufferGain,utterance
function prepareVolume(){
 // Some mobile browsers ignore element volume. Route through Web Audio there.
 if(mediaGain||ctx?.state!=='running')return
 try{
  player.volume=.5
  if(player.volume===.5)return
 }catch{}finally{try{player.volume=1}catch{}}
 try{
  const gain=ctx.createGain()
  gain.connect(ctx.destination)
  ctx.createMediaElementSource(player).connect(gain)
  mediaGain=gain
 }catch{}
}
function voiceVolume(value){
 const gain=bufferGain||mediaGain
 if(gain)gain.gain.value=value
 else try{player.volume=value}catch{}
 if(utterance)utterance.volume=value
}
export function lowerQuestion(){
 voiceVolume(.5)
}
function play(buf,rate=1,volume=1){
 const node=ctx.createBufferSource(),gain=ctx.createGain()
 bufferGain=gain
 node.buffer=buf;node.playbackRate.value=rate;gain.gain.value=volume
 node.connect(gain).connect(ctx.destination);node.start()
 return node
}
export function mute(){
 enabled=!enabled
 if(!enabled){hush();const cb=done;stop();cb?.()}
 else unlock()
 return enabled
}
function detach(){
 clearTimeout(overlapTimer)
 clearTimeout(timer)
 player.onended=player.onerror=player.onplaying=null
 player.pause()
 if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null}
}
export function stop(){
 clearTimeout(cheerTimer)
 serial++;done=null;detach()
 if(source){source.onended=null;source.stop();source=null}
 bufferGain=null;utterance=null
 voiceVolume(1)
 window.speechSynthesis?.cancel()
}
export function speak(text,file,cb,onStart,onAnswerWindow){
 stop()
 if(!enabled){onStart?.();return cb()}
 unlock()
 const id=serial,clip=typeof file==='string'?buffers.get(file):file
 const rate=onAnswerWindow?questionRate:1
 let opened=false
 function openWindow(){
  if(id!==serial||opened)return
  opened=true
  clearTimeout(overlapTimer)
  onAnswerWindow?.()
 }
 function followMedia(){
  if(!onAnswerWindow||opened||id!==serial||fallbackUsed)return
  clearTimeout(overlapTimer)
  // Use actual playback progress, including pauses and buffering.
  const remaining=(player.duration-player.currentTime)/rate
  if(player.currentTime>=.12&&Number.isFinite(remaining)&&remaining<=overlap)return openWindow()
  overlapTimer=setTimeout(followMedia,40)
 }
 let started=false
 function begin(){
  if(serial!==id||started)return
  started=true
  if(crowdGain)fadeCrowd(.14,.14)
  onStart?.()
 }
 function blocked(){if(id===serial){clearTimeout(timer);window.dispatchEvent(new Event('audio-blocked'))}}
 done=cb
 function finish(){
  if(serial!==id)return
  if(onAnswerWindow&&!started)return blocked()
  stop();cb()
 }
 function failed(){
  if(serial!==id)return
  if(onAnswerWindow)return blocked()
  finish()
 }
 function synthetic(){
  if(serial!==id)return
  clearTimeout(timer)
  if(!window.speechSynthesis)return failed()
  const line=utterance=new SpeechSynthesisUtterance(text)
  line.lang=document.documentElement.lang;line.rate=onAnswerWindow?rate:1.15
  const voices=speechSynthesis.getVoices().filter(v=>v.lang.startsWith('fr'))
  line.voice=voices.find(v=>v.lang===line.lang)||voices[0]||null
  line.onend=finish;line.onerror=e=>e.error==='not-allowed'?blocked():failed()
  line.onstart=()=>{
   if(id!==serial)return
   clearTimeout(timer);begin()
   // SpeechSynthesis has no duration. Use word boundaries when available.
   if(onAnswerWindow)overlapTimer=setTimeout(openWindow,Math.max(150,1000*(text.length/(16*line.rate)-overlap)))
  }
  if(onAnswerWindow)line.onboundary=e=>{
   if(e.charIndex>0&&text.slice(e.charIndex).trim().split(/\s+/).length<=4)openWindow()
  }
  timer=setTimeout(()=>{if(!started)failed()},5000)
  speechSynthesis.speak(line)
 }
 let fallbackUsed=false
 function fallback(){
  if(id!==serial||fallbackUsed)return
  fallbackUsed=true;detach()
  if(ctx?.state==='running'&&clip?.buffer){
   source=play(clip.buffer,rate);source.onended=finish;begin()
   if(onAnswerWindow)overlapTimer=setTimeout(openWindow,Math.max(120,1000*(clip.buffer.duration/rate-overlap)))
  }else synthetic()
 }
 if(!file)return synthetic()
 // Keep a single media element across gestures and microphone interruptions on iOS.
 if(onAnswerWindow)prepareVolume()
 player.src=typeof file==='string'?file:(objectURL=URL.createObjectURL(clip.blob))
 player.preservesPitch=true
 player.playbackRate=rate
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
  clearTimeout(timer)
  lastTime=-1;followMedia();watch()
 }
 timer=setTimeout(watch,3000)
 player.play().catch(e=>e.name==='NotAllowedError'?blocked():fallback())
}
function note(hz,delay,duration,vol=.06,type='sine',to=hz){
 const osc=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+delay
 osc.type=type;osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(to,t+duration)
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
 osc.connect(g).connect(ctx.destination);osc.start(t);osc.stop(t+duration)
}
export function fx(name){
 if(!enabled||!ctx)return
 if(name==='bad'){
  // Two close brass-like reeds with a soft cut, audible on small speakers.
  const t=ctx.currentTime,env=ctx.createGain(),filter=ctx.createBiquadFilter()
  filter.type='lowpass';filter.frequency.value=1550
  filter.connect(env).connect(ctx.destination)
  env.gain.setValueAtTime(0,t)
  env.gain.linearRampToValueAtTime(.092,t+.012)
  env.gain.linearRampToValueAtTime(.064,t+.22)
  env.gain.linearRampToValueAtTime(0,t+.33)
  for(const hz of [147,154]){
   const reed=ctx.createOscillator()
   reed.type='square';reed.frequency.setValueAtTime(hz,t)
   reed.frequency.linearRampToValueAtTime(hz*.87,t+.3)
   reed.connect(filter);reed.start(t);reed.stop(t+.34)
  }
  return
 }
 if(name==='pass'){note(520,0,.13,.05,'sine',330);return}
 if(name==='tick'){note(1360,0,.08,.025);return}
 if(name==='beat'){note(95,0,.29,.038,'sine',48);note(330,.23,.1,.009);return}
 const seq={start:[330,494,660,784,988],good:[784,1175],end:[392,494,587,784,988,1175,1568]}[name]
 seq.forEach((f,i)=>{note(f,i*.079,.42,.065,'triangle');note(f/2,i*.079,.39,.045)})
 if(name==='end')applause(true)
}
