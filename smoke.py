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
 p.goto('http://127.0.0.1:3000')
 p.wait_for_selector('#mic.on')
 p.screenshot(path='docs/accueil.jpg',quality=91)
 p.click('#play')
 p.wait_for_selector('#letter')
 p.wait_for_timeout(1200)
 p.click('#listen')
 p.wait_for_selector('.live')
 p.screenshot(path='docs/plateau.jpg',quality=91)
 p.evaluate("say('zoo')")
 assert '→' in p.inner_text('#feedback')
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
 p.reload()
 p.click('#sound');p.click('#play')
 p.wait_for_selector('.live')
 p.evaluate("say('à vos cas')" if 'guacamole' in p.inner_text('#question') else "say('aiguille')")
 assert p.inner_text('#score')=='1'
 assert not errors,errors
 print('OK micro, clavier, pause, dictée, score')
 p.route('**/api/status',lambda r:r.fulfill(json={'active':True}))
 p.route('**/api/judge',lambda r:r.fulfill(json=True))
 p.clock.install()
 p.reload()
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
