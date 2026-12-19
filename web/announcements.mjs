import {cueKey} from './settings.mjs?culture=1'
import {profileStore} from './profile.mjs?duel=2'
import {voice} from './live.mjs?culture=1'
import {decode} from './audio.mjs?culture=1'

export const endings=[
 'Et voilà, le temps est écoulé !',
 'Ah, malheureusement, c’est terminé !',
 'Eh oui, c’est tout le temps qu’on avait !',
 'Trois minutes déjà ! La partie est finie !',
 'Et le chrono tombe à zéro ! On s’arrête là !'
]
export const handoffs=name=>[
 'À vous de jouer, '+name+' !',
 'C’est à vous, '+name+' !',
 name+', vous avez la main !',
 'À votre tour, '+name+' !'
]

const pending=new Map()
const previous=new Map()
function pick(lines,clips){
 const key=lines[0]
 const pool=lines.filter(line=>line!==previous.get(key))
 const ready=pool.filter(line=>clips?.get(line))
 const options=ready.length?ready:pool
 const text=options[Math.floor(Math.random()*options.length)]
 previous.set(key,text)
 return text
}

export function announcements(token,players){
 const lang=document.documentElement.lang
 const variant=cueKey(lang)
 const current=()=>document.documentElement.lang===lang&&variant===cueKey(lang)
 const clips=new Map()
 const ending=pick(endings)
 const turns=players.length===2?players.map(p=>handoffs(p.name)):[]
 // Interleave both contestants so each gets a first clip quickly.
 const queue=[...new Set([...turns.flatMap(list=>list.slice(0,1)),ending,
  ...[1,2,3].flatMap(i=>turns.map(list=>list[i])),...endings])]
 async function prepare(text,key){
  let data=await profileStore('readonly',s=>s.get(key)).catch(()=>null)
  if(!data){
   if(!current())return
   data=await voice(token,text,AbortSignal.timeout(16000),'cue')
   await profileStore('readwrite',s=>s.put(data,key)).catch(()=>{})
  }
  return decode(data)
 }
 async function worker(){
  while(queue.length&&current()){
   const text=queue.shift(),key='announcement:v1:'+lang+variant+':'+text
   if(!pending.has(key))pending.set(key,prepare(text,key).finally(()=>pending.delete(key)))
   try{clips.set(text,await pending.get(key))}catch{/* Browser speech takes over. */}
  }
 }
 worker()
 return {
  turn(index){
   const text=pick(turns[index],clips)
   return {text,file:clips.get(text)}
  },
  end(){return {text:ending,file:clips.get(ending)}}
 }
}
