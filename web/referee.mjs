import {clean,words} from './base.mjs?oral=2'
import {oralVerdict,similarity,pronunciations} from './phonetics.mjs?lex=384'
import {render} from './settings.mjs?quiz=7'
// Similarity can corroborate a second reading, never award a point by itself.
function consistent(first,second){
 const simplify=text=>words(text).replace(/^(?:tiens|je disais) /,'').replace(/ je (?:crois|pense)$/,'')
 const left=simplify(first),right=simplify(second)
 const a=clean(left),b=clean(right)
 if(!a||!b)return false
 if(a===b)return true
 if(/\b(?:pas|ou|ni|non)\b/.test(left+' '+right))return false
 if(similarity(a,b)>=.6)return true
 const sounds=pronunciations(left)
 return pronunciations(right).some(p=>sounds.some(q=>similarity(p,q)>=.6))
}
export const textModel='deepseek/deepseek-v4-flash-0731'
export async function judge(row,heard,token,audio=null,timeout=2600){
 const {a,q,l}=row
 const context=JSON.stringify({initiale:l,indice:q,cible:a,transcriptions:heard})
 const content=audio?[]:[{type:'text',text:context}]
 if(audio){
  let binary=''
  for(let i=0;i<audio.bytes.length;i+=8192)binary+=String.fromCharCode(...audio.bytes.subarray(i,i+8192))
  content.push({type:'input_audio',input_audio:{format:audio.format,data:btoa(binary)}})
 }
 const system=render(audio?'judgeAudio':'judgeText',{region:globalThis.document?.documentElement.lang==='fr-FR'?'de France':'du Québec'})
 const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{
  method:'POST',signal:AbortSignal.timeout(timeout),
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({model:audio?'google/gemini-3.1-flash-lite':textModel,temperature:0,max_tokens:audio?32:128,
   reasoning:{enabled:false},provider:{sort:'latency'},messages:[
   {role:'system',content:system},{role:'user',content}
  ]})
 })
 if(!r.ok)throw Error('HTTP '+r.status)
 const choice=(await r.json()).choices?.[0]
 const v=choice?.message?.content?.trim()
 if(audio){
  // A second independent transcription, never a model-supplied point.
  if(!v||choice.finish_reason==='length'||!/[a-zà-ÿ]/i.test(v)||/^\[?inaudible\]?[.!]?$/i.test(v))return null
  const verdict=oralVerdict(row,[v])
  if(verdict==='refus')return false
  if(!heard.some(text=>consistent(text,v)))return null
  return verdict!=='IA'
 }
 if(!/^[012]$/.test(v))throw Error('Verdict invalide')
 return v==='2'?null:v==='1'
}
