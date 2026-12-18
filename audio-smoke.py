from playwright.sync_api import sync_playwright
import sys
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
  media.play=()=>play().catch(e=>{console.log('FAIL',String(e));throw e})
  return media
 }
 document.addEventListener('click',e=>console.log('click',e.target.id),true)""")
 p.route('https://openrouter.ai/**',lambda r:r.abort())
 p.goto('http://127.0.0.1:3000')
 p.fill('#password','test-only')
 p.tap('#enter')
 p.tap('#testSound')
 p.tap('#testBuzz')
 p.tap('#testCrowd')
 p.tap('#testVoice')
 p.wait_for_function('media.currentTime>0.3 && !media.muted && media.volume>0')
 print(engine,'Lecture test',p.evaluate('media.currentTime'))
 p.wait_for_function('media.ended')
 print(engine,'Lecture complète',p.evaluate('media.currentTime'))
 p.wait_for_timeout(450)
 p.tap('#closeSound');p.tap('#keys')
 p.wait_for_timeout(400)
 p.tap('#play')
 p.wait_for_timeout(1550)
 print('STATE',p.inner_text('body')[:400])
 p.wait_for_function("media.src.includes('audio.mp3')&&media.currentTime>0.2&&document.querySelector('#rail .current')")
 # Sample inside playback, independent of WebKit automation latency.
 p.evaluate("""()=>{
  window.frostSamples=[]
  const collect=()=>{
   if(document.querySelector('#round.banter') && media.currentTime>0.1 && /reply|chuckle/.test(media.src)){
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
   p.wait_for_function("media.src.includes('audio.mp3')&&media.currentTime>0.2")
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
 p.reload();p.wait_for_selector('main:not([inert])')
 p.tap('#sound')
 p.wait_for_timeout(400)
 p.tap('#play')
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
