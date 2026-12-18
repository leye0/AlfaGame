from playwright.sync_api import sync_playwright
import sys,base64
with sync_playwright() as pw:
 engine=sys.argv[1]
 b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(channel='chrome')
 p=b.new_page(viewport={'width':375,'height':750},has_touch=True,is_mobile=True,reduced_motion='reduce')
 p.set_default_timeout(12000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto('http://127.0.0.1:3000')
 colors=['#155dec','#b91045','#1be','#246','#f78','#b12']
 pics=p.evaluate("""colors=>colors.map(color=>{
 const c=document.createElement('canvas');c.width=c.height=120
 const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,120,120)
 g.font='80px sans-serif';g.fillText('🙂',8,88);return c.toDataURL()
 })""",colors)
 calls=[]
 def mock(r):
  data=r.request.post_data_json
  if data.get('model')!='meta/muse-image':return r.abort()
  calls.append(data)
  r.fulfill(headers={'Access-Control-Allow-Origin':'*'},json={'data':[{'media_type':'image/png','b64_json':pics[len(calls)-1].split(',')[1]}]})
 p.route('https://openrouter.ai/**',mock)
 p.fill('#password','test-only');p.tap('#enter')
 p.tap('#duel');p.tap('#france')
 for i,name in enumerate(['Ana','Luc']):
  p.fill('#nickname2' if i else '#nickname',name)
  p.set_input_files('#file'+str(i),{'name':'test.png','mimeType':'image/png','buffer':base64.b64decode(pics[i].split(',')[1])})
  p.wait_for_selector('#preview'+str(i))
 p.tap('#make')
 p.wait_for_selector('#play:enabled')
 assert len(calls)==6
 p.route('**/pack.json',lambda r:r.fulfill(json=[dict(l='A',a='Acajou',q='De quel bois est fait ce meuble ?',j='')]))
 p.reload();p.wait_for_selector('main:not([inert])')
 assert p.is_visible('#preview0') and p.is_visible('#preview1')
 assert p.evaluate('document.documentElement.lang')=='fr-FR'
 if engine=='chrome':p.screenshot(path='docs/duel.jpg',quality=90)
 p.tap('#keys');p.tap('#sound');p.tap('#play')
 p.wait_for_function("document.querySelector('#question').innerText.includes('meuble')")
 p.fill('#round input','acajou');p.press('#round input','Enter')
 p.wait_for_selector('#p1.turn')
 assert p.inner_text('#score')=='1'
 p.tap('#pass');p.wait_for_selector('#p2.turn')
 assert p.inner_text('#score2')=='0' and 'Luc' in p.inner_text('#playerName')
 if engine=='chrome':p.screenshot(path='docs/duo.jpg',quality=90)
 p.tap('#pause');p.tap('#quit')
 assert len(calls)==6 and not errors,errors
 print(engine,'OK duel et portraits')
