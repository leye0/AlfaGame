import {letters,clean} from './base.mjs'
const names='a bé cé dé e effe gé ache i ji ka elle aime enne o pé ku erre esse té u vé double-vé ix i-grec zède'.split(' ')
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
 if(!q||q.length<12||q.length>95||!j||j.length>52||clean(q).includes(clean(a)))return
 return {a,l,q,j,live:true,variants:v&&v.length<=28?[v]:[]}
}
export async function questions(token,group,excluded,level,signal,emit){
 const avoid=[...excluded].filter(w=>group.includes(w[0]?.toUpperCase())).slice(-60)
 const prompt=`Quiz oral québécois familial. Une ligne par lettre dans cet ordre : ${group}. Commence directement par le mot. Format strict, sans titre ni numérotation :
Mot|Indice unique de 5 à 10 mots|Blague de 2 à 5 mots|Homophone éventuel
La première lettre du mot doit correspondre. Nom courant ou lieu connu. Niveau ${level}. Varie les thèmes. Indice exact et naturel, sans la réponse. Blague brève et bienveillante liée au mot, pas de moquerie ni mise en garde. Dernier champ vide sauf vrai homophone de dictée. Évite ces mots : ${avoid.join(', ')}.`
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
export async function voice(token,input,signal){
 const r=await post(token,'audio/speech',{model:'hexgrad/kokoro-82m',voice:'ff_siwis',input,response_format:'mp3'},signal,9000)
 const data=await r.arrayBuffer()
 if(data.byteLength<900||r.headers.get('content-type')?.includes('json'))throw Error('Audio invalide')
 return data
}
export function scripts(x){
 return ['Lettre '+names[letters.indexOf(x.l)]+'. '+x.q,x.a+' ! '+x.j]
}
