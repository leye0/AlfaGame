import {questions} from './web/live.mjs'
import {clean} from './web/base.mjs'
const send=globalThis.fetch
globalThis.fetch=async (...args)=>{
 const response=await send(...args)
 response.clone().text().then(body=>{
  let text=''
  for(const line of body.split('\n')){
   if(!line.startsWith('data: '))continue
   try{text+=JSON.parse(line.slice(6)).choices?.[0]?.delta?.content||''}catch{}
  }
  console.log('FORMAT',JSON.stringify(text.slice(0,220)))
 }).catch(()=>{})
 return response
}
const seen=new Set(),clues=new Set(),signal=new AbortController().signal
for(let round=1;round<=2;round++){
 globalThis.document={documentElement:{lang:round===1?'fr-CA':'fr-FR'}}
 const group='ABCDEFGH',received=new Set()
 for(let attempt=0;attempt<2&&received.size<group.length;attempt++){
  const missing=[...group].filter(l=>!received.has(l)).join('')
  await questions(process.env.OPENROUTER_API_KEY,missing,seen,'soutenu',signal,x=>{
   if(clues.has(clean(x.q))||seen.has(clean(x.a)))return
   seen.add(clean(x.a));clues.add(clean(x.q));received.add(x.l)
   console.log(document.documentElement.lang,round,x.a,x.q)
  })
 }
 console.log('TOTAL',round,received.size)
 if(received.size<7)process.exitCode=1
}
