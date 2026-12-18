import {setup} from './players.mjs?duel=4'
import {checkTranscript,prompts,rotation} from './reprompt.mjs?frost=1'
import {saveProfile,loadProfile,forgetProfile} from './profile.mjs?duel=2'
import {microphone,transcribe} from './microphone.mjs?salle=1'
import {captureMode} from './audio.mjs?salle=1'
import {studio,voice} from './live.mjs?tempo=1'
import {decode} from './audio.mjs?salle=1'
import {openBox} from './cipher.mjs'
import {judge} from './referee.mjs?duel=2'
import {letters,base,clean,match} from './base.mjs?oral=2'
import {oralVerdict} from './phonetics.mjs?lex=383'
import {loadLexique,sameInflection} from './lexique.mjs'
import {applause,hush,warmCrowd,startCrowd,session,unlock,preload,speak,stop,fx,mute} from './audio.mjs?salle=1'
const $=selector=>document.querySelector(selector)
const ui=Object.fromEntries([...document.querySelectorAll('[id]')].map(el=>[el.id,el]))
const SR=navigator.mediaDevices?.getUserMedia
const recorder=microphone()
let transcription=null,notice=''
const input=$('#round input'),dialog=$('dialog')
let mic=!!SR&&window.isSecureContext,enabled=true,token=null,pack=[]
let phase='home',deck=[],idx,score,combo,best,history,row,remaining,stamp,epoch=0,errors=0
const responseLimit=8000
let responseLeft=responseLimit,retried=false,credited=false,speaking=false
let direct,recent=[],misses=0,banter
let nickname='',intro=null,greeting='',greeted=false
let players=[],active=0
const lobby=setup(ui,()=>token,()=>{if(!ui.round.hidden)standings()})
function standings(){
 const duo=players.length===2
 ui.p2.hidden=!duo;ui.streak.hidden=duo
 for(const [i,p] of players.entries()){
  ui['name'+(i+1)].textContent=p.name||'POINTS'
  ui[i?'score2':'score'].textContent=p.points
  ui['p'+(i+1)].classList.toggle('turn',duo&&active===i)
  const img=ui['face'+(i+1)]
  if(p.faces.neutral)p.preview=null
  const url=p.faces[p.mood]||p.faces.neutral||p.preview
  img.hidden=!url
  if(url&&img.src!==url)img.src=url
  if(!url)img.removeAttribute('src')
 }
 ui.round.dataset.side=duo?(active?'red':'blue'):'solo'
 ui.playerName.hidden=!duo
 ui.playerName.textContent=duo?'À toi, '+players[active].name+' !':players[0].name
}
function result(ok){
 const p=players[active]
 if(ok){score++;p.points++}
 else if(players.length===2){
  active=1-active
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   const direction=active?1:-1
   ui.playerName.animate([{translate:(-48*direction)+'px 0',opacity:.4},{translate:(5*direction)+'px 0',offset:.65},{translate:'0 0'}],{duration:420,easing:'ease-out'})
   ui['p'+(active+1)].animate([{scale:1},{scale:1.13},{scale:1},{scale:1.07},{scale:1}],{duration:740})
  }
 }
 p.mood=ok?'happy':'angry'
 clearTimeout(p.reset)
 p.reset=setTimeout(()=>{if(players.includes(p)){p.mood='neutral';standings()}},1900)
 standings()
}
function personalize(name){
 nickname=players.length===1?name:''
 greeted=false;intro=null
 if(!name||!enabled)return
 greeting='Bienvenue, '+name+' ! Trois minutes pour briller. '+(nickname?'À toi de jouer !':players[0].name+' commence !')
 intro=voice(token,greeting,AbortSignal.timeout(9000),'intro').then(decode).catch(()=>null)
}
try{recent=JSON.parse(localStorage.alfaRecent||'[]')}catch{}
let seenClues=[]
try{
 const saved=JSON.parse(localStorage.alfaClues||'[]')
 if(Array.isArray(saved))seenClues=saved.filter(x=>typeof x?.q==='string').slice(-500)
}catch{}
let promptIndex=0
try{promptIndex=Number(localStorage.alfaPrompt)||0}catch{}
const nextPrompt=rotation(promptIndex)
function prepare(){
 direct?.close()
 ui.studio.textContent='Préparation des questions…'
 direct=studio(token,recent,decode,(n,errors,created)=>{
  ui.studio.textContent=created?created+' question'+(created>1?'s':'')+' · '+n+' / 10 en audio':errors?'Série prête':'Préparation des questions…'
  if(phase==='start'&&!deck.length)ui.question.textContent=ui.studio.textContent
 },nickname,seenClues)
}
function remember({a,q,l}){
 recent=[...recent.filter(x=>x!==clean(a)),clean(a)].slice(-300)
 seenClues.push({q,l})
 if(seenClues.length>500)seenClues.shift()
 try{
  localStorage.alfaRecent=JSON.stringify(recent)
  localStorage.alfaClues=JSON.stringify(seenClues)
 }catch{}
}
function anticipate(){
 banter=null
 if(!enabled)return
 const phrase=combo===4?'Cinq de suite ! Quelle forme !':combo===9?'Dix de suite ! Le public est debout !':misses===2?'On reprend notre souffle !':players.length===1&&score===record&&record>0?'Nouveau record personnel !':''
 if(!phrase)return
 const text=players[active].name?[players[active].name,phrase].join(', '):phrase
 const item=banter={text,positive:misses!==2}
 voice(token,text,AbortSignal.timeout(6000)).then(decode).then(buf=>item.buf=buf).catch(()=>{})
}
let record=0
try{record=Number(localStorage.alfaRecord)||0}catch{}
const lexical=loadLexique().catch(()=>{
 ui.lexStatus.textContent='Lexique indisponible. Prononciation approximative et arbitrage IA actifs.'
})
const ready=Promise.allSettled([
 fetch('pack.json').then(r=>r.json()).then(p=>{if(Array.isArray(p))pack=p})
])

