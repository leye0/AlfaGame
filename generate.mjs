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
  messages:[{role:'user',content:`Auteur de quiz radio francophone québécois. Invente deux devinettes originales par initiale de ${group}, faciles à moyennes. Réponse unique évidente et connue au Québec, nom commun au singulier, verbe ou nom propre. Pour les lettres rares accepte un lieu. Varie sciences, cuisine, double sens, sport, culture, vie courante. Français naturel, vif, 5 à 11 mots, sans donner la réponse, sans abréviation. Vérifie faits et initiales (É = E). Renvoie uniquement un tableau JSON de 26 listes ["réponse","définition","chute","variante STT"]. Variante STT = homophone plausible ou découpage phonétique de la réponse, sinon chaîne vide. La chute est une mini blague orale de 2 à 5 mots liée au mot révélé, bienveillante, sans répéter la réponse, humoristique même si on a passé. Exemple pour escargot : "Il arrive demain !".`}]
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
const names='a bé cé dé e effe gé ache i ji ka elle aime enne o pé ku erre esse té u vé double-vé ix i-grec zède'.split(' ')
async function voice(row,format,reply=false){
 const r=await api('audio/speech',{model:'hexgrad/kokoro-82m',voice:'ff_siwis',
  input:reply?row.a+' ! '+row.j:'Lettre '+names[letters.indexOf(row.l)]+'. '+row.q,response_format:format})
 let b=Buffer.from(await r.arrayBuffer())
 if(b.length<900||r.headers.get('content-type')?.includes('json'))throw Error('Son invalide')
 if(format==='pcm'){
  const h=Buffer.from('524946460000000057415645666d74201000000001000100c05d000080bb0000020010006461746100000000','hex')
  h.writeUInt32LE(b.length+36,4);h.writeUInt32LE(b.length,40)
  b=Buffer.concat([h,b])
 }
 row[reply?'reply':'audio']='data:audio/'+(format==='pcm'?'wav':'mpeg')+';base64,'+b.toString('base64')
}
let fmt='mp3'
try{await voice(rows[0],fmt)}catch(e){
 console.warn(e.message); fmt='pcm'
 try{await voice(rows[0],fmt)}catch(e){console.warn(e.message);fmt=null}
}
if(fmt){
 const queue=[...rows.slice(1).map(x=>[x,false]),...rows.map(x=>[x,true])]
 async function worker(){
  while(queue.length){const [row,reply]=queue.shift(); await voice(row,fmt,reply).catch(e=>console.warn(e.message))}
 }
 await Promise.all([worker(),worker(),worker()])
}
console.log(rows.length,'questions,',rows.filter(x=>x.audio).length,'voix',rows.filter(x=>x.reply).length,'répliques')
for(const [i,x] of rows.entries()){
 for(const k of ['audio','reply'])if(x[k]){
  const file='clip-'+i+'-'+k+(fmt==='pcm'?'.wav':'.mp3')
  writeFileSync('web/'+file,Buffer.from(x[k].split(',')[1],'base64'))
  x[k]=file
 }
}
writeFileSync('web/pack.json',JSON.stringify(rows,null,1))
