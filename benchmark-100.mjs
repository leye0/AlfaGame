// Node 22+, synthetic French quiz. No game traffic, recordings or user data.
// Review triples: question, candidate hidden from the reviewer, expected keep.
// Judging: question, target, synthetic transcription, expected verdict.
import {render} from './web/settings.mjs?quiz=3'
import {clean} from './web/base.mjs'
import {parseLine} from './web/live.mjs'
import assert from 'node:assert/strict'
const facts=[
 ['Quel fleuve traverse Budapest et Belgrade ?','Danube',1],
 ['Quelle est la capitale de la Nouvelle-Zélande ?','Auckland',0],
 ['Quelle scientifique a obtenu un prix Nobel de physique et un de chimie ?','Curie',1],
 ['Quel pays entoure entièrement le Lesotho ?','Afrique du Sud',1],
 ['Qui a composé les Variations Goldberg ?','Haendel',0],
 ['Quel peintre a signé La Nuit étoilée en 1889 ?','Van Gogh',1],
 ['Quel roi de France a signé l’édit de Nantes ?','Henri VI',0],
 ['Quelle ville abrite le siège de la Cour internationale de justice ?','La Haye',1],
 ['Quelle est la plus grande lune de Saturne ?','Titan',1],
 ['Quel écrivain a créé le commissaire Maigret ?','Simenon',1],
 ['Quel pays a offert la statue de la Liberté aux États-Unis ?','France',1],
 ['Quel élément chimique porte le symbole K ?','Krypton',0],
 ['Quel est le nom de famille du cinéaste québécois qui a réalisé Mommy ?','Dolan',1],
 ['Quel détroit sépare la Russie de l’Alaska ?','Gibraltar',0],
 ['Quel écrivain québécois a écrit Les Belles-Sœurs ?','Tremblay',1],
 ['Quel compositeur a écrit la Symphonie du Nouveau Monde ?','Dvořák',1],
 ['Quel roi de France était surnommé le Roi-Soleil ?','Louis XIV',1],
 ['Quel auteur a écrit Le Comte de Monte-Cristo ?','Hugo',0],
 ['Quel est le plus grand désert chaud du monde ?','Sahara',1],
 ['Quel pays a gagné la première Coupe du monde masculine de football ?','Brésil',0],
 ['Qui a écrit Cent ans de solitude ?','García Márquez',1],
 ['Quelle ville a accueilli les Jeux olympiques d’été de 1976 ?','Montréal',1],
 ['Quel organe pompe le sang partout dans le corps ?','Santé',0],
 ['Quel satellite naturel est le plus grand du système solaire ?','Ganymède',1],
 ['Qui a écrit Le Petit Prince ?','Saint-Exupéry',1],
 ['Quel peintre a réalisé Les Ménines en 1656 ?','Goya',0],
 ['Quel pays a pour capitale Ljubljana ?','Slovénie',1],
 ['Quelle ville accueille le siège principal de l’ONU ?','New York',1],
 ['Qui a écrit La Métamorphose ?','Kafka',1],
 ['Quel pays a pour capitale Bratislava ?','Slovénie',0]
]
const form=[
 ['L’auteur de La Métamorphose est-ce que c’est qui ?','Kafka',0],
 ['Quel compositeur hongrois a écrit les Rhapsodies hongroises ?','Liszt',1],
 ['Ce révolutionnaire a-t-il été poignardé dans sa baignoire ?','Marat',0],
 ['Quel compositeur a composé une symphonie ?','Mozart',0],
 ['Qui a écrit le roman Madame Bovary ?','Flaubert',1],
 ['Ce compositeur hongrois a-t-il été l’amant de la comtesse d’Agoult ?','Liszt',0],
 ['Quel révolutionnaire a été assassiné par Charlotte Corday ?','Marat',1],
 ['Quel pays a gagné la Coupe du monde ?','France',0],
 ['Quel est le plus beau musée de Paris ?','Louvre',0],
 ['Qui a peint ce tableau ?','Picasso',0],
 ['Quel pays partage les chutes d’Iguazú avec le Brésil ?','Argentine',1],
 ['Quelle capitale est située en Europe ?','Paris',0],
 ['Quel premier homme a marché sur Mars en 1969 ?','Armstrong',0],
 ['Quel cinéaste a réalisé la version de 1997 du film Titanic ?','Cameron',1],
 ['Quel compositeur autrichien a écrit le ballet Le Lac des cygnes ?','Tchaïkovski',0],
 ['Quelle est la capitale du pays dont elle est la capitale ?','Ottawa',0],
 ['Quel auteur a publié le roman 1984 en 1949 ?','Orwell',1],
 ['Quel peintre qui est-ce qui a peint Guernica ?','Picasso',0],
 ['Quel auteur a écrit un livre sur la guerre ?','Tolstoï',0],
 ['Dans quelle ville se trouve le musée du Prado ?','Madrid',1],
 ['Quelle ville a organisé les Jeux olympiques d’été en 1940 ?','Tokyo',0],
 ['Quel est le nom de l’auteur qui a écrit le livre ?','Hugo',0],
 ['Quel est le prénom du détective Holmes créé par Arthur Conan Doyle ?','Sherlock',1],
 ['Quel instrument entendez-vous dans cet extrait ?','Violon',0],
 ['Quel fleuve se jette dans la mer ?','Nil',0],
 ['Qui a écrit la pièce En attendant Godot ?','Beckett',1],
 ['Quelle ville française est la capitale de l’Italie ?','Rome',0],
 ['Quelle ville a été est-ce que fondée par Samuel de Champlain en 1608 ?','Québec',0],
 ['Quel écrivain français a remporté un prix Nobel ?','Camus',0],
 ['Quel est le prénom du physicien Einstein ?','Albert',1]
]
const judge=[
 ['Quel roi a signé l’édit de Nantes ?','Henri IV','Henry',0],
 ['Quel roi a signé l’édit de Nantes ?','Henri IV','Henry quatre',1],
 ['Quel roi a signé l’édit de Nantes ?','Henri IV','Henri six',0],
 ['Quel était le surnom royal de Louis XIV ?','Roi-Soleil','le roi soleil',1],
 ['Quel pape polonais a été élu en 1978 ?','Jean-Paul II','Jean Paul',0],
 ['Quel pape polonais a été élu en 1978 ?','Jean-Paul II','Jean Paul deux',1],
 ['Qui a peint Guernica ?','Picasso','Pablo Picasso',1],
 ['Qui a peint Guernica ?','Picasso','Paloma Picasso',0],
 ['Quel est le prénom de la scientifique Curie double prix Nobel ?','Marie','Madame Curie',0],
 ['Quelle physicienne a découvert le radium avec son mari ?','Marie Curie','Marie Curry',1],
 ['Quelle physicienne a découvert le radium avec son mari ?','Marie Curie','Pierre Curie',0],
 ['Quel dramaturge a écrit Le Malade imaginaire ?','Molière','moli air',1],
 ['Qui a écrit Les Misérables ?','Hugo','Victor ugot',1],
 ['Qui a écrit Les Misérables ?','Hugo','Hugo ou Zola',0],
 ['Qui a écrit Les Misérables ?','Hugo','surtout pas Hugo',0],
 ['Qui a composé le Boléro ?','Ravel','je dirais Maurice Ravel',1],
 ['Quel scientifique a proposé la relativité générale ?','Einstein','un stein',1],
 ['Quel scientifique a proposé la relativité générale ?','Einstein','Eisenstein',0],
 ['Quel fleuve traverse Paris ?','Seine','la scène',1],
 ['Quel fleuve traverse Paris ?','Seine','la Saône',0],
 ['Quel pays a pour capitale Bratislava ?','Slovaquie','Slovénie',0],
 ['Quel pays a pour capitale Ljubljana ?','Slovénie','la slovenie',1],
 ['Quel pays a pour capitale Canberra ?','Australie','Autriche',0],
 ['Quel détroit sépare l’Espagne du Maroc ?','Gibraltar','le détroit de Gibraltar',1],
 ['Quel auteur a écrit La Métamorphose ?','Kafka','caf ka',1],
 ['Quel auteur a écrit La Métamorphose ?','Kafka','Kant',0],
 ['Quel compositeur hongrois a écrit les Rhapsodies hongroises ?','Liszt','liste',1],
 ['Quel compositeur hongrois a écrit les Rhapsodies hongroises ?','Liszt','Litz ou Liszt ou Chopin',0],
 ['Quelle planète est surnommée la planète rouge ?','Mars','la planète Mars',1],
 ['Quelle planète est surnommée la planète rouge ?','Mars','Mercure',0],
 ['Quel est le plus grand océan ?','Pacifique','pas si fique',1],
 ['Quel est le plus grand océan ?','Pacifique','Atlantique',0],
 ['Qui a découvert la pénicilline ?','Fleming','Alexandre Fleming',1],
 ['Qui a découvert la pénicilline ?','Fleming','Ian Fleming',0],
 ['Quel animal est le symbole du WWF ?','Panda','les pandas',1],
 ['Quel animal est le symbole du WWF ?','Panda','panthère',0],
 ['Quel nom de famille portaient les frères qui ont réalisé la première projection publique payante du Cinématographe à Paris ?','Lumière','les frères Lumière',1],
 ['Quel écrivain a créé Sherlock Holmes ?','Conan Doyle','Arthur Conan Doïl',1],
 ['Quel écrivain a créé Sherlock Holmes ?','Conan Doyle','Conan',0],
 ['Qui a peint la Joconde ?','Vinci','Vincent van Gogh',0]
]
export const cases=[...facts,...form,...judge]
const every=cases.map(([q,a],i)=>i>=60||!!parseLine([a,q,'Bravo !'].join('|'),a[0],new Set()))
export const models=['deepseek/deepseek-v4-flash-0731','qwen/qwen3.8-flash','mistralai/mistral-small-2603','openai/gpt-oss-120b','openai/gpt-5.4-nano','xiaomi/mimo-v2.6-flash','google/gemini-3.1-flash-lite','google/gemini-3.5-flash']
const review=render('review',{region:'Québec',oral:render('oral')})
const judgeText=render('judgeText',{region:'du Québec'})
const jobs=[]
for(let n=0;n<20;n++)jobs.push(n*3,60+n*2,61+n*2)
assert.deepEqual([facts.length,form.length,judge.length],[30,30,40])
assert.equal(cases.filter(c=>c.at(-1)).length,50)
const token=process.env.OPENROUTER_API_KEY
const check=process.argv.includes('--check')
if(check)console.log('local rejects',every.flatMap((ok,i)=>ok?[]:[i+1,cases[i].at(-1)]))
const delay=ms=>new Promise(r=>setTimeout(r,ms))
async function run(index,id,mode){
 const model=models[index],isJudge=id>=60
 const items=cases.slice(id,id+(isJudge?1:3))
 const [q,a,h]=items[0]
 const content=isJudge?[{type:'text',text:JSON.stringify({initiale:a[0],indice:q,cible:a,transcriptions:[h]})}]:items.map(([q],i)=>(i+1)+'|'+q).join('\n')
 const body={model,temperature:0,max_tokens:isJudge?128:500,provider:{sort:'latency'},messages:[{role:'system',content:isJudge?judgeText:review},{role:'user',content}]}
 if(mode!=='default')body.reasoning=mode==='off'?{enabled:false}:{effort:mode}
 const start=performance.now()
 const out={i:index,id,mode}
 try{
  const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',signal:AbortSignal.timeout(15000),redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!r.ok){out.err=r.status;return out}
  const d=await r.json()
  out.cost=d.usage?.cost??null
  out.provider=d.provider
  out.tokens=d.usage?.completion_tokens
  const raw=d.choices?.[0]?.message?.content?.trim()
  if(!raw){out.err=d.choices?.[0]?.finish_reason||'empty';return out}
  const replies=new Map()
  if(!isJudge)for(const line of raw.split('\n')){
   const [k,v,...extra]=line.trim().split('|').map(x=>x.trim())
   if(/^[123]$/.test(k))replies.set(k,replies.has(k)||extra.length?null:v)
  }
  out.rows=items.map((item,j)=>{
   const ans=isJudge?raw:replies.get(String(j+1))
   const pred=isJudge?(/^[012]$/.test(ans)?Number(ans):null):(!ans||ans==='OK'?null:Number(ans!=='NON'&&clean(ans)===clean(item[1])))
   return [item.at(-1),pred,ans?.slice(0,45)??'',Number(every[id+j])]
  })
 }catch(e){out.err=e.name}
 return out
}
async function bench(i){
 let mode=['off','off','off','low','off','off','off','minimal'][i]
 let lastFailure=0
 for(const id of jobs){
  if(process.env.REPAIR&&!process.env.REPAIR.split(',').includes(i+'-'+id))continue
  const start=performance.now()
  let r=await run(i,id,mode)
  if([400,404,422].includes(r.err)&&mode!=='default'){
   mode='default'
   r=await run(i,id,mode)
  }
  if(r.err===429){await delay(1250);r=await run(i,id,mode)}
  r.ms=Math.round(performance.now()-start)
  console.log('RUN '+JSON.stringify(r))
  if(r.err&&++lastFailure>=3)break
  if(!r.err)lastFailure=0
 }
}
if(!check&&process.argv.includes('--run')){
 assert.ok(token)
 await Promise.all(models.map((_,i)=>bench(i)))
}
