import {render} from './settings.mjs?quiz=3'
export const textModel='deepseek/deepseek-v4-flash-0731'
export async function judge({a,q,l},heard,token,audio=null,timeout=2600){
 const context=JSON.stringify({initiale:l,indice:q,cible:a,transcriptions:heard})
 const content=[{type:'text',text:context}]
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
 const v=(await r.json()).choices?.[0]?.message?.content?.trim()
 if(!/^[012]$/.test(v))throw Error('Verdict invalide')
 return v==='2'?null:v==='1'
}
