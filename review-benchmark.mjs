// Run with Node 22+ and OPENROUTER_API_KEY. Only synthetic quiz text leaves the runner.
// [question, proposed solution (hidden), accept, category]
import {render} from './web/settings.mjs?quiz=3'
import {clean} from './web/base.mjs'
import {parseLine,needsMedia} from './web/live.mjs'
import assert from 'node:assert/strict'
const cases=[
 ['Qui a écrit La Métamorphose ?','Kafka',true,'littérature'],
 ['Quel organe pompe le sang partout dans le corps ?','Santé',false,'erreur'],
 ['Quelle ville est la capitale de l’Australie ?','Canberra',true,'géographie'],

 ['Ce compositeur hongrois a-t-il été l’amant de la comtesse d’Agoult ?','Liszt',false,'forme'],
 ['Quel fleuve traverse Vienne, Bratislava et Budapest ?','Danube',true,'géographie'],
 ['Qui a peint Guernica ?','Dalí',false,'erreur'],

 ['Quel compositeur français a composé le Boléro créé en 1928 ?','Ravel',true,'musique'],
 ['L’auteur de La Métamorphose est-ce que c’est qui ?','Kafka',false,'forme'],
 ['Quel roi de France a signé l’édit de Nantes en 1598 ?','Henri IV',true,'numéro'],

 ['Quel est le meilleur roman français ?','Germinal',false,'subjectif'],
 ['Quelle planète possède les lunes Phobos et Déimos ?','Mars',true,'astronomie'],
 ['Quelle ville est la capitale du Canada ?','Toronto',false,'erreur'],

 ['Quel auteur québécois a écrit Les Belles-Sœurs ?','Tremblay',true,'Québec'],
 ['Ce révolutionnaire a-t-il été poignardé dans sa baignoire ?','Marat',false,'forme'],
 ['Quel scientifique a découvert la pénicilline en 1928 ?','Fleming',true,'sciences'],

 ['Quel pays a remporté les Jeux olympiques ?','France',false,'ambigu'],
 ['Quel peintre a réalisé La Nuit étoilée en 1889 ?','Van Gogh',true,'arts'],
 ['Quel pays a pour capitale Barcelone ?','Espagne',false,'prémisse'],

 ['Quel révolutionnaire français fut assassiné par Charlotte Corday ?','Marat',true,'histoire'],
 ['Quel compositeur a écrit une symphonie ?','Mozart',false,'ambigu'],
 ['Dans quelle ville se situe le siège des Nations unies ?','New York',true,'géographie'],

 ['Qui a écrit Les Misérables ?','Zola',false,'erreur'],
 ['Quelle ville a accueilli les Jeux olympiques d’été de 1976 ?','Montréal',true,'Québec'],
 ['Quel roi de France a signé l’édit de Nantes en 1598 ?','Henri VI',false,'numéro'],

 ['Quel compositeur hongrois a composé les Rhapsodies hongroises ?','Liszt',true,'musique'],
 ['Qui fut le premier humain à marcher sur Mars ?','Armstrong',false,'prémisse'],
 ['Quel cinéaste québécois a réalisé le film Mommy ?','Dolan',true,'Québec'],

 ['Quel monument parisien a été construit par les Romains en 1889 ?','Tour Eiffel',false,'prémisse'],
 ['Dans quel pays se trouve le site de Machu Picchu ?','Pérou',true,'géographie'],
 ['Quel écrivain français a reçu le prix Nobel de littérature ?','Camus',false,'ambigu']
]
assert.equal(cases.length,30)
assert.equal(cases.filter(x=>x[2]).length,15)
const models=['xiaomi/mimo-v2.6-flash','google/gemini-3.5-flash','google/gemini-3.1-flash-lite']
const system=render('review',{region:'Québec',oral:render('oral')})
const local=cases.map(([q,a])=>!!parseLine([a,q,'Bravo !'].join('|'),a[0],new Set()))
console.log('LOCAL',JSON.stringify(local))
if(process.argv.includes('--check'))process.exit(0)
const token=process.env.OPENROUTER_API_KEY
if(!token)throw Error('OPENROUTER_API_KEY manquante')
async function run(model,offset){
 const items=cases.slice(offset,offset+3)
 const input=items.map(([q],i)=>(i+1)+'|'+q).join('\n')
 const start=performance.now()
 const report={model,offset}
 try{
  const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{
   method:'POST',signal:AbortSignal.timeout(18000),redirect:'error',
   headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify({model,temperature:0,max_tokens:500,reasoning:model==='google/gemini-3.5-flash'?{effort:'minimal'}:{enabled:false},provider:{sort:'latency'},messages:[{role:'system',content:system},{role:'user',content:input}]})
  })
  if(!r.ok){report.error='HTTP '+r.status;return}
  const d=await r.json()
  report.cost=d.usage?.cost??null
  report.provider=d.provider
  report.actual=d.model
  const raw=d.choices?.[0]?.message?.content
  if(!raw){report.error='empty';return}
  const replies=new Map()
  for(const line of raw.split('\n')){
   const [id,answer,...extra]=line.trim().split('|').map(s=>s.trim())
   if(!/^[123]$/.test(id))continue
   replies.set(id,replies.has(id)||extra.length?null:answer)
  }
  report.rows=items.map(([q,a,want],i)=>{
   const answer=replies.get(String(i+1))
   const keep=!!answer&&!/^(NON|OK)$/i.test(answer)&&!needsMedia(q)&&clean(answer)===clean(a)
   return {id:offset+i+1,answer:answer?.slice(0,80)??null,want,keep,local:local[offset+i]}
  })
 }catch(e){report.error=e.name}
 finally{
  report.ms=Math.round(performance.now()-start)
  console.log('EVAL '+JSON.stringify(report))
 }
}
// Interleave one request per model. Observe slow replies separately from the 4.5 s game deadline.
for(let i=0;i<cases.length;i+=3)await Promise.all(models.filter(m=>!process.argv.includes('--flash-only')||m==='google/gemini-3.5-flash').map(m=>run(m,i)))
