from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
 engine=sys.argv[1]
 b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(channel='chrome')
 p=b.new_page(viewport={'width':375,'height':750},has_touch=True,is_mobile=True,reduced_motion='reduce')
 p.set_default_timeout(20000)
 p.route('https://openrouter.ai/**',lambda r:r.abort())
 p.goto('http://127.0.0.1:3000')
 p.fill('#password','incorrect');p.tap('#enter')
 p.wait_for_function("document.querySelector('#warning').innerText.includes('incorrect')")
 p.fill('#password','test-only');p.tap('#enter')
 p.wait_for_selector('main:not([inert])')
 p.fill('#nickname','Éloïse')
 p.reload();p.wait_for_selector('main:not([inert])')
 assert p.input_value('#nickname')=='Éloïse'
 assert not p.input_value('#password') and not p.is_visible('#gate')
 p.route('**/vault.json',lambda r:r.fulfill(json=[]))
 p.reload();p.wait_for_selector('#gate')
 assert 'incorrect' in p.inner_text('#warning')
 p.unroute('**/vault.json')
 p.reload();p.tap('#logout')
 p.wait_for_selector('#gate')
 assert p.evaluate("async()=> (await import('./profile.mjs')).loadProfile()") is None
 p.tap('#remember')
 p.fill('#password','test-only');p.tap('#enter')
 p.wait_for_selector('#gate',state='hidden')
 assert p.evaluate("async()=> (await import('./profile.mjs')).loadProfile()") is None
 print(engine,'OK profil, connexion, erreur, oubli et opt-out')
