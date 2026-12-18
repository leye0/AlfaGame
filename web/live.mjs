import {drama} from './drama.mjs?duel=2'
import {letters,clean} from './base.mjs'
async function post(token,path,body,signal,timeout){
 const res=await fetch('https://openrouter.ai/api/v1/'+path,{
  method:'POST',signal:AbortSignal.any([signal,AbortSignal.timeout(timeout)]),
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)
 })
 if(!res.ok)throw Error('HTTP '+res.status)
 return res
}
export function parseLine(line,group,excluded){
 const [a,q,j,v='']=line.replace(/^\s*(?:[-*•]|\d+[.)]|[A-Z]\s*[:.)–-])\s*/u,'').replaceAll('**','').split('|').map(s=>s.trim())
 const l=a?.normalize('NFD')[0]?.toUpperCase()
 if(!group.includes(l)||!/^\p{L}[\p{L} ’'-]{1,24}$/u.test(a)||excluded.has(clean(a)))return
 if(!q||q.length<12||q.length>84||q.split(/\s+/).length>15||a.length>18||!j||j.length>52||wordsInClue(q,a))return
 return {a,l,q,j,live:true,variants:v&&v.length<=28?[v]:[]}
}
function wordsInClue(q,a){
 const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim()
 return (' '+normalize(q)+' ').includes(' '+normalize(a)+' ')
}
const themes=['cuisine','voyage','sports','musique','bricolage','vie de bureau','cinéma','arts','métiers','nature','corps humain','vêtements','vie en ville','expressions françaises','météo','loisirs','sciences du quotidien','jeux','jardin','transports','objets anciens','maison']
export async function questions(token,group,excluded,level,signal,emit,nickname=""){
 const avoid=[...excluded].filter(w=>group.includes(w[0]?.toUpperCase())).slice(-140)
 const pool=[...themes]
 const angles=[...group].map(l=>l+' '+pool.splice(Math.floor(Math.random()*pool.length),1)[0])
 const prompt=`Jeu télévisé de mots en français ${globalThis.document?.documentElement.lang==='fr-FR'?'de France, registre oral naturel en France':'du Québec, français standard parlé au Québec, sans tournures typiques de France ni imitation folklorique'}. Applique ce registre à la solution, à l’indice et à la réplique. Aucun anglicisme, calque anglais ou mot anglais même pour les initiales rares. Niveau soutenu pour adultes habitués aux jeux de lettres. Une ligne par lettre dans cet ordre : ${group}. Aucun titre ni numérotation.
Mot|Indice de 6 à 12 mots|Réplique amusante de 2 à 6 mots|Homophone éventuel
Choisis un nom commun familier ou un adjectif usuel commençant par la lettre imposée, 18 caractères maximum. Pour chaque lettre, cherche plusieurs solutions en silence et choisis une réponse différente des classiques des abécédaires. Aucun nom propre, village, lieu, terme pointu ou anecdote obscure. 
Difficulté : ${level}. Vise cinq à sept secondes de réflexion. Exige deux étapes de déduction, un sens secondaire ou un croisement de domaines. Rejette les définitions scolaires, les associations réflexes et les descriptions littérales de la fonction principale. Indice oral naturel, précis, une seule réponse évidente après réflexion. Combine deux propriétés vérifiables en une phrase fluide, dont un détail distinctif qui élimine les autres réponses de même initiale. Varie les mécanismes entre double sens courant, expression à compléter, fonction et situation concrète. Réserve la fantaisie à la réplique.
Avant de répondre, vérifie que l’indice est vrai et assez précis pour retrouver le mot sans connaître le thème. Remplace les métaphores inventées, descriptions génériques, associations arbitraires et affirmations douteuses. Si le thème mène à un terme spécialisé, abandonne le thème et privilégie un mot usuel. Ne cite ni la réponse ni un mot de la même famille. Évite les associations enfantines et les devinettes floues. Réplique liée à la solution. Laisse le dernier champ vide sauf homophone réel.
Catégories à varier : ${angles.join(', ')}.
Réponses interdites (sans accents) : ${avoid.join(', ')}.
${nickname?'Le prénom du joueur est '+JSON.stringify(nickname)+'. Utilise-le dans une réplique au plus, jamais dans un indice.':''}`
 const res=await post(token,'chat/completions',{model:'xiaomi/mimo-v2.6-pro',stream:true,temperature:.65,
  reasoning:{enabled:false},provider:{sort:'latency'},max_tokens:1200,
  messages:[{role:'user',content:prompt}]},signal,20000)
 let raw='',line=''
 const decoder=new TextDecoder(),seen=new Set()
 function accept(s){
  const item=parseLine(s.trim(),group,excluded)
  if(item&&!seen.has(item.l)){seen.add(item.l);emit(item)}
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
    if(seen.size===group.length)return
   }
  }
  if(line)accept(line)
 }finally{await reader.cancel().catch(()=>{})}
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

