from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
 engine=sys.argv[1]
 b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(channel='chrome')
 p=b.new_page(viewport={'width':375,'height':720},has_touch=True,is_mobile=True)
 p.set_default_timeout(7500)
 p.route('https://openrouter.ai/**',lambda r:r.abort())
 p.goto('http://127.0.0.1:3000')
 p.fill('#nickname','Éloïse')
 p.fill('#password','test-only')
 p.click('#enter')
 p.wait_for_selector('#gate',state='hidden')
 p.reload()
 p.wait_for_selector('#forget')
 assert p.input_value('#nickname')=='Éloïse'
 assert p.input_value('#password')=='test-only'
 assert p.get_attribute('#password','type')=='password'
 p.fill('#password','incorrect')
 p.click('#enter')
 p.wait_for_function("document.querySelector('#warning').innerText.includes('incorrect')")
 p.reload();p.wait_for_selector('#forget')
 assert p.input_value('#password')=='test-only'
 p.click('#enter')
 p.wait_for_selector('#gate',state='hidden')
 p.reload();p.click('#forget')
 p.wait_for_selector('#forget',state='hidden')
 assert not p.input_value('#nickname') and not p.input_value('#password')
 p.reload()
 assert p.evaluate("async()=> (await import('./profile.mjs')).loadProfile()") is None
 p.uncheck('#remember')
 p.fill('#password','test-only');p.click('#enter')
 p.wait_for_selector('#gate',state='hidden')
 assert p.evaluate("async()=> (await import('./profile.mjs')).loadProfile()") is None
 print(engine,'OK profil, connexion, erreur, oubli et opt-out')
