import {questions,voice,scripts} from './web/live.mjs'
const key=process.env.OPENROUTER_API_KEY,signal=new AbortController().signal
const t=Date.now(),jobs=[]
await questions(key,'ABCD',new Set(),'facile',signal,x=>{
 console.log('TEXTE',x.l,Date.now()-t)
 jobs.push(Promise.all(scripts(x).map(s=>voice(key,s,signal))).then(()=>console.log('PRET',x.l,Date.now()-t),e=>console.warn('SON',e.message)))
})
await Promise.all(jobs)
if(!jobs.length)throw Error('Aucune ligne valide')
