from playwright.sync_api import sync_playwright
import os
os.makedirs('docs',exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},reduced_motion="reduce")
 p.set_default_timeout(8000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("""window.SpeechRecognition=class {
 start(){window.rec=this;this.onstart()}
 abort(){}
 };window.say=(word)=>{let a=[{transcript:word}];a.isFinal=true;window.rec.onresult({resultIndex:0,results:[a]})}""")
 def unlock():
  p.fill('#password','test-only')
  p.click('#enter')
  p.wait_for_selector('#gate',state='hidden')
 p.route('https://openrouter.ai/**',lambda r:r.fulfill(headers={'Access-Control-Allow-Origin':'*'},json={'choices':[{'message':{'content':'0'}}]}))
 p.goto('http://127.0.0.1:3000')
 p.screenshot(path='docs/acces.jpg',quality=91)
 p.fill('#password','no')
 p.click('#enter')
 p.wait_for_function("document.querySelector('#warning').textContent.includes('incorrect')")
 unlock()
 p.wait_for_selector('#mic.on')
 p.screenshot(path='docs/accueil.jpg',quality=91)
 p.click('#play')
 p.wait_for_selector('#letter')
 p.wait_for_timeout(1200)
 p.click('#listen')
 p.wait_for_selector('.live')
 p.screenshot(path='docs/plateau.jpg',quality=91)
 p.evaluate("say('zoo')")
 p.wait_for_function("document.querySelector('#feedback').textContent.includes('→')")
 p.click('#pass')
 assert p.inner_text('#letter')=='B'
 p.click('#pause');p.click('#resume')
 p.click('#sound')
 p.click('#mode')
 p.fill('input','je passe');p.press('input','Enter')
 p.click('#pass')
 assert p.inner_text('#letter')=='C'
 p.click('#pause');p.click('#quit')
 p.route('**/pack.json',lambda r:r.fulfill(json=[]))
 p.reload();unlock()
 p.click('#sound');p.click('#play')
 p.wait_for_selector('.live')
 p.evaluate("say('à vos cas')" if 'guacamole' in p.inner_text('#question') else "say('aiguille')")
 assert p.inner_text('#score')=='1'
 assert not errors,errors
 print('OK micro, clavier, pause, dictée, score')

 p.route('https://openrouter.ai/**',lambda r:r.fulfill(headers={'Access-Control-Allow-Origin':'*'},json={'choices':[{'message':{'content':'1'}}]}))
 p.clock.install()
 p.reload();unlock()
 p.click('#sound');p.click('#play')
 p.wait_for_selector('.live')
 p.evaluate("say('réponse simulée')")
 p.wait_for_function("document.querySelector('#score').textContent==='1'")
 p.wait_for_selector('.live')
 p.click('#pause')
 remaining=p.inner_text('time')
 p.clock.fast_forward(12000)
 assert remaining==p.inner_text('time')
 p.click('#resume')
 p.clock.fast_forward(181000)
 p.wait_for_selector('#end')
 assert 'IA' in p.inner_text('#history')
 assert not errors,errors
 print('OK arbitrage simulé, chrono et bilan')
