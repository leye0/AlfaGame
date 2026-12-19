import {profileStore} from './profile.mjs?duel=2'
import {looks} from './looks.mjs'

const colors=['bleu','rouge']
export async function portrait(token,player,mood,signal){
 const edit=mood!=='neutral'
 const shade=colors[player.side]
 const instruction=edit?
  'Modifie exclusivement mon expression sur ce portrait. Garde exactement le même personnage, le même cadrage, la même pose, les vêtements, la lumière, le fond et le badge avec son texte intact. Change seulement mes sourcils, mes yeux et ma bouche. Je suis '+(mood==='happy'?'très content de ma réussite, grand sourire rayonnant et yeux pétillants.':'fâché d’avoir raté ma réponse, sourcils froncés et moue de dépit comique.'):
  'Image 1 : mon autoportrait, unique référence de mon identité. Image 2 : échantillons de décor en haut et de costume en bas. Dessine-moi en candidat chic de jeu télévisé en reprenant ce fond lumineux '+shade+' plein cadre et cette tenue de soirée avec veston et nœud papillon. Un seul portrait carré de face, du sommet des cheveux à mi-poitrine. Style illustration légèrement cartoon, volumes doux, traits très ressemblants, garde mon âge, mes cheveux et mes accessoires. Expression neutre, bouche fermée. Sur le revers du veston, épingle un grand badge rectangulaire '+shade+' lisible avec exactement '+JSON.stringify(player.name.toUpperCase())+' en lettres blanches. Aucun autre texte. Ni collage ni cadre.'
 const images=edit?[player.faces.neutral]:[player.photo,looks[player.side]]
 const input_references=images.map(url=>({type:'image_url',image_url:{url}}))
 const res=await fetch('https://openrouter.ai/api/v1/images',{
  method:'POST',signal:AbortSignal.any([signal,AbortSignal.timeout(150000)]),
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({model:'black-forest-labs/flux-3-image-klein',resolution:'768',prompt:instruction,aspect_ratio:'1:1',input_references,response_format:'b64_json'})
 })
 if(!res.ok)throw Error('Service indisponible ('+res.status+')')
 const image=(await res.json()).data?.[0]
 if(!image?.b64_json)throw Error('Portrait manquant')
 const mime=image.media_type||(image.b64_json.startsWith('/9j/')?'image/jpeg':'image/png')
 const url='data:'+mime+';base64,'+image.b64_json
 if(!/^data:image\/(png|jpeg|webp);base64,/.test(url))throw Error('Portrait manquant')
 return url
}

// Barrier between identities and expressions. Keep partial successes for retries.
export async function generate(players,render,progress,save){
 for(const moods of [['neutral'],['happy','angry']]){
  const jobs=players.flatMap(p=>moods.filter(m=>!p.faces[m]).map(m=>[p,m]))
  if(!jobs.length)continue
  let done=0
  const update=()=>progress(moods[0],done,jobs.length)
  update()
  const results=await Promise.allSettled(jobs.map(async ([p,m])=>{
   p.faces[m]=await render(p,m)
   done++;update()
   save(p)
  }))
  const failure=results.find(r=>r.status==='rejected')
  if(failure)throw failure.reason
 }
}