ui.gate.oncancel=e=>e.preventDefault()
ui.show.onclick=()=>{
 const visible=ui.password.type==='text'
 ui.password.type=visible?'password':'text'
 ui.show.textContent=visible?'Voir':'Masquer'
}
async function login(password,remember,automatic=false){
 ui.enter.disabled=true
 ui.warning.textContent='Déverrouillage…'
 let box
 try{
  const response=await fetch('vault.json',{cache:'no-store'})
  if(!response.ok)throw Error()
  box=await response.json()
  token=await openBox(password,box)
  if(!automatic)try{
   if(remember)await saveProfile('',password)
   else await forgetProfile()
  }catch{
   ui.memoryStatus.hidden=false
   ui.memoryStatus.textContent='Sauvegarde du mot de passe indisponible.'
  }
  ui.signin.reset()
  ui.gate.close()
  $('main').inert=false
  ui.play.focus({preventScroll:true})
 }catch{
  ui.warning.textContent=box?'Mot de passe incorrect. Réessaie.':'Accès indisponible. Vérifie la connexion HTTPS.'
  if(!ui.gate.open)ui.gate.showModal()
  ui.password.focus();ui.password.select()
 }finally{ui.enter.disabled=false}
}
ui.forget.onclick=ui.logout.onclick=async()=>{
 try{await forgetProfile();location.reload()}
 catch{const el=ui.gate.open?ui.warning:ui.memoryStatus;el.hidden=false;el.textContent='Suppression impossible.'}
}
ui.signin.onsubmit=e=>{
 e.preventDefault()
 if(!ui.enter.disabled)login(ui.password.value,ui.remember.checked)
}
loadProfile().catch(()=>{ui.forget.hidden=false}).then(async saved=>{
 await lobby.init(saved?.nickname)
 if(saved?.password){
  ui.forget.hidden=false
  await login(saved.password,true,true)
 }else ui.gate.showModal()
})
ui.testSound.onclick=()=>{
 unlock()
 ui.testCrowd.disabled=true
 warmCrowd().then(()=>{ui.testCrowd.disabled=false})
 ui.soundCheck.showModal()
}
function tryEffect(effect){
 endCheck();release();stop();hush()
 if(!enabled)ui.sound.click()
 unlock();effect()
}
ui.testCrowd.onclick=()=>tryEffect(()=>applause())
ui.testBuzz.onclick=()=>tryEffect(()=>fx('bad'))
ui.closeSound.onclick=()=>ui.soundCheck.close()
ui.soundCheck.onclose=()=>{
 if(phase!=='home')return
 stop();hush();endCheck();ui.testVoice.textContent='▶ Voix'
 if(recorder.live())checkTimer=setTimeout(()=>{if(phase==='home')release()},15000)
}
function mode(value){
 mic=value
 ui.mic.classList.toggle('on',mic);ui.keys.classList.toggle('on',!mic)
 ui.mode.textContent=mic?'Clavier':'Micro'
 ui.listen.hidden=!mic;$('form').hidden=mic
}
ui.mic.disabled=!SR||!window.isSecureContext
ui.mode.disabled=ui.mic.disabled
ui.keys.onclick=()=>{endCheck();release();mode(false)}
ui.mic.onclick=()=>mode(true)
mode(mic)
function screen(name){
 for(const k of ['home','round','end'])ui[k].hidden=name!==k
 ui.pause.hidden=name!=='round';ui.help.hidden=name==='round'
 ui.record.textContent=record?'★ RECORD PERSONNEL · '+record:'★  MODE SOLO  ·  180 SECONDES'
}
screen('home')
function shuffle(arr){
 for(let i=arr.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]
 }
 return arr
}
function build(){
 const sets=[...letters].map(l=>{
  const avoid=new Set(['Ambre','Avoine','Faisan','Ivoire','Xénon','Xénophobie','Horizon','Whisky','Humain','Unique','Vie','Javel','Raclette','Ratatouille','Yéti','Écurie'])
  const generated=shuffle(pack.filter(x=>x.l===l&&!avoid.has(x.a)))
  const choices=generated.concat(shuffle(base.filter(x=>x.l===l&&!avoid.has(x.a)&&!generated.some(y=>clean(y.a)===clean(x.a)))))
  return choices.sort((a,b)=>recent.indexOf(clean(a.a))-recent.indexOf(clean(b.a)))
 })
 return Array.from({length:104},(_,i)=>{
  const items=sets[i%26]
  return items[Math.floor(i/26)%items.length]
 })
}
function warm(){
 for(const x of deck.slice(idx,idx+4)){preload(x.audio);preload(x.reply)}
}
function closeMic(){
 speaking=false
 transcription?.abort();transcription=null
 recorder.disarm()
 ui.listen.classList.remove('live','recording');level(0)
}
function release(){
 closeMic();recorder.release();captureMode(false)
}
let checkTimer,checking=0
function level(n){
 ui.meter.style.setProperty('--level',Math.min(100,Math.sqrt(n)*520)+'%')
}
function micProblem(e){
 if(!SR||!window.isSecureContext||document.featurePolicy?.allowsFeature?.('microphone')===false)
  return 'Micro bloqué dans cette vue. Ouvre le lien directement dans Safari.'
 return ({NotAllowedError:'Micro refusé. Autorise le micro pour ce site dans Safari.',NotReadableError:'Micro occupé. Ferme les autres applis audio.',NotFoundError:'Aucun micro détecté.',TimeoutError:'Le micro ne répond pas.'})[e?.name]||'Micro indisponible.'
}
function endCheck(){
 checking++;clearTimeout(checkTimer);closeMic()
 ui.testMic.textContent='Tester le micro';ui.checkStatus.hidden=true
}
function disconnected(){
 if(phase==='home'){endCheck();ui.checkStatus.hidden=false;ui.checkStatus.textContent='Micro déconnecté.';release()}
 else fallback('Micro déconnecté.')
}
async function requestMic(){
 const audio=captureMode(true)
 await recorder.open(audio,disconnected)
}
async function recognize(bytes,format){
 const request=transcription=new AbortController()
 const timeout=setTimeout(()=>request.abort(),8000)
 try{
  const text=await transcribe(token,bytes,request.signal,format)
  return {text}
 }catch(e){
  return {error:e.status?'Dictée refusée (HTTP '+e.status+').':e.name==='AbortError'?'Délai de transcription dépassé.':'Service de dictée injoignable.'}
 }finally{clearTimeout(timeout);if(transcription===request)transcription=null}
}
ui.testMic.onclick=async()=>{
 if(!ui.checkStatus.hidden&&recorder.live()){endCheck();release();return}
 if(!SR){ui.checkStatus.hidden=false;ui.checkStatus.textContent=micProblem();return}
 stop();hush();endCheck();mode(true)
 const id=checking
 ui.checkStatus.hidden=false
 ui.checkStatus.textContent='Ouverture du micro…'
 ui.testMic.textContent='Fermer le micro'
 try{await requestMic()}catch(e){
  if(id===checking){release();ui.testMic.textContent='Réessayer';ui.checkStatus.textContent=micProblem(e)}
  return
 }
 if(id!==checking)return
 ui.checkStatus.textContent='Dis « bonjour » pour tester la dictée.'
 checkTimer=setTimeout(()=>{if(id===checking){endCheck();release()}},30000)
 recorder.arm(async(bytes,format)=>{
  ui.checkStatus.textContent='Son reçu. Transcription…'
  const {text,error}=await recognize(bytes,format)
  if(id===checking)ui.checkStatus.textContent=text?'✓ Entendu « '+text+' » · Micro prêt':error||'Son reçu, aucun mot reconnu.'
 },()=>ui.checkStatus.textContent='Je t’entends…',()=>{},()=>{
  ui.checkStatus.textContent='Aucun signal. En partie, utilise Enregistrer.'
 })
}
if(ui.mic.disabled){ui.checkStatus.hidden=false;ui.checkStatus.textContent=micProblem()}
function cancel(){
 epoch++;closeMic();stop()
}
const wait=(ms,fn)=>{const id=epoch;setTimeout(()=>{if(epoch===id)fn()},ms)}
function change(next){
 const now=performance.now()
 if(['question','listen'].includes(phase))remaining-=now-stamp
 if(phase==='listen')responseLeft-=now-stamp
 phase=next;stamp=now
 const analyzing=phase==='transcribe'||phase==='judge'
 if(analyzing&&ui.origin.dataset.seconds)ui.origin.dataset.seconds=Math.max(0,Math.ceil(responseLeft/1000))+' s'
 else if(phase!=='listen')delete ui.origin.dataset.seconds
 ui.round.classList.toggle('clockPaused',analyzing||phase==='banter'||phase==='retry')
 if(analyzing)paint()
 ui.round.classList.toggle('banter',phase==='banter')
 const locked=!['banter','question','listen'].includes(phase)
 for(const el of [ui.repeat,ui.mode,ui.listen,$('form button')])el.disabled=locked
 ui.pass.disabled=locked
 ui.pass.textContent='Passer ›'
 input.readOnly=locked
}
function paint(){
 const ms=remaining-(['question','listen'].includes(phase)?performance.now()-stamp:0)
 const t=Math.max(0,Math.ceil(ms/1000))
 $('time').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
 $('time').style.color=t<=10?'#ff8c9f':''
 ui.bar.style.width=Math.max(0,ms/1800)+'%'
 if(ms<=0&&['question','listen'].includes(phase))finish()
}
function expireResponse(){
 if(phase!=='listen')return
 const left=responseLeft-(performance.now()-stamp)
 ui.origin.dataset.seconds=Math.max(0,Math.ceil(left/1000))+' s'
 if(left>0)return
 // Allow a word started just before the deadline to finish.
 if(speaking&&left> -1200)return
 if(recorder.recording&&left> -1700){recorder.send();return}
 if(recorder.flush())return
 answer(['Temps écoulé'],true)
}
let lastTick=0
setInterval(()=>{
 if(!['question','listen'].includes(phase))return
 paint()
 expireResponse()
 const now=performance.now()
 if(now-lastTick>(remaining-(now-stamp)<10000?500:1000)){
  lastTick=now
  if(!mic&&remaining-(now-stamp)<10000)fx('tick')
  else if(!mic)fx('beat')
 }
},50)
async function start(){
 const lineup=lobby.lineup()
 if(!lineup)return
 players=lineup;active=0;standings()
 const names=players.map(p=>p.name).join(' et ')
 personalize(names)
 endCheck();cancel();change('start');screen('round')
 notice=''
 const opening=mic?requestMic().catch(e=>{if(mic&&phase==='start')fallback(micProblem(e))}):Promise.resolve()
 unlock();startCrowd()
 delete ui.last.dataset.verdict;ui.last.className='';ui.last.textContent='';ui.origin.textContent='';ui.testVoice.textContent='▶ Voix'
 if(!direct)prepare()
 misses=0
 deck=[];idx=score=combo=best=errors=0;history=[];remaining=180000
 paint();ui.score.textContent=ui.combo.textContent=0
 ui.feedback.textContent='';ui.question.textContent='Le plateau se prépare…';ui.letter.textContent='A';ui.rail.replaceChildren()
 preload('public.mp3')
 if(mic)for(const line of prompts)preload(line.file)
 const id=epoch
 await Promise.all([opening,Promise.race([lexical,new Promise(r=>setTimeout(r,4000))]),direct.ready(),Promise.race([ready,new Promise(r=>setTimeout(r,700))])])
 if(epoch!==id)return
 deck=build();warm();fx('start')
 if(intro&&!greeted&&enabled){
  ui.question.textContent='Bienvenue, '+names+' !'
  const buf=await Promise.race([intro,new Promise(r=>setTimeout(r,2000))])
  if(epoch!==id)return
  greeted=true
  if(buf){
   wait(320,()=>speak(greeting,buf,()=>wait(60,ask)))
   return
  }
 }
 wait(850,ask)
}
ui.play.onclick=ui.again.onclick=start
function drawRail(advance){
 const first=Math.max(0,idx-4)
 ui.rail.replaceChildren(...Array.from({length:7},(_,k)=>{
  const n=first+k,entry=history[n]
  const cell=document.createElement('div'),label=document.createElement('b')
  cell.className=entry?(entry.ok?'hit':'miss'):n===idx?'current':''
  label.textContent=letters[n%26]+(entry?(entry.ok?' ✓':' ✕'):'')
  cell.append(label)
  if(entry){
   const word=document.createElement('span')
   word.textContent=entry.a;cell.append(word)
  }
  if(n===idx)cell.setAttribute('aria-current','step')
  return cell
 }))
 if(advance&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  if(first>0){
   for(const cell of ui.rail.children)cell.animate([{transform:'translateY('+ui.rail.clientHeight/7+'px)'},{transform:'translateY(0)'}],{duration:235,easing:'ease-out'})
  }else ui.rail.querySelector('.current').animate([{scale:'.86'},{scale:'1'}],{duration:190})
 }
}
function ask(correction=null){
 cancel();change(correction&&enabled?'banter':'question');paint()
 if(phase==='end')return
 const advance=!deck[idx].chosen
 if(advance){
  responseLeft=responseLimit;retried=false;credited=false;delete ui.origin.dataset.bonus
  const picked=direct.take(idx,deck[idx],combo,misses,enabled)
  deck[idx]={...picked,chosen:true}
  if(!picked.live&&picked.a==='Avocat')deck[idx].reply='take-chuckle.mp3'
  remember(picked);anticipate()
 }
 row=deck[idx];warm()
 ui.origin.textContent=players.length===2?(active?'● ROUGE':'● BLEU'):'● EN JEU'
 if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
  ui.letter.animate([{scale:'.78'},{scale:'1.08'},{scale:'1'}],{duration:250})
 }
 ui.letter.textContent=row.l
 drawRail(advance)
 ui.question.textContent='';input.value=''
 ui.feedback.style.color='';ui.feedback.textContent=mic?'Touche le micro pour répondre tout de suite.':notice
 ui.listen.querySelector('b').textContent='Répondre'
 if(!mic)input.focus({preventScroll:true})
 const read=()=>{
  if(phase==='banter')change('question')
  if(phase!=='question')return
  if(mic&&enabled)recorder.prime()
  ui.feedback.textContent=mic?'Touche le micro pour répondre tout de suite.':notice
  speak('Lettre '+row.l+'. '+row.q,row.audio,listen,()=>{ui.question.textContent=row.q})
 }
 if(correction&&enabled){
  ui.feedback.textContent=correction.caption
  speak(correction.text,correction.file,read)
 }else read()
}
function listen(){
 if(!['listen','question','banter'].includes(phase))return
 // Also reveal on intentional interruption, mute or unavailable audio.
 ui.question.textContent=row.q
 const prefix=recorder.leadIn()
 stop();hush();change('listen')
 if(responseLeft<=0)return expireResponse()
 if(!mic)return
 closeMic()
 const armed=recorder.arm(submitAudio,()=>{
  speaking=true
  ui.listen.querySelector('b').textContent='Je t’entends…'
  ui.feedback.textContent='Réponse détectée'
 },level,reason=>{
  ui.feedback.textContent=reason==='muted'?'Micro interrompu. Touche Enregistrer.':'Pas de signal détecté. Touche Enregistrer.'
 },prefix)
 if(!armed)return fallback('Micro interrompu.')
 ui.listen.classList.add('live')
 ui.listen.querySelector('b').textContent='Enregistrer'
 ui.feedback.textContent='Je t’écoute · Parle ou touche Enregistrer'
}
function refundCapture(){
 if(credited)return
 credited=true
 responseLeft+=2000
 ui.origin.dataset.bonus='+2 s'
 const turn=idx,currentDeck=deck
 setTimeout(()=>{if(deck===currentDeck&&idx===turn)delete ui.origin.dataset.bonus},2600)
}
function repeatRequest(){
 refundCapture()
 if(retried||responseLeft<1500){
  change('listen')
  listen()
  if(phase==='listen'&&mic)ui.feedback.textContent='Je t’écoute'
  return
 }
 retried=true
 change('retry')
 const id=epoch,line=nextPrompt()
 try{localStorage.alfaPrompt=(prompts.indexOf(line)+1)%prompts.length}catch{}
 ui.feedback.textContent=line.text
 ui.listen.querySelector('b').textContent='À répéter'
 if(mic&&enabled)recorder.prime()
 speak(line.text,line.file,()=>{
  if(epoch!==id||phase!=='retry')return
  change('listen')
  listen()
  if(phase==='listen'&&mic)ui.feedback.textContent=line.text+' · Je t’écoute'
 })
}
async function submitAudio(bytes,format='wav'){
 if(phase!=='listen'||!mic)return
 closeMic();change('transcribe')
 const id=epoch
 ui.feedback.textContent='Son reçu · Transcription…'
 ui.listen.querySelector('b').textContent='Transcription…'
 const {text,error}=await recognize(bytes,format)
 if(epoch!==id||phase!=='transcribe')return
 if(text){
  errors=0
  const checked=checkTranscript(row,text)
  if(checked.retry)return repeatRequest()
  return answer([checked.text],false,{bytes,format})
 }
 refundCapture()
 change('listen')
 if(error&&++errors>=2)return fallback(error)
 listen()
 ui.feedback.textContent=error||'Son reçu, aucun mot reconnu. Réessaie.'
}
function fallback(reason){
 release();mode(false)
 notice=reason+' Réponds au clavier.'
 ui.feedback.textContent=notice
}
ui.listen.onclick=()=>{
 recorder.resume()
 if(phase==='question'||phase==='banter')return listen()
 if(phase!=='listen')return
 if(recorder.recording)return recorder.send()
 const fail=reason=>{if(phase==='listen'){listen();ui.feedback.textContent=reason==='quiet'?'Je t’écoute':'Enregistrement impossible. Réessaie ou utilise le clavier.'}}
 if(!recorder.record(submitAudio,fail))return fail()
 speaking=true
 ui.listen.classList.add('recording')
 ui.listen.querySelector('b').textContent='Envoyer'
 ui.feedback.textContent='Parle maintenant · Envoi automatique après 3,6 s'
}
ui.mode.onclick=async()=>{
 closeMic();mode(!mic);notice=''
 if(mic){
  const id=epoch
  try{await requestMic()}catch(e){if(id===epoch)fallback(micProblem(e));return}
  if(id===epoch&&mic)listen()
 }else{release();ui.feedback.textContent='';input.focus()}
}
ui.repeat.onclick=()=>{unlock();ask()}
$('form').onsubmit=e=>{e.preventDefault();if(input.value.trim())answer([input.value.trim()])}
ui.pass.onclick=()=>answer([],true)
async function answer(heard,skip=false,audio=null){
 const spoken=!!audio
 if(spoken?phase!=='transcribe':!['listen','question','banter'].includes(phase))return
 change('judge');cancel()
 if(remaining<=0)return finish()
 const id=epoch,start=performance.now()
 skip=skip||['passe','jepasse','suivant','suivante'].includes(clean(heard[0]||''))
 let ok=!skip&&!spoken&&(match(row,heard)||heard.some(text=>sameInflection(row.a,text))),via='local'
 if(!skip&&!ok){
  const decision=spoken?oralVerdict(row,heard):'IA'
  if(decision==='IA'&&token){
   if(spoken)ui.listen.querySelector('b').textContent='Analyse audio…'
   ui.feedback.textContent=spoken?'L’arbitre réécoute…':'L’arbitre vérifie…'
   try{
    ok=await judge(row,heard,token,audio)
    via=spoken?'IA audio':'IA texte'
   }catch{
    ok=null;via='indisponible'
   }
   if(epoch!==id)return
   if(ok===null){
    if(spoken)refundCapture()
    change('listen')
    listen()
    if(phase==='listen')ui.feedback.textContent=via==='indisponible'?'Arbitre indisponible · Réessaie':'Réponse incertaine · Réessaie'
    return
   }
  }else{
   ok=decision==='lexique'||decision==='orthographe'||decision==='phonétique'
   via=decision==='IA'?'local':decision
  }
 }
 if(epoch!==id)return
 history.push({player:players[active].name,a:row.a,live:row.live,ok,via,ms:Math.round(performance.now()-start),heard:heard[0]||'Passé'})
 combo=ok?combo+1:0;best=Math.max(best,combo)
 misses=ok?0:misses+1
 const firstPoint=ok&&players[active].points===0
 const takesLead=ok&&players.length===2&&players[active].points===players[1-active].points&&score>0
 result(ok)
 ui.combo.textContent=combo
 session('playback')
 fx(ok?'good':skip&&heard[0]!=='Temps écoulé'?'pass':'bad')
 if(ok&&(firstPoint||takesLead||combo===3||combo%5===0||players.length===1&&record>0&&score===record+1))applause()
 ui.last.dataset.verdict=via
 ui.last.className=ok?'hit':'miss'
 ui.last.textContent=ok?'✓  '+row.a+'  ·  +1':(skip?(heard[0]==='Temps écoulé'?'Temps écoulé':'Passé'):'✕  '+heard[0].slice(0,24))+'  →  '+row.a
 const quip=banter?.buf&&banter.positive===ok&&enabled?banter:null
 const correction=ok?(quip?{text:quip.text,caption:quip.text,file:quip.buf}:null):
  {text:row.a+' ! '+row.j,caption:row.j,file:row.reply}
 idx++
 if(idx===deck.length)deck.push(...build())
 if(document.hidden){change('start');openDialog();return}
 ask(correction)
}
ui.testVoice.onclick=()=>{
 hush()
 if(!ui.checkStatus.hidden){endCheck();release()}
 if(!enabled)ui.sound.click()
 unlock()
 ui.testVoice.textContent='▶  Lecture du test…'
 speak('Bienvenue sur Alfa Game ! Trois minutes pour briller. À toi de jouer !','host-cue.mp3',()=>{
  ui.testVoice.textContent='▶ Voix'
 })
}
ui.retryAudio.onclick=()=>{
 ui.retryAudio.hidden=true
 if(!enabled)ui.sound.click()
 unlock()
 if(['banter','question','listen'].includes(phase))ask()
 else if(phase==='home')ui.testVoice.click()
}
ui.sound.onclick=()=>{
 enabled=mute();ui.sound.textContent=enabled?'♫':'×'
 if(enabled&&['question','listen'].includes(phase))ask()
 ui.sound.setAttribute('aria-label',enabled?'Couper le son':'Activer le son')
}
function finish(){
 release()
 direct?.close();direct=null;cancel();change('end');screen('end');fx('end')
 if(players.length===2){
  const [a,b]=players
  ui.total.textContent=a.points+' – '+b.points
  ui.summary.textContent=a.points===b.points?'Égalité !':(a.points>b.points?a:b).name+' remporte le duel !'
  ui.detail.textContent=players.map(p=>p.name+' · '+p.points).join('  /  ')
 }else{
  ui.total.textContent=score
  ui.summary.textContent=(score>record?'Nouveau record':'Bravo')+(nickname?', '+nickname:'')+' !'
  record=Math.max(record,score)
  try{localStorage.alfaRecord=record}catch{}
  ui.detail.textContent=score+' / '+history.length+' • Série de '+best
 }
 ui.history.replaceChildren(...history.map(x=>{
  const div=document.createElement('div')
  div.textContent=(players.length===2?x.player+' · ':'')+(x.ok?'✓ ':'✕ ')+x.a+' · '+x.heard
  div.style.color=x.ok?'var(--mint)':'var(--gold)'
  return div
 }))
}
function home(){
 hush()
 for(const p of players){clearTimeout(p.reset);p.preview=null}
 players=[]
 ui.face1.removeAttribute('src');ui.face2.removeAttribute('src')
 release();direct?.close();direct=null;cancel();change('home');screen('home');ui.studio.textContent='Nouvelle série au prochain départ'}
ui.homeBtn.onclick=home
function openDialog(){
 const playing=!ui.round.hidden
 if(playing){
  if(phase==='judge'){wait(80,()=>{if(document.hidden&&!dialog.open)openDialog()});return}
 
  hush();recorder.pause(true);cancel();change('paused')
 }
 ui.title.textContent=playing?'En pause':'Comment jouer'
 ui.rules.hidden=playing;ui.quit.hidden=!playing
 ui.resume.textContent=playing?'Reprendre':'Compris'
 dialog.showModal()
}
ui.pause.onclick=ui.help.onclick=openDialog
ui.quit.onclick=()=>{dialog.close();home()}
ui.resume.onclick=()=>{
 dialog.close()
 if(phase==='paused'){
  recorder.pause(false);unlock()
  if(!deck.length)start()
  else{if(idx>=deck.length)deck.push(...build());ask()}
 }
}
dialog.oncancel=e=>{e.preventDefault();ui.resume.click()}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&phase==='home'){endCheck();release()}
 if(document.hidden&&!ui.round.hidden&&!dialog.open)openDialog()
})
