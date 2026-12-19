from playwright.sync_api import sync_playwright
import sys,io,wave,math,struct
with sync_playwright() as pw:
 engine=sys.argv[1]
 b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(channel='chrome')
 p=b.new_page(viewport={'width':375,'height':750},has_touch=True,is_mobile=True)
 p.set_default_timeout(10000)
 p.on('pageerror',lambda error:print('Page error',error))
 p.on('console',lambda msg:print('MEDIA',msg.text[:150]))
 p.add_init_script("""const AudioCtor=window.Audio
 window.Audio=function(){
  window.media=new AudioCtor()
  for(const k of ['play','playing','error','pause','ended','stalled'])media.addEventListener(k,()=>console.log(k,media.src,media.currentTime))
  const play=media.play.bind(media)
  window.blockFirst=localStorage.alfaInput==='keyboard'
  media.play=()=>window.blockFirst?Promise.reject(new DOMException('Blocked','NotAllowedError')):play().catch(e=>{console.log('FAIL',String(e));throw e})
  return media
 }
 document.addEventListener('click',e=>console.log('click',e.target.id),true)""")
 p.route('https://openrouter.ai/**',lambda r:r.abort())
 # The reserve now uses the same synthesized voice as the live questions.
 buf=io.BytesIO()
 with wave.open(buf,'wb') as wav:
  wav.setparams((1,2,16000,0,'NONE',''))
  wav.writeframes(b''.join(struct.pack('<h',int(1500*math.sin(i*.1))) for i in range(48000)))
 def speech(route):
  text=route.request.post_data_json['input']
  if 'Lettre ' not in text and '[playful]' not in text:return route.abort()
  route.fulfill(headers={'Access-Control-Allow-Origin':'*'},body=buf.getvalue(),content_type='audio/wav')
 p.route('**/audio/speech',speech)
 p.add_init_script("if(!localStorage.alfaPlayers)localStorage.alfaInput='keyboard'")
 p.goto('http://127.0.0.1:3000')
 p.fill('#password','test-only')
 p.tap('#enter')
 assert p.locator('#testSound,#soundCheck,#keys,#mic').count()==0
 assert p.locator('.flags button svg').count()==2
 p.tap('#play')
 p.wait_for_selector('#audioGate[open]')
 assert p.inner_text('time')=='3:00'
 p.tap('#activate')
 p.wait_for_function("document.querySelector('#audioHint').textContent.includes('bloquée')")
 p.evaluate('window.blockFirst=false')
 p.tap('#activate')
 p.wait_for_selector('#audioGate',state='hidden')
 print(engine,'OK activation audio après blocage')
 p.wait_for_function("media.src.startsWith('blob:')&&media.playbackRate===1.5&&!media.paused&&media.currentTime>0.2&&document.querySelector('#rail .current')")
 # Sample inside playback, independent of WebKit automation latency.
 p.evaluate("""()=>{
  window.frostSamples=[]
  const collect=()=>{
   if(document.querySelector('#round.banter') && media.currentTime>0.1 && media.src.startsWith('blob:') && media.playbackRate===1 && !media.paused){
    frostSamples.push([media.currentTime,document.querySelector('time').textContent,document.querySelector('#bar').style.width,document.querySelector('#question').textContent])
   }
  }
  media.addEventListener('timeupdate',collect)
  window.frostTimer=setInterval(collect,40)
 }""")
 for i in range(6):
  p.wait_for_timeout(350)
  p.tap('#pass')
  if i==0:
   p.wait_for_function("frostSamples.length>1 && frostSamples.at(-1)[0]-frostSamples[0][0]>=.45")
   assert p.inner_text('#letter')=='B'
   samples=p.evaluate("()=>{clearInterval(frostTimer);return frostSamples}")
   assert all(x[3]=='' for x in samples),samples
   assert len(set(tuple(x[1:]) for x in samples))==1,samples
   print(engine,'OK chrono et barre figés pendant la blague')
   p.tap('#repeat')
   p.wait_for_function("media.src.startsWith('blob:')&&media.playbackRate===1.5&&!media.paused&&media.currentTime>0.2")
   p.wait_for_function("document.querySelector('#question').textContent.length>0")
 assert p.inner_text('#letter')=='G'
 assert p.locator('#rail .miss').count()==4
 assert p.locator('#rail .current').bounding_box()['y']>p.locator('#rail .miss').last.bounding_box()['y']
 print(engine,'Lecture question, correction et défilement vertical OK')
 # Feed two synthetic spoken bursts into one stream and count permission requests.
 p.add_init_script("""window.opens=0
 Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{
   window.opens++
   const ctx=window.fakeCtx=new AudioContext()
   const dest=ctx.createMediaStreamDestination()
   window.track=dest.stream.getAudioTracks()[0]
   window.burst=()=>{
    const tone=ctx.createBufferSource(),r=ctx.sampleRate
    tone.buffer=ctx.createBuffer(1,Math.round(r*.32),r)
    const data=tone.buffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=.18*Math.sin(i*2*Math.PI*(180+60*i/r)/r)+.07*Math.sin(i*2*Math.PI*620/r)
    tone.connect(dest);tone.start()
   }
   ctx.resume()
   return dest.stream
 }}})""")
 p.route('**/audio/transcriptions',lambda r:r.fulfill(headers={'Access-Control-Allow-Origin':'*'},json={'text':'je passe'}))
 p.evaluate("localStorage.alfaInput='microphone'")
 p.reload();p.wait_for_selector('main:not([inert])')
 p.tap('#play');p.tap('#sound')
 p.wait_for_timeout(1800)
 print('MICRO',p.evaluate("[opens, window.fakeCtx?.state, window.track?.readyState,document.body.innerText.slice(-230)]"))
 for letter in ['B','C']:
  p.wait_for_selector('.live')
  p.evaluate('burst()')
  p.wait_for_function("document.querySelector('#letter').textContent==='"+letter+"'",timeout=5000)
 assert p.evaluate('opens')==1
 p.tap('#pause')
 p.wait_for_timeout(400)
 p.tap('#quit')
 assert p.evaluate('track.readyState')=='ended'
 print(engine,'MICRO test v3 1 ouverture, 2 réponses, fermeture OK')