async function square(src,size){
 const img=new Image()
 img.src=src
 await img.decode()
 const w=img.naturalWidth,h=img.naturalHeight,s=Math.min(w,h)
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 canvas.getContext('2d').drawImage(img,(w-s)/2,(h-s)/2,s,s,0,0,size,size)
 return canvas.toDataURL('image/jpeg',.92)
}
export function setup(ui,getToken,redraw){
 let prefs={}
 try{prefs=JSON.parse(localStorage.alfaPlayers)||{}}catch{}
 const roster=new Map()
 function remember(names){
  for(const name of names){
   const value=name?.trim().normalize('NFC')
   if(value)roster.set(value.toLowerCase(),value)
  }
  const sorted=[...roster.values()].sort((a,b)=>a.localeCompare(b,'fr'))
  for(const select of [ui.saved0,ui.saved1]){
   select.replaceChildren(new Option('Mes joueurs',''),...sorted.map(n=>new Option(n,n)))
   select.hidden=!sorted.length
  }
  try{localStorage.alfaRoster=JSON.stringify(sorted)}catch{}
 }
 let count=prefs.count===2?2:1,controller
 const slots=[0,1].map(side=>{
  const field=side?ui.nickname2:ui.nickname
  field.value=prefs.names?.[side]||''
  const player={side,field,faces:{},photo:null,key:'',revision:0}
  const select=ui['saved'+side]
  select.onchange=()=>{
   if(!select.value)return
   field.value=select.value
   select.value=''
   player.photo=null
   ui.photoStatus.textContent=''
   return load(player)
  }
  field.oninput=()=>load(player)
  ui['file'+side].onchange=async e=>{
   const file=e.target.files[0]
   if(!file)return
   e.target.value=''
   const src=URL.createObjectURL(file),id=++player.revision
   player.loading=true;refresh()
   try{
    const photo=await square(src,768)
    if(id===player.revision){player.photo=photo;player.faces={};ui.photoStatus.textContent=''}
   }catch{ui.photoStatus.textContent='Photo illisible. Essaie une autre image.'}
   finally{URL.revokeObjectURL(src);if(id===player.revision)player.loading=false;refresh()}
  }
  ui['remove'+side].onclick=async()=>{
   const key=player.key
   player.revision++;player.loading=false
   if(player.photo){player.photo=null;return load(player)}
   try{
    await profileStore('readwrite',s=>s.delete(key))
    if(player.key===key)player.faces={}
    refresh()
   }catch{ui.photoStatus.textContent='Suppression impossible sur cet appareil.'}
  }
  return player
 })
 const active=()=>slots.slice(0,count)
 const needs=p=>!!(p.photo||p.faces.neutral)&&!(p.faces.happy&&p.faces.angry)
 function refresh(){
  const work=active().some(needs)
  ui.duel.setAttribute('aria-pressed',count===2)
  ui.solo.setAttribute('aria-pressed',count===1)
  ui.red.hidden=count===1
  ui.record.hidden=count===2
  for(const element of [ui.duel,ui.solo,ui.nickname,ui.nickname2,ui.file0,ui.file1,ui.saved0,ui.saved1,ui.remove0,ui.remove1])element.disabled=!!controller
  ui.play.hidden=work&&!controller
  ui.play.disabled=active().some(p=>p.loading)
  ui.make.disabled=ui.play.disabled||!!controller
  ui.make.hidden=!work||!!controller
  ui.make.textContent=count===2?'Créer les portraits':'Créer mon portrait'
  ui.disclosure.hidden=!work||!!controller
  ui.play.textContent=count===2?'Lancer le duel   ▶':'Jouer en solo   ▶'
  const lang=document.documentElement.lang
  ui.quebec.setAttribute('aria-pressed',lang==='fr-CA')
  ui.france.setAttribute('aria-pressed',lang==='fr-FR')
  for(const p of slots){
   const pic=ui['preview'+p.side]
   const src=p.faces.neutral||p.photo
   if(src)pic.src=src
   else pic.removeAttribute('src')
   pic.hidden=!src
   ui['remove'+p.side].hidden=!src
   ui['remove'+p.side].textContent=p.photo?'Annuler la photo':'Effacer le portrait'
  }
  try{localStorage.alfaPlayers=JSON.stringify({count,lang,names:slots.map(p=>p.field.value.trim())})}catch{}
 }
 async function load(p){
  const id=++p.revision
  p.name=p.field.value.trim().normalize('NFC').replace(/\s+/g,' ')
  p.key='portrait:'+p.side+':'+p.name.toLowerCase()
  p.faces={};p.loading=true;refresh()
  try{
   if(!p.photo&&p.name){
    let faces=await profileStore('readonly',s=>s.get(p.key))
    if(!faces&&p.revision===id){
     const other='portrait:'+(1-p.side)+':'+p.name.toLowerCase()
     faces=await profileStore('readonly',s=>s.get(other))
     if(faces&&p.revision===id)p.key=other
    }
    if(p.revision===id)p.faces=faces||{}
   }
  }catch{ui.photoStatus.textContent='Portraits locaux indisponibles.'}
  finally{if(id===p.revision)p.loading=false;refresh()}
 }
 function validate(){
  for(const p of active()){
   if((count===2||needs(p)||p.name)&&!(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ’'-]{0,23}$/u.test(p.name))){
    ui.photoStatus.textContent='Indique le prénom du côté '+colors[p.side]+'.'
    p.field.focus();return false
   }
  }
  return true
 }
 ui.playNow.onclick=()=>{
  ui.progress.close()
  ui.play.click()
 }
 ui.make.onclick=async()=>{
  if(controller||!validate())return
  remember(active().map(p=>p.name))
  controller=new AbortController()
  const {signal}=controller
  const batch=active().filter(needs)
  let storageError=false
  navigator.storage?.persist?.().catch(()=>{})
  ui.progress.showModal()
  ui.progress.oncancel=e=>{e.preventDefault();controller?.abort()}
  ui.cancelBatch.onclick=()=>controller?.abort()
  try{
   await generate(batch,async(p,m)=>{
    const url=await portrait(getToken(),p,m,signal)
    signal.throwIfAborted()
    return url
   },(m,n,total)=>{
    ui.wave.textContent=(m==='neutral'?'1 / 2 · Portraits':'2 / 2 · Expressions')+' · '+n+' sur '+total
    ui.photoStatus.textContent=ui.wave.textContent
    ui.gauge.max=total;ui.gauge.value=n
    redraw()
    refresh()
   },async p=>{
    // Serialize saves for a player so a late write cannot erase an expression.
    p.saving=(p.saving||Promise.resolve()).then(async()=>{
     try{
      const faces={}
      for(const [key,url] of Object.entries(p.faces))faces[key]=await square(url,448)
      await profileStore('readwrite',s=>s.put(faces,p.key))
     }catch{storageError=true}
    })
    await p.saving
   })
   await Promise.all(batch.map(p=>p.saving))
   ui.photoStatus.textContent=storageError?'Portraits prêts, mais sauvegarde impossible.':'Prêt pour le plateau !'
  }catch(e){ui.photoStatus.textContent=signal.aborted?'Création interrompue.':(e.message||'Création impossible')+'. Réessaie pour compléter les portraits.'}
  finally{
   await Promise.all(batch.map(p=>p.saving))
   for(const p of batch)if(p.faces.neutral)p.photo=null
   controller=null;ui.progress.close();refresh()
  }
 }
 ui.duel.onclick=()=>{count=2;refresh()}
 ui.solo.onclick=()=>{count=1;refresh()}
 ui.quebec.onclick=()=>{document.documentElement.lang='fr-CA';refresh()}
 ui.france.onclick=()=>{document.documentElement.lang='fr-FR';refresh()}
 return {
  async init(oldName){
   document.documentElement.lang=prefs.lang==='fr-FR'?'fr-FR':'fr-CA'
   if(!prefs.names&&oldName)ui.nickname.value=oldName
   let saved=[],keys=[]
   try{saved=JSON.parse(localStorage.alfaRoster||'[]')}catch{}
   try{keys=await profileStore('readonly',s=>s.getAllKeys(IDBKeyRange.bound('portrait:','portrait;')))}catch{}
   const legacy=keys.filter(k=>/^portrait:[01]:./.test(k)).map(k=>k[11].toUpperCase()+k.slice(12))
   remember([...legacy,...saved,...slots.map(p=>p.field.value)])
   await Promise.all(slots.map(load))
  },
  lineup(){
   if(!validate())return null
   remember(active().map(p=>p.name))
   return active().map(({name,faces,photo})=>({name,faces,preview:faces.neutral?null:photo,points:0}))
  }
 }
}
