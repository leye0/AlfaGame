import {drama} from './drama.mjs'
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
 const [a,q,j,v='']=line.split('|').map(s=>s.trim())
 const l=a?.normalize('NFD')[0]?.toUpperCase()
 if(!group.includes(l)||!/^\p{L}[\p{L} ’'-]{1,24}$/u.test(a)||excluded.has(clean(a)))return
 if(!q||q.length<12||q.length>60||q.split(/\s+/).length>10||a.length>12||/^(ambre|ivoire|xénon|xénophobie|isthme|équidé|ornithorynque|ytterbium)$/i.test(a)||!j||j.length>52||clean(q).includes(clean(a)))return
 return {a,l,q,j,live:true,variants:v&&v.length<=28?[v]:[]}
}
export async function questions(token,group,excluded,level,signal,emit,nickname=""){
 const avoid=[...excluded].filter(w=>group.includes(w[0]?.toUpperCase())).slice(-60)
 const examples=['avion arbre abeille ananas','banane ballon bateau bébé','chat chien carotte chaussure','dent dauphin douche dé','école éléphant étoile eau','fleur frigo feu four','gâteau gant girafe glace','horloge hélicoptère hiver hibou','île igloo insecte image','jardin jupe jus jaune','kiwi kangourou karaté koala','lait lune livre lit','maison maman mouton main','neige nez nuit nuage','orange œuf oreille ours','pomme pain poisson piano','quatre queue Québec quille','rouge rose roue roi','soleil soupe savon souris','train table tomate téléphone','un uniforme usine ustensile','vélo vache vert voiture','wagon wifi wok','xylophone','yoga yogourt yo-yo','zèbre zoo zéro']
 const hints=[...group].map(l=>examples[letters.indexOf(l)]).join(', ')
 const prompt=`Quiz éclair familial en français du Québec, niveau primaire, réponse évidente en une seconde. Une ligne par lettre dans cet ordre : ${group}. Commence directement par le mot. Format strict, sans titre ni numérotation :
Mot|Indice de 4 à 8 mots|Blague de 2 à 5 mots|Homophone éventuel
La première lettre du mot doit correspondre. Niveau ${level}. Vise la facilité de ces exemples : Chat|Il miaule et ronronne. Banane|Fruit jaune qu’on épluche. Neige|Elle tombe en flocons. Choisis un mot très fréquent connu à 7 ans, comme ${hints}, ou un autre aussi simple. Privilégie animaux, aliments, maison, école, couleurs et expressions familières à compléter. Indice très direct, concret, univoque, sans la réponse. Aucune énigme, aucune référence culturelle, aucun terme scientifique ou technique, aucune définition de dictionnaire. Pour X, prends xylophone et parle des baguettes. Blague brève et bienveillante liée au mot, pas de moquerie ni mise en garde. Dernier champ vide sauf vrai homophone de dictée. Évite ces mots : ${avoid.join(', ')}. ${nickname?'Le prénom du joueur est '+JSON.stringify(nickname)+'. Adresse-lui parfois la blague par son prénom, au plus une fois par groupe. Ne le cite jamais dans un indice.':''}`
 const res=await post(token,'chat/completions',{model:'xiaomi/mimo-v2.6-pro',stream:true,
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
export function studio(token,recent,decode,notify,nickname=""){
 const controller=new AbortController(),signal=controller.signal
 const excluded=new Set(recent),slots=new Map(),pending=[],groups=[]
 let cursor=0,scheduled=0,workers=0,busy=false,failures=0,level='très facile'
 const count=()=>[...slots.values()].filter(x=>x.audio&&x.reply).length
 function update(){if(!signal.aborted)notify(count(),failures)}
 function pump(){
  while(workers<2&&pending.length&&!signal.aborted){
   const [pos,x]=pending.shift()
   if(pos<cursor)continue
   workers++
   Promise.all(scripts(x).map((s,i)=>voice(token,s,signal,i?'reply':'question').then(decode))).then(([audio,reply])=>{
    if(!signal.aborted&&pos>=cursor)Object.assign(x,{audio,reply})
   }).catch(()=>{failures++}).finally(()=>{workers--;update();pump()})
  }
 }
 async function write(){
  if(signal.aborted||busy||!groups.length)return
  const [start,n]=groups.shift()
  if(start+n<=cursor)return write()
  busy=true
  const group=Array.from({length:n},(_,i)=>letters[(start+i)%26]).join('')
  let valid=0
  try{
   await questions(token,group,excluded,level,signal,x=>{
    const pos=start+group.indexOf(x.l)
    if(signal.aborted||pos<cursor||excluded.has(clean(x.a)))return
    valid++
    excluded.add(clean(x.a));slots.set(pos,x);pending.push([pos,x]);pump()
   },nickname)
  }catch{}
  if(!valid)failures++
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
  take(i,fallback,combo,misses){
   const x=slots.get(i)
   slots.delete(i);cursor=i+1
   const picked=x?.audio&&x.reply?x:fallback
   excluded.add(clean(picked.a))
   level=misses>=2?'maternelle, indice évident en 4 mots':'très facile'
   fill();update()
   return picked
  },
  close(){controller.abort();slots.clear();pending.length=groups.length=0}
 }
}
