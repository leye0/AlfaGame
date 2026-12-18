import {readFileSync,writeFileSync} from 'node:fs'
const key=process.env.OPENROUTER_API_KEY
if(!key) throw Error('OPENROUTER_API_KEY absent')
async function api(path, body){
 const r=await fetch('https://openrouter.ai/api/v1/'+path,{
  method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
  body:JSON.stringify(body),signal:AbortSignal.timeout(120000)
 })
 if(!r.ok){
  const err=await r.json().catch(()=>({}))
  throw Error(path+' HTTP '+r.status+' '+String(err.error?.message).replaceAll(key,'***').slice(0,180))
 }
 return r
}
const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const rows=[]
if(process.argv.includes('--edition')){
 rows.push(...JSON.parse(readFileSync('edition.json')))
}else{
const catalog=await (await fetch('https://openrouter.ai/api/v1/models')).json()
const models=catalog.data.map(x=>x.id).filter(id=>/^xiaomi\/mimo-.*pro$/i.test(id)).sort().reverse()
console.log('MiMo Pro',models)
const model=models[0]||'xiaomi/mimo-v2.6-pro'
for(const group of ['ABCDEFGHIJKLM','NOPQRSTUVWXYZ']){
 const r=await api('chat/completions',{
  model,reasoning:{enabled:false},max_tokens:12000,
  messages:[{role:'user',content:`Auteur de quiz radio francophone québécois. Invente deux devinettes originales par initiale de ${group}, de niveau intermédiaire pour adultes. Réponse unique et familière au Québec, nom commun, adjectif ou verbe. Aucun nom propre, lieu, village ou terme spécialisé. Pour une initiale rare, accepte un emprunt courant. Varie sciences, cuisine, double sens, sport, culture, vie courante. Français naturel, vif, 5 à 11 mots, sans donner la réponse, sans abréviation. Vérifie faits et initiales (É = E). Renvoie uniquement un tableau JSON de 26 listes ["réponse","définition","chute","variante STT"]. Variante STT = homophone plausible ou découpage phonétique de la réponse, sinon chaîne vide. La chute est une mini blague orale de 2 à 5 mots liée au mot révélé, bienveillante, sans répéter la réponse, humoristique même si on a passé.`}]
 })
 const s=(await r.json()).choices[0].message.content
 for(const [raw] of (s||'').matchAll(/\[[^\[\]]*\]/g)){
  let pair
  try{pair=JSON.parse(raw)}catch{continue}
  if(!Array.isArray(pair)||pair.length<3||pair.some(x=>typeof x!=='string'))continue
  const [a,q,j,v]=pair.map(x=>x.trim())
  const l=a.normalize('NFD')[0]?.toUpperCase()
  if(!l||!group.includes(l)||!/^\p{L}[\p{L} ’'-]{1,25}$/u.test(a)||q.length<12||q.length>94||q.toLowerCase().includes(a.toLowerCase()))continue
  if(rows.some(x=>x.a.toLowerCase()===a.toLowerCase())||rows.filter(x=>x.l===l).length>=2)continue
  rows.push({l,a,q,variants:v&&v.length<36?[v]:[],j:j.length<=45?j:""})
 }
}
console.log('Définitions MiMo',rows.length)
}
const {base}=await import('./web/base.mjs')
for(const x of base)if(!rows.some(y=>y.a===x.a))rows.push(x)
if(!rows.length)throw Error('Aucune question')
import {scripts} from './web/live.mjs'
import {model as speechModel,drama} from './web/drama.mjs'
const queue=rows.flatMap((row,i)=>scripts(row).map((input,k)=>({row,i,k,body:drama(input,k?'reply':'question')})))
const bytes=queue.reduce((n,x)=>n+Buffer.byteLength(x.body.input),0)
const price=(await (await fetch('https://openrouter.ai/api/v1/models?output_modalities=speech')).json()).data?.find(x=>x.id===speechModel)?.pricing
console.log('DRAMA bytes',bytes,'catalog',price)
const ids=[]
async function worker(){
 while(queue.length){
  const {row,i,k,body}=queue.shift()
  for(let attempt=0;attempt<3;attempt++){
   try{
    const r=await api('audio/speech',body)
    const b=Buffer.from(await r.arrayBuffer())
    if(b.length<1500||r.headers.get('content-type')?.includes('json'))throw Error('Audio invalide')
    const field=k?'reply':'audio'
    row[field]='clip-'+i+'-'+field+'.mp3'
    writeFileSync('web/'+row[field],b)
    if(!ids.length)console.log('DRAMA price headers',Array.from(r.headers.keys()).filter(x=>/cost|usage|bill/.test(x)))
    ids.push([r.headers.get('x-generation-id'),Buffer.byteLength(body.input)])
    break
   }catch(e){
    if(attempt===2||/HTTP 40[123]/.test(e.message))throw e
    await new Promise(resolve=>setTimeout(resolve,1500*(attempt+1)))
   }
  }
 }
}
await Promise.all([worker(),worker(),worker(),worker()])
console.log(rows.length,'questions,',ids.length,'extraits')
writeFileSync('web/pack.json',JSON.stringify(rows,null,1))
for(const [id,size] of ids.slice(0,3)){
 if(!id)continue
 try{
  const r=await fetch('https://openrouter.ai/api/v1/generation?id='+encodeURIComponent(id),{headers:{Authorization:'Bearer '+key}})
  const d=(await r.json()).data
  console.log('DRAMA lookup',r.status,size,'USD',d?.total_cost,'per million',d?.total_cost*1e6/size)
 }catch{}
}
