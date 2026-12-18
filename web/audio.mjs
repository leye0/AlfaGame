let ctx,source,enabled=true,serial=0,done
const buffers=new Map()
export function unlock(){
 if(!ctx)ctx=new (window.AudioContext||window.webkitAudioContext)()
 ctx.resume()
}
export async function decode(data){
 if(!ctx)ctx=new (window.AudioContext||window.webkitAudioContext)()
 return ctx.decodeAudioData(data)
}
export function preload(file){
 if(typeof file!=='string')return
 if(!file||!ctx||buffers.has(file))return
 buffers.set(file,null)
 fetch(file).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(buf=>buffers.set(file,buf)).catch(()=>buffers.delete(file))
}
function play(buf,rate=1,volume=1){
 const node=ctx.createBufferSource(),gain=ctx.createGain()
 node.buffer=buf; node.playbackRate.value=rate;gain.gain.value=volume
 node.connect(gain).connect(ctx.destination);node.start()
 return node
}
export function mute(){
 enabled=!enabled
 if(!enabled){const cb=done;stop();cb?.()}
 return enabled
}
export function stop(){
 serial++;done=null
 if(source){source.onended=null;source.stop();source=null}
 window.speechSynthesis?.cancel()
}
export function speak(text,file,cb){
 stop()
 if(!enabled)return cb()
 const id=serial
 let timer
 done=cb
 function finish(){
  if(serial!==id)return
  clearTimeout(timer);stop();cb()
 }
 const buf=typeof file==="object"&&file?.duration?file:buffers.get(file)
 if(buf){
  source=play(buf,1.07);source.onended=finish
  timer=setTimeout(finish,buf.duration*1000+300)
 }else if(window.speechSynthesis){
  const line=new SpeechSynthesisUtterance(text)
  line.lang='fr-CA';line.rate=1.15
  const voices=speechSynthesis.getVoices().filter(v=>v.lang.startsWith('fr'))
  line.voice=voices.find(v=>v.lang==='fr-CA')||voices[0]||null
  line.onend=line.onerror=finish
  timer=setTimeout(finish,1800+text.length*85)
  speechSynthesis.speak(line)
 }else finish()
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
 if(name==='end'&&buffers.get('public.mp3'))play(buffers.get('public.mp3'),1,.5)
}
