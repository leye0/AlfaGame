import {judge} from './judge.mjs'
const cases=[
 ['Avocat','Il plaide au tribunal','à vos cas',true],
 ['Banc','Siège public du parc','bateau',false],
 ['Escargot','Il transporte sa coquille','est ce cargo',true],
 ['Marteau','Il enfonce les clous','manteau',false],
 ['Château','Demeure du roi','chat tôt',true],
 ['Poire','Fruit du poirier','pomme',false]]
await Promise.all(['openai/gpt-4.1-nano','google/gemini-2.5-flash-lite','meta-llama/llama-3.1-8b-instruct'].map(async model=>{
 for(const [a,q,h,want] of cases){
  const start=Date.now()
  try{
   const ok=await judge({a,q,l:a[0]},[h],model,4500)
   console.log('BENCH',model,a,ok===want?'OK':'KO',Date.now()-start)
  }catch(e){console.log('BENCH',model,e.message);if(e.message.startsWith('HTTP'))break}
 }
}))
