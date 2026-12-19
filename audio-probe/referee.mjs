import {oralVerdict} from './phonetics.mjs?lex=384'
import {render} from './settings.mjs?quiz=7'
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
  return verdict!=='IA'&&verdict!=='refus'
 }
 if(!/^[012]$/.test(v))throw Error('Verdict invalide')
 return v==='2'?null:v==='1'
}
