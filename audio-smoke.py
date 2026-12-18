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
 p.tap('#testVoice')
 p.wait_for_function('media.currentTime>0.3 && !media.muted && media.volume>0')
 print(engine,'Lecture test',p.evaluate('media.currentTime'))
 p.wait_for_function('media.ended')
 print(engine,'Lecture complète',p.evaluate('media.currentTime'))
 p.wait_for_timeout(450)
 p.tap('#keys')
 p.wait_for_timeout(400)
 p.tap('#play')
 p.wait_for_timeout(1550)
 print('STATE',p.inner_text('body')[:400])
 p.wait_for_function("media.src.includes('audio.mp3')&&media.currentTime>0.2&&document.querySelector('#rail .current')")
 for i in range(6):
  p.wait_for_timeout(350)
  p.tap('#pass')
  if i==0:
   p.wait_for_function("media.src.includes('reply.mp3')&&media.currentTime>0.2")
   assert p.inner_text('#letter')=='B'
   p.wait_for_timeout(350)
   p.tap('#repeat')
   p.wait_for_function("media.src.includes('audio.mp3')&&media.currentTime>0.2")
 assert p.inner_text('#letter')=='G'
 assert p.locator('#rail .miss').count()==4
 assert p.locator('#rail .current').bounding_box()['y']>p.locator('#rail .miss').last.bounding_box()['y']
 print(engine,'Lecture question, correction et défilement vertical OK')
