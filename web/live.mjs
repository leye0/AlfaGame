import {textModel} from './referee.mjs?quiz=7b'
import {profileStore} from './profile.mjs?duel=2'
import {render,variantKey,reviewEnabled} from './settings.mjs?quiz=7'
import {drama} from './drama.mjs?quiz=7'
import {base,letters,clean} from './base.mjs'
async function post(token,path,body,signal,timeout){
 const res=await fetch('https://openrouter.ai/api/v1/'+path,{
  method:'POST',signal:AbortSignal.any([signal,AbortSignal.timeout(timeout)]),
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)
 })
 if(!res.ok)throw Error('HTTP '+res.status)
 return res
}
// A clue must work with the screen turned off. Normalize apostrophes and
// accents, while keeping questions about art and photography playable.

export function needsMedia(q){
 const text=String(q||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
 const direction=/\b(?:ci dessus|ci dessous|ci contre|ci joint|a l ecran|devant (?:toi|vous)|que (?:tu vois|vous voyez)|vois tu|voyez vous|regarde[rz]?|observe[rz]?|reconnais tu|reconnaissez vous|ecoutez)\b/
 const display=/\b(?:ici|affichee?s?|montree?s?|representee?s?|illustree?s?|presentee?s?|surlignee?s?|indiquee? par|en surbrillance|en arriere plan|au premier plan|en gros plan)\b/
 const reference=/\b(?:cette|ces|ce|cet|sur l|dans l|sur la|dans la|sur le|dans le|a partir de l|sous l|grace a l|d apres l) (?:images?|photos?|photographies?|illustrations?|dessins?|cliches?|visuels?|videos?|extraits?|enregistrements?|sequences?|schemas?|graphiques?|portraits?|cartes?|figures?|plans?|tableaux?|logos?|drapeaux?)\b/
 const implicit=/\b(?:sur|dans|selon|montre|represente|regardant|observant|voyant|de|a) (?:cette |la |l |une )?(?:image|photo|illustration|video)\b/
 const unnamed=/^(?:quel(?:le)?s?|qui|que|comment|ou|a quel(?:le)?|de quel(?:le)?)\b.*\b(?:ce|cet|cette|ces) (?:\w+ ){0,2}\w+$/
 return unnamed.test(text)||direction.test(text)||display.test(text)||reference.test(text)||implicit.test(text)
}
// Count lexical tokens only. Apostrophes and internal hyphens join a single word.
export function openQuestion(q){
 if(!q||!q.endsWith('?')||q.indexOf('?')!==q.length-1)return false
 const normalized=q.normalize('NFC').toLowerCase().replace(/[‐‑]/g,'-').replace(/’/g,"'")
 const tokens=normalized.match(/[\p{L}\p{N}]+(?:[-'][\p{L}\p{N}]+)*/gu)||[]
 if(tokens.length<3||tokens.length>15)return false
 const text=tokens.join(' ')
 if(/\best-ce que c'est\b|\bc'est (?:qui|quoi)$/.test(text))return false
 return /^(?:(?:à|au|aux|de|du|des|en|par|pour|sur|sous|dans|entre|avec|vers|chez|contre|après|avant|depuis|autour de|près de|au cours de|à partir de) |d')?(?:qui|quels?|quelles?|où|comment|que|quoi|lequel|laquelle|lesquels|lesquelles|auquel|auxquels|auxquelles|duquel|desquels|desquelles)(?: |$)|^qu'/.test(text)
}
export function parseLine(line,group,excluded){
 const [a,q,j,v='']=line.replace(/^\s*\|?\s*[A-Z]\s*\|\s*/u,'').replace(/^\s*\|/,'').replace(/^\s*(?:[-*•]|\d+[.)]|[A-Z]\s*[:.)–-])\s*/u,'').replaceAll('**','').split('|').map(s=>s.trim())
 const l=a?.normalize('NFD')[0]?.toUpperCase()
 if(!group.includes(l)||!/^\p{L}[\p{L} ’'-]{1,24}$/u.test(a)||excluded.has(clean(a)))return
 // Calendar and numeric answers are ambiguous in an alphabet round.
 if(/^(?:quand\b|combien\b|(?:(?:en|à|depuis|durant) )?quel(?:le)?s? (?:jour|date|année|mois|siècle|heure|nombre|chiffre)s?\b)/iu.test(q))return
 if(needsMedia(q))return
 if(!openQuestion(q)||q.length>150||a.length>18||!j||j.length>52||wordsInClue(q,a))return
 return {a,l,q,j,live:true,variants:v&&v.length<=28?[v]:[]}
}
function wordsInClue(q,a){
 const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim()
 return (' '+normalize(q)+' ').includes(' '+normalize(a)+' ')
}
const themes=['géographie mondiale','musique populaire','grands événements historiques','cinéma','sports','arts','gastronomie','monde animal','corps humain','astronomie','sciences du quotidien','littérature','nature','inventions','patrimoine','culture populaire']
// A separate editor checks the facts before we spend time synthesizing speech.
export async function review(token,items,excluded,signal,emit){
 if(!items.length||signal.aborted)return
 const language=globalThis.document?.documentElement.lang==='fr-FR'?'France':'Québec'
 const system=render('review',{region:language,oral:render('oral')})
 const input=items.map(({q,l},i)=>(i+1)+'|'+q+' La réponse commence par la lettre '+l+'.').join('\n')
 const response=await post(token,'chat/completions',{
  model:textModel,temperature:0,max_tokens:500,reasoning:{enabled:false},provider:{sort:'latency'},
  messages:[{role:'system',content:system},{role:'user',content:input}]
 },signal,4500)
 const result=(await response.json()).choices?.[0]?.message?.content
 if(typeof result!=='string'||signal.aborted)return
 // Give the reviewer the same initial as the player, without revealing the solution.
 const replies=new Map()
 for(const line of result.split('\n')){
  const [id,answer,...extra]=line.trim().split('|').map(x=>x.trim())
  if(!/^[1-9]\d*$/.test(id))continue
  replies.set(id,replies.has(id)||extra.length?null:answer)
 }
 items.forEach((item,i)=>{
  const answer=replies.get(String(i+1))
  if(!answer||/^(NON|OK)$/i.test(answer)||needsMedia(item.q))return
  if(clean(answer)===clean(item.a)&&!excluded.has(clean(item.a)))emit(item)
 })
}
export async function questions(token,group,excluded,level,signal,emit,nickname="",verify=reviewEnabled){
 const avoid=[...excluded].filter(w=>group.includes(w[0]?.toUpperCase())).slice(-140)
 const pool=[...themes]
 const angles=[...group].map(()=>pool.splice(Math.floor(Math.random()*pool.length),1)[0])
 const france=globalThis.document?.documentElement.lang==='fr-FR'
 const topics=france?'':render('topicsCA')
 const prompt=render('questions',{
  registre:render(france?'registerFR':'registerCA'),
  oral:render('oral'),lettres:group,niveau:level,categories:angles.join(', '),exclusions:avoid.join(', '),
  personnalisation:nickname?render('personal',{prenom:JSON.stringify(nickname)}):''
 })+(topics?'\n'+topics:'')
 const res=await post(token,'chat/completions',{model:'xiaomi/mimo-v2.6-pro',stream:true,temperature:.65,
  reasoning:{enabled:false},provider:{sort:'latency'},max_tokens:1200,
  messages:[{role:'user',content:prompt}]},signal,20000)
 let raw='',line=''
 const decoder=new TextDecoder(),seen=new Set(),batch=[],checks=[]
 function flush(){
  if(!batch.length)return
  const items=batch.splice(0)
  checks.push(review(token,items,excluded,signal,emit).catch(error=>error))
 }
 function accept(s){
  const item=parseLine(s.trim(),group,excluded)
  if(!item||seen.has(clean(item.a))||signal.aborted)return
  seen.add(clean(item.a))
  if(!verify)return emit(item)
  batch.push(item)
  if(batch.length===3)flush()
 }
 const reader=res.body.getReader()
 try{
  while(true){
   const {value,done}=await reader.read()
   if(done)break
   raw+=decoder.decode(value,{stream:true})
   const events=raw.split('\n');raw=events.pop()
   for(const e of events){
    if(!e.startsWith('data:'))continue
    const data=e.slice(5).trim()
    if(data==='[DONE]')continue
    line+=JSON.parse(data).choices?.[0]?.delta?.content||''
    const lines=line.split('\n');line=lines.pop()
    lines.forEach(accept)
    if(seen.size>=group.length*2)return
   }
  }
  if(line)accept(line)
 }finally{
  flush()
  reader.cancel().catch(()=>{})
  const error=(await Promise.all(checks)).find(Boolean)
  if(error)throw error
 }
}
export async function voice(token,input,signal,style){
 const r=await post(token,'audio/speech',drama(input,style),signal,16000)
 const data=await r.arrayBuffer()
 if(data.byteLength<900||r.headers.get('content-type')?.includes('json'))throw Error('Audio invalide')
 return data
}
export function scripts(x){
 return ['Lettre '+x.l+' ! '+x.q,x.a+' ! '+x.j]
}

// Store only reviewed text. Audio buffers belong to the current playback session.
function reserve(recent,clues,verify){
 const france=globalThis.document?.documentElement.lang==='fr-FR'
 const regional=france?['registerFR']:['registerCA','topicsCA']
 const key='alfaUnused.quiz4.'+(verify?'reviewed.'+textModel+'.':'direct.')+(france?'fr-FR':'fr-CA.canada1')+variantKey(['questions','review','oral','personal',...regional])
 let items=[]
 function save(){
  try{globalThis.localStorage.setItem(key,JSON.stringify(items))}catch{}
 }
 function add({a,q,j,variants=[]}){
  const x=parseLine([a,q,j,variants[0]].join('|'),letters,new Set(recent))
  if(!x||clues.has(clean(q))||items.some(y=>clean(y.a)===clean(a)||clean(y.q)===clean(q)))return
  if(items.filter(y=>y.l===x.l).length<4)items.push(x)
 }
 try{
  const saved=JSON.parse(globalThis.localStorage.getItem(key))
  if(Array.isArray(saved))for(const x of saved.slice(0,104)){
   if(x&&[x.a,x.q,x.j].every(v=>typeof v==='string')&&Array.isArray(x.variants))add(x)
  }
 }catch{}
 return {
  get items(){return items},
  keep(x){add(x);save()},
  consume(x){
   items=items.filter(y=>clean(y.a)!==clean(x.a)&&clean(y.q)!==clean(x.q))
   save()
  }
 }
}

// One rolling window per round. A late result never replaces a clue already shown.
export function studio(token,recent,decode,notify,nickname="",history=[]){
 const controller=new AbortController(),signal=controller.signal
 const used=new Set()
 const clues=new Set(history.map(item=>clean(item.q)))
 const verify=reviewEnabled
 const bank=reserve(recent,clues,verify)
 const fixed=new Set(base.map(x=>clean(x.a)))
 const excluded=new Set([...fixed,...recent,...bank.items.map(x=>clean(x.a))]),slots=new Map(),pending=[],groups=[]
 let cursor=0,scheduled=0,workers=0,writers=0,failures=0,created=0
 const count=()=>[...slots.values()].filter(x=>x.audio).length
 function update(){if(!signal.aborted)notify(count(),failures,created)}
 // A question can be selected while its audio is still queued or downloading.
 // Share the same task with the player and keep the live row intact.
 const requests=new WeakMap()
 async function record(x,style='question'){
  const text=scripts(x)[style==='reply'?1:0]
  const key=!x.live&&globalThis.indexedDB?'reserveVoice:'+JSON.stringify(drama(text,style)):null
  let data=key?await profileStore('readonly',s=>s.get(key)).catch(()=>null):null
  signal.throwIfAborted()
  if(!data){
   data=await voice(token,text,signal,style)
   if(key)profileStore('readwrite',s=>s.put(data,key)).catch(()=>{})
  }
  const clip=await decode(data)
  if(!signal.aborted){x[style==='reply'?'reply':'audio']=clip;update();return clip}
 }
 function narrate(x){
  if(x.audio||signal.aborted)return Promise.resolve(x.audio)
  if(!requests.has(x)){
   const job=record(x).catch(()=>null).finally(()=>requests.delete(x))
   requests.set(x,job)
  }
  return requests.get(x)
 }
 function pump(){
  while(workers<4&&pending.length&&!signal.aborted){
   const [pos,x]=pending.shift()
   if(pos<cursor)continue
   workers++
   Promise.allSettled([narrate(x),record(x,'reply')]).finally(()=>{workers--;pump()})
  }
 }
 function queue(pos,x){
  used.add(clean(x.a));excluded.add(clean(x.a));clues.add(clean(x.q))
  slots.set(pos,x);pending.push([pos,x]);pending.sort((a,b)=>a[0]-b[0]);pump();update()
 }
 const writing=new Set()
 async function write(){
  if(signal.aborted||writers>=2||!groups.length)return
  const [start,n,group]=groups.shift()
  if(start+n<=cursor)return write()
  writers++
  for(let i=start;i<start+n;i++)writing.add(i)
  const missing=()=>[...group].filter((_,i)=>start+i>=cursor&&!slots.has(start+i)).join('')
  const generate=async (lettersWanted,second)=>{
   const avoid=new Set(excluded)
   // Rare initials can run out of familiar words. Reuse an older answer
   // only on the second pass, with a new clue, never twice in the same game.
   if(second){
    for(const l of 'WXYZ'){
     const older=recent.filter(a=>a.startsWith(l.toLowerCase())).slice(0,-1)
     for(const a of older)if(!used.has(a)&&!fixed.has(a))avoid.delete(a)
    }
   }
   await questions(token,lettersWanted,avoid,"intermédiaire à soutenu",signal,x=>{
    const pos=start+group.indexOf(x.l)
    if(signal.aborted||clues.has(clean(x.q))||used.has(clean(x.a)))return
    // Never replay a previous player's personalized punchline.
    bank.keep(nickname&&clean(x.j).includes(clean(nickname))?{...x,j:'Et voilà !'}:x)
    if(pos<cursor||slots.has(pos)){excluded.add(clean(x.a));return}
    created++
    queue(pos,x)
   },nickname,verify)
  }
  for(let attempt=0;attempt<3&&missing()&&!signal.aborted;attempt++){
   try{await generate(missing(),attempt>0)}
   catch(error){
    if(signal.aborted||/^HTTP 4/.test(error.message)||attempt>0)break
   }
  }
  failures=missing().length===group.length?failures+1:0
  for(let i=start;i<start+n;i++)writing.delete(i)
  writers--;update();write()
 }
 function schedule(start,n){
  // Make saved questions available even while an earlier request is stalled.
  const group=Array.from({length:n},(_,i)=>letters[(start+i)%26]).join('')
  for(const [i,l] of [...group].entries()){
   if(start+i<cursor)continue
   const saved=bank.items.find(x=>x.l===l&&!used.has(clean(x.a))&&!clues.has(clean(x.q)))
   if(saved)queue(start+i,{...saved})
  }
  groups.push([start,n,group])
 }
 function fill(){
  if(signal.aborted||scheduled>=104)return
  const gap=cursor+10-scheduled
  if(gap>=4){
   const n=Math.min(gap,104-scheduled)
   schedule(scheduled,n);scheduled+=n;write()
  }
 }
 schedule(0,4);scheduled=4;write();fill()
 return {
  narrate,
  async ready(){
   const start=performance.now()
   while(!signal.aborted&&performance.now()-start<4500){
    if((slots.get(0)?.audio&&slots.get(1)?.audio)||(!writers&&!groups.length&&!workers))break
    await new Promise(r=>setTimeout(r,70))
   }
  },
  async waitFor(i,limit=3500){
   const until=performance.now()+limit
   while(!signal.aborted&&!slots.has(i)&&performance.now()<until&&
    (writing.has(i)||groups.some(([start,n])=>start<=i&&i<start+n))){
    await new Promise(resolve=>setTimeout(resolve,50))
   }
  },
  take(i,fallback,combo,misses,sound=true){
   const x=slots.get(i)
   slots.delete(i);cursor=i+1
   const picked=x||fallback
   if(!x&&sound&&picked.j&&!picked.reply)record(picked,'reply').catch(()=>{})
   bank.consume(picked)
   used.add(clean(picked.a));clues.add(clean(picked.q))
   excluded.add(clean(picked.a))
   fill();update()
   return picked
  },
  close(){controller.abort();slots.clear();pending.length=groups.length=0}
 }
}
