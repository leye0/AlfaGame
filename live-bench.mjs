import {questions} from './web/live.mjs'
import {clean} from './web/base.mjs'
const seen=new Set(),clues=new Set(),signal=new AbortController().signal
for(let round=1;round<=2;round++){
 const group='ABCDEFGH',received=new Set()
 for(let attempt=0;attempt<2&&received.size<group.length;attempt++){
  const missing=[...group].filter(l=>!received.has(l)).join('')
  await questions(process.env.OPENROUTER_API_KEY,missing,seen,'intermédiaire',signal,x=>{
   if(clues.has(clean(x.q))||seen.has(clean(x.a)))return
   seen.add(clean(x.a));clues.add(clean(x.q));received.add(x.l)
   console.log('MIMO',round,x.a,x.q)
  })
 }
 console.log('TOTAL',round,received.size)
 if(received.size<7)process.exitCode=1
}