// One rolling window per round. A late result never replaces a clue already shown.
export function studio(token,recent,decode,notify,nickname="",history=[]){
 const controller=new AbortController(),signal=controller.signal
 const used=new Set()
 const clues=new Set(history.map(item=>clean(item.q)))
 const excluded=new Set(recent),slots=new Map(),pending=[],groups=[]
 let cursor=0,scheduled=0,workers=0,busy=false,failures=0,created=0,level='soutenu'
 const count=()=>[...slots.values()].filter(x=>x.audio).length
 function update(){if(!signal.aborted)notify(count(),failures,created)}
 function pump(){
  while(workers<2&&pending.length&&!signal.aborted){
   const [pos,x]=pending.shift()
   if(pos<cursor)continue
   workers++
   Promise.allSettled(scripts(x).map(async(s,i)=>{
    const clip=await voice(token,s,signal,i?'reply':'question').then(decode)
    if(!signal.aborted){x[i?'reply':'audio']=clip;update()}
   })).finally(()=>{workers--;update();pump()})
  }
 }
 async function write(){
  if(signal.aborted||busy||!groups.length)return
  const [start,n]=groups.shift()
  if(start+n<=cursor)return write()
  busy=true
  const group=Array.from({length:n},(_,i)=>letters[(start+i)%26]).join('')
  const missing=()=>[...group].filter((_,i)=>start+i>=cursor&&!slots.has(start+i)).join('')
  const generate=async (lettersWanted,second)=>{
   const avoid=new Set(excluded)
   // Rare initials can run out of familiar words. Reuse an older answer
   // only on the second pass, with a new clue, never twice in the same game.
   if(second){
    for(const l of 'WXYZ'){
     const older=recent.filter(a=>a.startsWith(l.toLowerCase())).slice(0,-1)
     for(const a of older)if(!used.has(a))avoid.delete(a)
    }
   }
   await questions(token,lettersWanted,avoid,level,signal,x=>{
    const pos=start+group.indexOf(x.l)
    if(signal.aborted||pos<cursor||slots.has(pos)||clues.has(clean(x.q))||used.has(clean(x.a)))return
    created++
    used.add(clean(x.a));excluded.add(clean(x.a));clues.add(clean(x.q))
    slots.set(pos,x);pending.push([pos,x]);pump();update()
   },nickname)
  }
  try{
   await generate(group,false)
   if(missing()&&!signal.aborted)await generate(missing(),true)
   failures=missing().length===group.length?failures+1:0
  }catch{failures++}
  busy=false;update();write()
 }
 function fill(){
  if(signal.aborted||scheduled>=104||failures>=6)return
  const gap=cursor+10-scheduled
  if(gap>=4){
   const n=Math.min(gap,104-scheduled)
   groups.push([scheduled,n]);scheduled+=n;write()
  }
 }
 groups.push([0,4]);scheduled=4;fill()
 return {
  async ready(){
   const start=performance.now()
   while(!signal.aborted&&performance.now()-start<4500){
    if((slots.get(0)?.audio&&slots.get(1)?.audio)||(!busy&&!groups.length&&!workers))break
    await new Promise(r=>setTimeout(r,70))
   }
  },
  take(i,fallback,combo,misses,sound=true){
   const x=slots.get(i)
   slots.delete(i);cursor=i+1
   const picked=x||fallback
   used.add(clean(picked.a));clues.add(clean(picked.q))
   excluded.add(clean(picked.a))
   level=combo>=4?'expert, double sens subtil':'soutenu'
   fill();update()
   return picked
  },
  close(){controller.abort();slots.clear();pending.length=groups.length=0}
 }
}
