from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
 engine=sys.argv[1]
 b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(channel='chrome')
 p=b.new_page(viewport={'width':375,'height':750},has_touch=True,is_mobile=True)
 p.set_default_timeout(10000)
 p.on('pageerror',lambda error:print('Page error',error))
 p.add_init_script("""const AudioCtor=window.Audio
 window.Audio=function(){return window.media=new AudioCtor()}""")
 p.route('https://openrouter.ai/**',lambda r:r.abort())
 p.goto('http://127.0.0.1:3000')
 p.fill('#password','test-only')
 p.tap('#enter')
 p.tap('#testVoice')
 p.wait_for_function('media.currentTime>0.3 && !media.muted && media.volume>0')
 print(engine,'Lecture test',p.evaluate('media.currentTime'))
 p.tap('#keys')
 p.tap('#play')
 p.wait_for_function("media.src.includes('audio.mp3')&&media.currentTime>0.2&&document.querySelector('#rail .current')")
 for i in range(6):
  p.tap('#pass')
  if i==0:
   p.wait_for_function("media.src.includes('reply.mp3')&&media.currentTime>0.2")
   assert p.inner_text('#letter')=='B'
   p.tap('#repeat')
   p.wait_for_function("media.src.includes('audio.mp3')&&media.currentTime>0.2")
 assert p.inner_text('#letter')=='G'
 assert p.locator('#rail .miss').count()==4
 assert p.locator('#rail .current').bounding_box()['y']>p.locator('#rail .miss').last.bounding_box()['y']
 print(engine,'Lecture question, correction et défilement vertical OK')
