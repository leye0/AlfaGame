import {words} from './base.mjs?oral=2'

// Derived from Lexique 3.83, New, Pallier et coll. (CC BY-SA 4.0).
// Keep offsets into the TSV, avoiding a permanent object per dictionary row.
let dictionary='', index=new Map()
const key=s=>s.toLowerCase().normalize('NFC').replaceAll('œ','oe').replaceAll('æ','ae').replace(/['’ -]+/g,' ')
const strip=s=>s.normalize('NFD').replace(/\p{M}/gu,'')
export async function installLexique(data){
 let batch=0
 const offsets=new Map(), aliases=new Map()
 for(let i=0;i<data.length;){
  if(++batch%6000===0&&typeof window!=='undefined')await new Promise(resolve=>setTimeout(resolve,0))
  const tab=data.indexOf('\t',i),end=data.indexOf('\n',i)
  if(tab<0||end>=0&&tab>end)throw Error('Lexique invalide')
  const form=key(data.slice(i,tab)),old=offsets.get(form)
  if(old===undefined)offsets.set(form,tab+1)
  else if(Array.isArray(old))old.push(tab+1)
  else offsets.set(form,[old,tab+1])
  const plain=strip(form)
  if(plain!==form)aliases.set(plain,aliases.has(plain)&&aliases.get(plain)!==form?null:form)
  if(end<0)break
  i=end+1
 }
 if(offsets.size<120000)throw Error('Lexique incomplet')
 for(const [plain,form] of aliases)if(form&&!offsets.has(plain))offsets.set(plain,offsets.get(form))
 dictionary=data
 index=offsets
}
export async function loadLexique(){
 const response=await fetch('lexique383.gz',{cache:'force-cache'})
 if(!response.ok)throw Error('Lexique indisponible')
 const bytes=new Uint8Array(await response.arrayBuffer())
 const data=bytes[0]===31&&bytes[1]===139
  ?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
  :new TextDecoder().decode(bytes)
 await installLexique(data)
}
export function entries(form){
 const offsets=index.get(key(form))
 if(offsets===undefined)return []
 return [].concat(offsets).map(start=>{
  const end=dictionary.indexOf('\n',start)
  const [phon,family,agreement]=dictionary.slice(start,end<0?undefined:end).split('\t')
  return {phon,family,agreement}
 })
}
function families(form){
 return entries(form).flatMap(({family})=>{
  if(!family)return []
  const n=family.lastIndexOf(':')+1
  return family.slice(n).split(',').map(lemma=>family.slice(0,n)+lemma)
 })
}
function related(a,b){
 if(!a||!b)return false
 if(a===b)return true
 const left=families(a)
 return left.length>0&&families(b).some(value=>left.includes(value))
}
export function sameInflection(a,b){
 const left=words(a),right=words(b)
 if(related(left,right))return true
 const parts=left.split(' '),other=right.split(' ')
 return parts.length>1&&parts.length===other.length&&parts.every((part,i)=>related(part,other[i]))
}
