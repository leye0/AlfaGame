from playwright.sync_api import sync_playwright
import sys,base64
with sync_playwright() as pw:
 engine=sys.argv[1]
 b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(channel='chrome')
 p=b.new_page(viewport={'width':375,'height':750},has_touch=True,is_mobile=True,reduced_motion='reduce')
 p.set_default_timeout(12000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("localStorage.alfaInput='keyboard';if(!localStorage.alfaPlayers)localStorage.alfaPlayers=JSON.stringify({fast:false})")
 p.goto('http://127.0.0.1:3000')
 colors=['#155dec','#b91045','#1be','#246','#f78','#b12']
 pics=p.evaluate("""colors=>colors.map(color=>{
 const c=document.createElement('canvas');c.width=c.height=120
 const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,120,120)
 g.font='80px sans-serif';g.fillText('🙂',8,88);return c.toDataURL()
 })""",colors)
 calls=[];held=[]
 def mock(r):
  data=r.request.post_data_json
  if not r.request.url.endswith('/images'):return r.abort()
  assert data['model']=='black-forest-labs/flux-3-image-klein' and data['resolution']=='768'
  calls.append(data)
  if len(calls)<=2:held.append(r)
  else:complete(r,len(calls)-1)
 def complete(r,index):
  r.fulfill(headers={'Access-Control-Allow-Origin':'*'},json={'data':[{'media_type':'image/png','b64_json':pics[index].split(',')[1]}]})
 p.route('https://openrouter.ai/**',mock)
 p.fill('#password','test-only');p.tap('#enter')
 p.tap('#settings')
 assert p.is_checked('#reviewEnabled')
 p.uncheck('#reviewEnabled')
 original=p.input_value('#promptText')
 p.fill('#promptText','Nouvelles questions {{lettres}}')
 p.select_option('#promptList','cue')
 p.fill('#promptText','[joyful] {{texte}}')
 p.tap('#promptSave')
 p.reload();p.wait_for_selector('main:not([inert])')
 p.tap('#settings')
 assert not p.is_checked('#reviewEnabled')
 p.check('#reviewEnabled')
 assert p.input_value('#promptText')=='Nouvelles questions {{lettres}}'
 p.tap('#promptReset')
 assert p.input_value('#promptText')==original
 p.tap('#promptSave')
 assert p.evaluate("JSON.parse(localStorage['alfaPrompts.v1']).cue")=='[joyful] {{texte}}'
 p.tap('#settings');p.select_option('#promptList','cue')
 p.tap('#promptReset');p.tap('#promptSave')
 assert p.evaluate("!localStorage['alfaPrompts.v1']")
 p.tap('#duel');p.tap('#france')
 for i,name in enumerate(['Ana','Luc']):
  p.fill('#nickname2' if i else '#nickname',name)
  p.set_input_files('#file'+str(i),{'name':'test.png','mimeType':'image/png','buffer':base64.b64decode(pics[i].split(',')[1])})
  p.wait_for_selector('#preview'+str(i))
 assert p.locator('#fast,#muse').count()==0
 assert p.evaluate("!('fast' in JSON.parse(localStorage.alfaPlayers))")
 p.tap('#make');p.tap('#playNow')
 p.wait_for_selector('#round')
 p.wait_for_selector('#face1')
 assert len(held)==2
 selfie=p.get_attribute('#face1','src')
 complete(held[1],1)
 p.wait_for_function("document.querySelector('#face2').src.startsWith('data:image/png')")
 assert len(calls)==2 and p.get_attribute('#face1','src')==selfie
 complete(held[0],0)
 p.wait_for_function("document.querySelector('#photoStatus').textContent.includes('Prêt pour')")
 assert p.get_attribute('#face1','src')!=selfie
 p.tap('#pause');p.tap('#quit')
 p.evaluate("localStorage.removeItem('alfaRecent');localStorage.removeItem('alfaClues')")
 assert len(calls)==6
 p.route('**/pack.json',lambda r:r.fulfill(json=[dict(l='A',a='Acajou',q='Quel bois tropical brun rouge sert à fabriquer des meubles ?',j='')]))
 p.reload();p.wait_for_selector('main:not([inert])')
 assert p.is_visible('#preview0') and p.is_visible('#preview1')
 assert p.evaluate('document.documentElement.lang')=='fr-FR'
 if engine=='chrome':p.screenshot(path='docs/duel.jpg',quality=90)
 # No remote speech or browser voice. The game must wait for a user decision.
 p.evaluate("Object.defineProperty(window,'speechSynthesis',{value:undefined,configurable:true})")
 p.tap('#play')
 p.wait_for_selector('#audioGate[open]')
 assert p.inner_text('time')=='3:00' and not p.inner_text('#question')
 assert p.is_disabled('#pass') and p.is_visible('#noVoice')
 p.tap('#noVoice')
 print('OK voix indisponible : pause et choix explicite du mode silencieux')
 p.wait_for_function("document.querySelector('#question').innerText.includes('meuble')")
 p.fill('#round input','acajou');p.press('#round input','Enter')
 p.wait_for_selector('#p1.turn')
 assert p.inner_text('#score')=='1'
 p.tap('#pass');p.wait_for_selector('#p2.turn')
 assert p.get_attribute('#round','data-side')=='red'
 assert p.get_attribute('#playerName','role')=='status'
 assert p.inner_text('#score2')=='0' and 'Luc' in p.inner_text('#playerName')
 if engine=='chrome':p.screenshot(path='docs/duo.jpg',quality=90)
 p.tap('#pause');p.tap('#quit')
 assert p.locator('#saved0 option').all_text_contents()==['Mes joueurs','Ana','Luc']
 red=p.get_attribute('#preview1','src')
 p.select_option('#saved0','Luc')
 p.wait_for_function("src=>document.querySelector('#preview0').src===src",arg=red)
 assert p.input_value('#nickname')=='Luc'
 assert len(calls)==6 and not errors,errors
 print(engine,'OK duel et portraits')
