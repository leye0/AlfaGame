from playwright.sync_api import sync_playwright
import os
os.makedirs('docs',exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},reduced_motion="reduce")
 p.set_default_timeout(8000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("""window.played=[]
 document.addEventListener('playing', e=>window.played.push(e.target.src),true)
 window.NativeAudio=window.Audio
 window.Audio=class extends window.NativeAudio {
  constructor(){super();this.addEventListener('playing',()=>{window.played.push(this.src);window.hostAudio=this;if(document.querySelector('#round.banter'))window.praiseAt=performance.now()})}
 }
 window.opens=0
 navigator.mediaDevices.getUserMedia=async ()=>{
  window.opens++
  const ctx=new AudioContext()
  await ctx.resume()
  const out=ctx.createMediaStreamDestination()
  window.track=out.stream.getAudioTracks()[0]
  window.say=(word,duration=.32,gain=1)=>{
   window.mockText=word
   const tone=ctx.createBufferSource(),r=ctx.sampleRate
   tone.buffer=ctx.createBuffer(1,Math.round(r*duration),r)
   const data=tone.buffer.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=.18*Math.sin(i*2*Math.PI*(180+60*i/r)/r)+.07*Math.sin(i*2*Math.PI*620/r)
   const volume=ctx.createGain();volume.gain.value=gain
   tone.connect(volume);volume.connect(out);tone.start()
  }
  return out.stream
 }""")
 def timers():
  return p.evaluate("({clock:document.querySelector('time').textContent,bar:document.querySelector('#bar').style.width,left:document.querySelector('#origin').dataset.seconds,paused:document.querySelector('#round').classList.contains('clockPaused')})")
 frozen=[]
 calls=[]
 def stt(route):
  calls.append(p.evaluate('window.mockText'))
  if calls[-1]=='*Bruit de bruit*':
   frozen.append(timers())
   assert frozen[0]['paused'] and frozen[0]['left']
   p.wait_for_timeout(500)
   assert p.locator('.frost').evaluate("el=>getComputedStyle(el).opacity")=='1'
   p.screenshot(path='docs/chrono.jpg',quality=94)
   assert timers()==frozen[0]
  request=route.request.post_data_json
  assert request['input_audio']['format']=='wav'
  assert request['input_audio']['data'].startswith('UklG')
  route.fulfill(headers={'Access-Control-Allow-Origin':'*'},json={'text':p.evaluate('window.mockText')})
 def routes():
  p.route('**/audio/transcriptions',stt)
 def unlock():
  p.fill('#password','test-only')
  p.click('#enter')
  p.wait_for_selector('#gate',state='hidden')
 p.route('https://openrouter.ai/**',lambda r:r.fulfill(headers={'Access-Control-Allow-Origin':'*'},json={'choices':[{'message':{'content':'0'}}]}))
 routes()
 p.goto('http://127.0.0.1:3000')
 p.wait_for_selector('#gate')
 p.screenshot(path='docs/acces.jpg',quality=91)
 p.fill('#password','no')
 p.click('#enter')
 p.wait_for_function("document.querySelector('#warning').textContent.includes('incorrect')")
 unlock()
 p.wait_for_selector('main:not([inert])')
 p.screenshot(path='docs/accueil.jpg',quality=91)
 assert p.locator('#mic,#keys,#testSound,#soundCheck').count()==0
 assert p.get_attribute('#quebec','aria-pressed')=='true'
 # Hold the actual reserve narration until after the clock would have ticked.
 import wave,io
 waiting=[]
 def reserve_voice(route):
  if 'Lettre A !' not in route.request.post_data_json['input']:return route.fallback()
  waiting.append(route)
 p.route('**/audio/speech',reserve_voice)
 p.click('#play')
 p.wait_for_function("document.querySelector('#feedback').textContent.includes('Préparation de la voix')")
 p.wait_for_timeout(1250)
 assert len(waiting)==1 and p.inner_text('time')=='3:00'
 assert timers()['paused'] and not p.inner_text('#question') and not p.is_visible('#listen.live')
 wavbuf=io.BytesIO()
 with wave.open(wavbuf,'wb') as wav:
  wav.setparams((1,2,16000,0,'NONE',''))
  wav.writeframes(bytes(16000))
 waiting.pop().fulfill(headers={'Access-Control-Allow-Origin':'*'},body=wavbuf.getvalue(),content_type='audio/wav')
 p.wait_for_selector('.live')
 p.wait_for_timeout(400)
 assert p.inner_text('#question') and p.evaluate("played.some(x=>x.startsWith('blob:'))")
 p.unroute('**/audio/speech',reserve_voice)
 def short_voice(route):
  if 'Lettre ' not in route.request.post_data_json['input']:return route.fallback()
  route.fulfill(headers={'Access-Control-Allow-Origin':'*'},body=wavbuf.getvalue(),content_type='audio/wav')
 p.route('**/audio/speech',short_voice)
 print('OK réserve : chrono et micro suspendus avant lecture')
 p.screenshot(path='docs/plateau.jpg',quality=91)
 before=p.inner_text('#question')
 p.evaluate("say('Merci',.055)")
 p.wait_for_timeout(1450)
 assert calls==[] and p.is_visible('#listen.live')
 p.evaluate("say('Merci',.5,.025)")
 p.wait_for_timeout(1350)
 assert not calls and p.is_visible('#listen.live')
 p.evaluate("say('Merci !')")
 p.wait_for_function("played.some(url=>url.includes('reprompt-1.mp3'))")
 p.wait_for_selector('.live')
 assert p.get_attribute('#origin','data-bonus')=='+2 s'
 p.evaluate("say('Sous-titrage Société Radio-Canada')")
 p.wait_for_function("document.querySelector('#feedback').textContent==='Je t’écoute'")
 assert p.inner_text('#question')==before and p.inner_text('#letter')=='A'
 assert p.evaluate("new Set(played.filter(url=>url.includes('reprompt-'))).size")==1
 assert p.evaluate('opens')==1 and not p.inner_text('#last').strip()
 assert len(calls)==2
 p.wait_for_function("document.querySelector('#last').textContent.includes('Temps écoulé')",timeout=8000)
 assert len(calls)==2
 print('OK bruit ignoré, relance unique, expiration sans remise à zéro')
 assert p.inner_text('#rail .miss span')
 p.screenshot(path='docs/erreur.jpg',quality=91)
 assert p.inner_text('#letter')=='B'
 p.click('#pause');p.click('#resume')
 p.click('#sound')
 p.wait_for_selector('.live')
 p.evaluate("say('je passe')")
 p.wait_for_function("document.querySelector('#letter').textContent==='C'")
 assert p.evaluate('opens')==1
 p.click('#mode')
 assert p.evaluate('track.readyState')=='ended'
 p.fill('#round input','je passe');p.press('#round input','Enter')
 assert p.locator('#rail .miss').count()==3
 assert p.inner_text('#letter')=='D'
 p.click('#pause');p.click('#quit')
 p.route('**/pack.json',lambda r:r.fulfill(json=[]))
 p.reload();p.wait_for_selector('main:not([inert])')
 p.click('#play');p.click('#sound')
 assert p.is_visible('#round input') and p.evaluate('opens')==0
 p.click('#mode')
 p.wait_for_selector('.live')
 assert p.evaluate("localStorage.alfaInput==='microphone'")
 p.evaluate("say('Athènes')" if 'Parthénon' in p.inner_text('#question') else "say('Argentine')")
 p.wait_for_function("document.querySelector('#score').textContent==='1'")
 assert not errors,errors
 print('OK micro, clavier, pause, dictée, score')

 # La réécoute reçoit uniquement le son, sans accès à la solution.
 import json
 judged=[]
 def referee(route):
  request=route.request.post_data_json
  if not request.get('model','').startswith('google/'):
   return route.fallback()
  parts=request['messages'][1]['content']
  assert len(parts)==1 and parts[0]['type']=='input_audio' and parts[0]['input_audio']['data'].startswith('UklG')
  text=p.evaluate('window.mockText')
  judged.append(text)
  verdict={'allons':'ballon','*Bruit de bruit*':'[INAUDIBLE]','tiens carotte je crois':'carotte'}[text]
  if verdict=='[INAUDIBLE]':
   assert timers()==frozen[0]
   p.wait_for_timeout(1600)
   assert timers()==frozen[0]
  route.fulfill(headers={'Access-Control-Allow-Origin':'*'},json={'choices':[{'message':{'content':verdict}}]})
 p.route('**/chat/completions',referee)
 p.unroute('**/pack.json')
 fixtures=[dict(l=l,a=a,q='Question '+a+' ?',j='') for l,a in zip('ABCDEF',['Acteur','Ballon','Carotte','Dent','Époux','Fou'])]
 fixtures.extend(dict(l=l,a=a,q='Quel souverain pour la lettre '+l+' ?',j='') for l,a in zip('GHIJ',['George VI','Henri IV','Innocent III','Jean-Paul II']))
 p.route('**/pack.json',lambda r:r.fulfill(json=fixtures))
 p.evaluate("localStorage.removeItem('alfaRecent');localStorage.removeItem('alfaClues')")
 p.reload();p.wait_for_selector('main:not([inert])')
 p.click('#play');p.click('#sound')
 for word,letter in zip(['les actrices','allons','tiens carotte je crois','dans','une épouse'],'BCDEF'):
  p.wait_for_selector('.live')
  if letter=='C':
   p.evaluate("say('C’est un peu trop')")
   p.wait_for_function("document.querySelector('#feedback').textContent.includes('Pourriez-vous')")
   p.wait_for_selector('.live')
   assert p.inner_text('#combo')=='1' and p.inner_text('#score')=='1'
  if letter=='D':
   p.evaluate("say('*Bruit de bruit*')")
   p.wait_for_function("document.querySelector('#feedback').textContent.includes('incertaine')")
   assert p.inner_text('#score')=='2' and p.inner_text('#letter')=='C'
   assert not timers()['paused']
   p.wait_for_timeout(150)
   assert timers()['bar']!=frozen[0]['bar']
   assert int(timers()['left'].split()[0])>=int(frozen[0]['left'].split()[0])+1
   print('OK deux chronos figés pendant transcription et arbitrage puis reprise')
  p.evaluate('(word)=>say(word)',word)
  p.wait_for_function("letter=>document.querySelector('#letter').textContent===letter",arg=letter)
 assert p.inner_text('#score')=='5' and p.inner_text('#combo')=='5'
 assert p.locator('#rail .hit span').all_text_contents()==['Ballon','Carotte','Dent','Époux']
 assert not p.inner_text('#lexStatus')
 p.click('#mode')
 p.fill('#round input','les folles');p.press('#round input','Enter')
 p.wait_for_function("document.querySelector('#letter').textContent==='G'")
 assert p.inner_text('#score')=='6'
 assert p.locator('#rail .hit').count()==4
 assert not errors,errors
 for text,letter,score in [('George','H','6'),('Henry 4','I','7')]:
  p.fill('#round input',text);p.press('#round input','Enter')
  p.wait_for_function("l=>document.querySelector('#letter').textContent===l",arg=letter)
  assert p.inner_text('#score')==score
 p.click('#mode')
 for text,letter,score in [('Innocent','J','7'),('Jean Paul deux','K','8')]:
  p.wait_for_selector('.live')
  p.evaluate('(word)=>say(word)',text)
  p.wait_for_function("l=>document.querySelector('#letter').textContent===l",arg=letter)
  assert p.inner_text('#score')==score
 p.click('#mode')
 print('OK numéros obligatoires au clavier et au micro')
 assert judged==['allons','*Bruit de bruit*','tiens carotte je crois'],judged
 p.unroute('**/chat/completions')
 print('OK 6/6 micro et clavier, flexions locales et réécoute audio et réponse incertaine')
 p.unroute('**/pack.json')
 p.route('**/pack.json',lambda r:r.fulfill(json=[]))

 p.route('https://openrouter.ai/**',lambda r:r.fulfill(headers={'Access-Control-Allow-Origin':'*'},json={'choices':[{'message':{'content':'1'}}]}))
 routes()
 p.route('**/audio/speech',short_voice)
 def wrong_answer(route):
  if route.request.post_data_json.get('model','').startswith('google/'):
   return route.fulfill(headers={'Access-Control-Allow-Origin':'*'},json={'choices':[{'message':{'content':'réponse simulée'}}]})
  return route.fallback()
 p.route('**/chat/completions',wrong_answer)
 p.clock.install()
 p.reload();p.wait_for_selector('main:not([inert])')
 p.click('#play');p.click('#sound')
 assert p.is_visible('#round input') and p.evaluate('opens')==0
 p.click('#mode')
 p.wait_for_selector('.live')
 assert p.evaluate("localStorage.alfaInput==='microphone'")
 p.evaluate("say('réponse simulée')")
 p.wait_for_function("document.querySelector('#letter').textContent==='B'")
 assert p.inner_text('#score')=='0' and 'réponse simulée' in p.inner_text('#last')
 p.wait_for_selector('.live')
 p.click('#pause')
 remaining=p.inner_text('time')
 p.clock.fast_forward(12000)
 assert remaining==p.inner_text('time')
 p.click('#resume')
 p.clock.fast_forward(181000)
 p.wait_for_selector('#end')
 assert 'réponse simulée' in p.inner_text('#history')
 assert p.evaluate('opens')==1 and p.evaluate('track.readyState')=='ended'
 assert not errors,errors
 print('OK arbitrage simulé, chrono et bilan')
 p.unroute('**/chat/completions',wrong_answer)
 # Exercise streaming, both audio clips, and the exact letter order without spending credit.
 p.unroute('**/audio/speech')
 p.unroute('https://openrouter.ai/**')
 import json, wave, io
 buf=io.BytesIO()
 with wave.open(buf,'wb') as wav:
  wav.setparams((1,2,16000,0,'NONE',''))
  wav.writeframes(bytes(83200))
 p.add_init_script("""window.praiseAt=null;window.cheer=[]
 const original=AudioParam.prototype.linearRampToValueAtTime
 AudioParam.prototype.linearRampToValueAtTime=function(value,time){
  if(Math.abs(value-.32)<.0001 && window.praiseAt!==null)window.cheer.push(performance.now()-window.praiseAt)
  return original.call(this,value,time)
 }
""")
 def direct(route):
  headers={'Access-Control-Allow-Origin':'*'}
  if route.request.url.endswith('/speech'):
   return route.fulfill(headers=headers,body=buf.getvalue(),content_type='audio/wav')
  if not route.request.post_data_json.get('stream'):
   return route.fulfill(headers=headers,json={'choices':[{'message':{'content':'1|Ananas\n2|Baleine'}}]})
  chunk=json.dumps({'choices':[{'delta':{'content':'Ananas|Quel fruit tropical porte une couronne verte ?|Quel roi !|\nBaleine|Quel grand mammifère marin souffle un jet ?|Ça souffle !|\n'}}]})
  route.fulfill(headers=headers,content_type='text/event-stream',body='data: '+chunk+'\n\ndata: [DONE]\n\n')
 p.route('https://openrouter.ai/**',direct)
 routes()
 p.reload()
 p.wait_for_selector('main:not([inert])')
 p.fill('#nickname','Éloïse')
 p.click('#play')
 p.wait_for_function("document.querySelector('#studio').textContent.includes('2 / 10')")
 p.wait_for_selector('.live')
 assert p.inner_text('#name1')=='Éloïse'
 assert 'EN JEU' in p.inner_text('#origin')
 assert 'couronne' in p.inner_text('#question')
 timing=p.evaluate("""()=>{
  const a=window.hostAudio
  const remaining=(a.duration-a.currentTime)/a.playbackRate
  const playing=!a.paused&&!a.ended
  const countdown=document.querySelector('#origin').dataset.seconds
  window.finishedQuestion=false
  a.addEventListener('ended',()=>window.finishedQuestion=true,{once:true})
  say('ananas')
  return {remaining,playing,rate:a.playbackRate,countdown}
 }""")
 print('Micro ouvert pendant la question',timing)
 assert timing['playing'] and timing['rate']==1.5 and timing['remaining']>.45
 assert not timing.get('countdown')
 p.wait_for_function("hostAudio.volume===0.5 && !hostAudio.paused && !hostAudio.ended",timeout=900)
 p.wait_for_function("window.finishedQuestion",timeout=2000)
 print('Question terminée naturellement après passage à mi-volume')
 p.wait_for_function("document.querySelector('#letter').textContent==='B'")
 p.wait_for_selector("#listen.live")
 assert p.evaluate('hostAudio.volume===1')
 assert 'mammifère' in p.inner_text('#question')
 assert p.inner_text('#rail .hit span')=='Ananas'
 delays=p.evaluate('window.cheer')
 print('PUBLIC après le début des félicitations (ms)',delays)
 assert len(delays)==1 and 420<=delays[0]<1400
 assert p.evaluate("played.some(x=>x.startsWith('blob:'))")
 p.screenshot(path='docs/direct.jpg',quality=91)
 assert not errors,errors
 print('OK questions en flux et voix décodées')
