import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {base,letters,match} from './web/base.mjs'
const edition=JSON.parse(readFileSync('edition.json'))
test('deux questions par initiale dans chaque série',()=>{
 for(const set of [base,edition]){
  for(const l of letters)assert.equal(set.filter(x=>x.l===l).length,2)
  for(const x of set){
   assert.equal(x.a.normalize('NFD')[0],x.l)
   assert.ok(x.q&&x.j)
   assert.ok(match(x,['euh je dirais '+x.a]))
  }
 }
})
test('dictée et faux positifs',()=>{
 const row={a:'Avocat',variants:['à vos cas']}
 assert.ok(match(row,['à vos cas']))
 assert.ok(match(row,['le chat','un avocat']))
 assert.ok(!match(row,['avocat ou arbre']))
})
import {parseLine} from './web/live.mjs'
test('filtrage des questions en direct',()=>{
 const line='Éclair|Quel phénomène illumine le ciel pendant un orage ?|Ça flash !|'
 assert.equal(parseLine(line,'EF',new Set()).l,'E')
 assert.equal(parseLine('Arbre|Forêt et nature|Quel arbre !','A',new Set()),undefined)
 assert.equal(parseLine('Arbre|On le trouve souvent dans une forêt.|Bravo !','A',new Set()),undefined)
 assert.equal(parseLine('Bastille|Quel jour célèbre la prise de la prison en 1789 ?|Bravo !','B',new Set()),undefined)
 assert.equal(parseLine(line,'AB',new Set()),undefined)
 assert.equal(parseLine(line,'EF',new Set(['eclair'])),undefined)
 assert.equal(parseLine('Éclair|Un éclair dans le ciel.|Bravo !|','E',new Set()),undefined)
})

import {studio,review} from './web/live.mjs'
function approveBatch(opts){
 const rows=JSON.parse(opts.body).messages[1].content.split('\n')
 const known={'Où peut-on noter tous ses rendez-vous ?':'Agenda','Quel instrument indique le nord en toutes circonstances ?':'Boussole','Quel objet perd sa mine sur le papier ?':'Crayon','Quelle pièce peut faire tomber toutes les autres ?':'Domino'}
 const content=rows.map(row=>{
  const [id,clue]=row.split('|')
  const q=clue.split(' La réponse commence')[0]
  return id+'|'+(known[q]||q.match(/en ([A-Z]) /)?.[1]+'nom')
 }).join('\n')
 return Response.json({choices:[{message:{content}}]})
}
test('Révision avec initiale et sans cible : cœur élimine santé, aucun remplacement du réviseur',async t=>{
 const q='Quel organe pompe le sang partout dans le corps ?'
 const items=[{l:'S',a:'Santé',q,j:'Formidable !'},base[0],base[1],base[2],base[3]]
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  const input=JSON.parse(opts.body).messages[1].content
  assert.equal(input,items.map(({q,l},i)=>(i+1)+'|'+q+' La réponse commence par la lettre '+l+'.').join('\n'))
  assert.doesNotMatch(input,/Santé|Formidable|Athènes/)
  return Response.json({choices:[{message:{content:'1|Cœur\n2|Athenes\n3|OK\n4|Cervantès|Autre question ?|Bravo !\n5|Danube\n5|NON'}}]})
 })
 const output=[]
 await review('test',items,new Set(),new AbortController().signal,x=>output.push(x.a))
 assert.deepEqual(output,['Athènes'])
})
test('La réserve contient 52 questions directes jouables sans image',()=>{
 assert.equal(base.length,52)
 for(const x of base)assert.ok(parseLine([x.a,x.q,x.j].join('|'),x.l,new Set()),x.q)
})
test('dix lettres en avance, passage de Z à A et exclusion des doublons',async t=>{
 const groups=[]
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  if(url.endsWith('speech'))return new Response(new Uint8Array(1024))
  if(!JSON.parse(opts.body).stream)return approveBatch(opts)
  assert.equal(JSON.parse(opts.body).model,'xiaomi/mimo-v2.6-pro')
  const group=JSON.parse(opts.body).messages[0].content.match(/ordre : ([A-Z]+)/)[1]
  groups.push(group)
  const content=[...group].map(l=>l+'nom|Quel est le mot à découvrir en '+l+' ?|Une blague !|').join('\n')
  return new Response('data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\ndata: [DONE]\n\n')
 })
 let count
 const feed=studio('test',[],async data=>data,n=>count=n)
 await feed.ready()
 assert.equal(count,10)
 for(let i=0;i<32;i++){
  const l=letters[i%26]
  const r=feed.take(i,{a:l+'secours',q:l+' secours',l},1,0)
  assert.equal(r.l,l)
  assert.equal(!!r.live,i<26)
  await new Promise(resolve=>setImmediate(resolve))
 }
 feed.close()
 assert.ok(groups.join('').includes('YZAB'))
})

import {drama} from './web/drama.mjs'
test('la direction artistique est placée entre le mot et la chute',()=>{
 const body=drama('Avocat ! Objection, votre honneur !','reply')
 assert.equal(body.input,'[playful] Avocat ! [chuckling] Objection, votre honneur !')
 assert.match(drama('Bienvenue, Léon ! Trois minutes pour briller.','intro').input,/Léon ! \[enthusiastic\] Trois/)
})

import {segment} from './web/microphone.mjs'
import {createVad} from './web/fvad.mjs'
test('WebRTC VAD : silence, bruit bref, réponse immédiate et pause entre syllabes',()=>{
 assert.ok(createVad())
 for(const rate of [16000,44100,48000]){
  const clips=[]
  let starts=0
  const input=segment(rate,data=>clips.push(data),()=>starts++)
  function feed(ms,voice=false){
   const samples=new Float32Array(Math.round(rate*ms/1000))
   if(voice)for(let i=0;i<samples.length;i++)samples[i]=.18*Math.sin(i*2*Math.PI*(180+60*i/rate)/rate)+.07*Math.sin(i*2*Math.PI*620/rate)
   for(let i=0;i<samples.length;i+=1024)input(samples.subarray(i,i+1024))
  }
  feed(2000);feed(60,true);feed(1200)
  assert.equal(starts,0)
  assert.equal(clips.length,0)
  feed(240,true);feed(480);feed(240,true);feed(500)
  assert.equal(clips.length,0)
  feed(300)
  assert.equal(starts,1)
  assert.equal(clips.length,1)
  const view=new DataView(clips[0].buffer)
  assert.equal(view.getUint32(24,true),16000)
  assert.equal(view.getUint32(40,true),clips[0].length-44)
  assert.ok(clips[0].length>48000)
  const immediate=segment(rate,()=>clips.push(true),()=>{})
  immediate(Float32Array.from({length:rate*.24},(_,i)=>.18*Math.sin(i*2*Math.PI*(180+60*i/rate)/rate)+.07*Math.sin(i*2*Math.PI*620/rate)))
  immediate(new Float32Array(rate*.85))
  assert.equal(clips.length,1)
  immediate(new Float32Array(rate*.3))
  assert.equal(clips.length,2)
 }
})
import {phonetic,similarity,oralVerdict} from './web/phonetics.mjs'
test('micro : une simple ressemblance ne donne jamais le point',()=>{
 assert.equal(similarity('abcd','abce'),.75)
 assert.equal(similarity('abcd','abcde'),.8)
 assert.equal(similarity('',''),0)
 assert.equal(oralVerdict({a:'Dent'},['vent']),'IA')
 assert.equal(oralVerdict({a:'Carotte'},['garote']),'IA')
 assert.equal(oralVerdict({a:'Ballon'},['allons']),'IA')
 assert.equal(oralVerdict({a:'Dent'},['don']),'IA')
 assert.equal(oralVerdict({a:'Arbre'},['oh du bruit arbre je crois']),'IA')
 assert.equal(oralVerdict({a:'Avocat'},['Euh, je dirais un avocat !']),'orthographe')
})
test('phonétique française sans dictionnaire de réponses',()=>{
 for(const [a,b] of [['dent','dans'],['mer','maire'],['vert','verre'],['marteau','marto'],['eau','haut'],['phare','fard'],['peint','pin'],['seau','saut'],['chant','champ'],['voix','voit']]){
  assert.equal(phonetic(a),phonetic(b),a)
 }
 assert.notEqual(phonetic('poisson'),phonetic('poison'))
 assert.equal(oralVerdict({a:'Dent'},['je dirais dans.']),'phonétique')
})
import {gunzipSync} from 'node:zlib'
import {installLexique,entries,sameInflection} from './web/lexique.mjs'
import {pronunciations} from './web/phonetics.mjs'
test('Lexique 3.83 : lecture de la projection et accords',async()=>{
 const data=gunzipSync(readFileSync('web/lexique383.gz')).toString()
 await installLexique(data)
 assert.deepEqual(entries('actrices'),[{phon:'aktRis',family:'NOM:acteur',agreement:'fp'}])
 assert.equal(phonetic('femme'),'fam')
 assert.equal(phonetic('monsieur'),'məsJø')
 assert.equal(phonetic('oignon'),'ɔɲO')
 assert.ok(pronunciations('fils').includes('fis')&&pronunciations('fils').includes('fil'))
 for(const [a,b] of [['acteur','les actrices'],['chanteur','chanteuses'],['boulanger','boulangere'],['chien','chiennes'],['œil','les yeux'],['œuf','œufs'],['cheval','chevaux'],['travail','travaux'],['vieux','vieilles'],['beau','belles'],['veuf','veuves'],['blanc','blanches'],['le petit chien','les petites chiennes'],['directrices','directeur'],['un animal','des animaux'],['messieurs','monsieur']]){
  for(const [x,y] of [[a,b],[b,a]]){
   assert.ok(sameInflection(x,y),x+' / '+y)
   assert.notEqual(oralVerdict({a:x},[y]),'IA')
  }
 }
 for(const [a,b] of [['pomme','pompe'],['cheval','chevelure'],['acteur','acte'],['chanteur','chanter'],['pomme','les pommes ou poires'],['parle','parlons']])assert.equal(sameInflection(a,b),false,a)
 assert.equal(oralVerdict({a:'Dent'},['dans']),'phonétique')
 assert.equal(oralVerdict({a:'Ballon'},['allons']),'IA')
 const groups=new Map(),forms=new Set()
 for(const line of data.split('\n')){
  const [form,phon,family,agreement]=line.split('\t')
  forms.add(form)
  assert.ok(entries(form).some(x=>x.phon===phon&&x.family===family&&x.agreement===agreement),form)
  if(!family)continue
  if(!groups.has(family))groups.set(family,new Set())
  groups.get(family).add(form)
 }
 let pairs=0,failed=[]
 for(const group of groups.values())for(const a of group)for(const b of group){
  if(a===b)continue
  pairs++
  if(!sameInflection(a,b))failed.push([a,b])
 }
 console.log('Lexique',forms.size,'formes,',pairs,'paires orientées, échecs',failed.length,failed.slice(0,4))
 assert.equal(forms.size,125653)
 assert.ok(pairs>60000)
 assert.equal(failed.length,0)
})
import {checkTranscript,rotation,prompts} from './web/reprompt.mjs'
test('dictée parasite, mots entiers et exceptions pour la cible',()=>{
 for(const text of ['Merci.','Ah, MERCI beaucoup !','Merci d’avoir regardé cette vidéo','sous-titre','Sous–titres par X','sous titrage','Sous-titré par','subtitles','subtitle','sub-titles','Amara.org']){
  assert.ok(checkTranscript({a:'Hibou'},text).retry,text)
 }
 for(const [a,text] of [['Merci','Merci !'],['Dieu merci','Dieu merci'],['Sous-titre','sous titres'],['Sous-titrage','sous-titrage'],['Hibou','mercredi'],['Hibou','remerciements'],['Hibou','je passe']]){
  assert.equal(checkTranscript({a},text).text,text)
 }
 assert.equal(checkTranscript({a:'Hibou'},'Hibou, merci !').text,'hibou')
 assert.equal(checkTranscript({a:'acteur'},'Les actrices, merci.').text,'les actrices')
 assert.ok(checkTranscript({a:'Hibou'},'pas hibou, merci').retry)
})
test('neuf répliques et neuf fichiers avant de recommencer',()=>{
 const next=rotation()
 const cycle=Array.from({length:9},next)
 assert.equal(new Set(cycle.map(x=>x.text)).size,9)
 assert.equal(new Set(cycle.map(x=>x.file)).size,9)
 for(const x of cycle)assert.ok(readFileSync('web/'+x.file).length>1000)
 assert.equal(next(),prompts[0])
})
test('avance micro de 150 ms conservée, sans auto-déclenchement par la fin de la question',()=>{
 const rate=16000,lead=new Float32Array(2400).fill(.21)
 const voice=Float32Array.from({length:4800},(_,i)=>.18*Math.sin(i*2*Math.PI*(180+60*i/rate)/rate)+.07*Math.sin(i*2*Math.PI*620/rate))
 let clip
 const feed=segment(rate,b=>clip=b,()=>{},lead)
 feed(voice);feed(new Float32Array(32000))
 const pcm=new DataView(clip.buffer)
 assert.equal(pcm.getInt16(44,true),Math.trunc(.21*32767))
 assert.equal(pcm.getInt16(44+2*2399,true),Math.trunc(.21*32767))
 assert.equal(pcm.getInt16(44+2*2400,true),0)
 const silent=segment(rate,()=>assert.fail('Envoi sans joueur'),()=>assert.fail('Détection sans joueur'),voice.slice(0,2400))
 silent(new Float32Array(32000))
})
test('C’est compte pour un mot et protège une réponse complète',()=>{
 for(const text of ["C'est un peu trop","« C’est un peu trop ! »","C’EST vraiment ça","C’est ce que je veux dire","C ' est le moment"]){
  assert.equal(checkTranscript({a:'Boussole'},text).retry,true,text)
 }
 for(const text of ["C'est bon","C’est l’heure","C'est peut-être","Là c'est un peu trop","C'est une boussole","C’est la boussole !"]){
  assert.equal(checkTranscript({a:'Boussole'},text).text,text)
 }
})
test('MiMo remplace les mots et indices récents sans exemples imposés',async t=>{
 const calls=[]
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  if(url.endsWith('/speech'))return new Response(new Uint8Array(1024))
  if(!JSON.parse(opts.body).stream)return approveBatch(opts)
  const prompt=JSON.parse(opts.body).messages[0].content
  calls.push(prompt)
  const content=calls.length===1?'Arbre|On le trouve en forêt.|Bravo !|\nBallon|Indice que nous avons déjà entendu ici ?|Super !|\nCrayon|Quel objet perd sa mine sur le papier ?|Bonne mine !|\nDomino|Quelle pièce peut faire tomber toutes les autres ?|En cascade !|':'Agenda|Où peut-on noter tous ses rendez-vous ?|Bien noté !|\nBoussole|Quel instrument indique le nord en toutes circonstances ?|Bien vu !|'
  return new Response('data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\ndata: [DONE]\n\n')
 })
 const feed=studio('test',['arbre'],async data=>data,()=>{},'',[{l:'B',q:'Indice que nous avons déjà entendu ici !'}])
 await feed.ready()
 assert.match(calls[1],/ordre : EFGHIJ\./)
 assert.ok(calls.some(prompt=>/ordre : AB\./.test(prompt)))
 assert.ok(calls.every(p=>!/(xylophone|maternelle|primaire|exemples|miaule|banane)/i.test(p)))
 assert.deepEqual([0,1,2,3].map(i=>feed.take(i,{a:'réserve',q:'indice'},0,0).a),['Agenda','Boussole','Crayon','Domino'])
 feed.close()
})

import {generate,portrait} from './web/players.mjs'
test('Klein produit deux portraits puis quatre retouches isolées, reprise partielle',async()=>{
 const players=['Ana','Luc'].map((name,side)=>({name,side,faces:{},photo:'selfie'+side}))
 const requests=[],pending=[]
 const original=globalThis.fetch
 try{
  globalThis.fetch=async(url,options)=>{
   assert.ok(url.endsWith('/v1/images'))
   const {prompt,input_references,model,resolution}=JSON.parse(options.body)
   assert.equal(model,'black-forest-labs/flux-3-image-klein')
   assert.equal(resolution,'768')
   const n=requests.push([{text:prompt},...input_references])
   return new Promise(resolve=>pending.push(()=>resolve({ok:n!==4,json:async()=>({data:[{media_type:'image/jpeg',b64_json:String(n)}]})})))
  }
  const run=()=>generate(players,(p,m)=>portrait('dummy',p,m,new AbortController().signal),()=>{},()=>{})
  const tick=()=>new Promise(resolve=>setTimeout(resolve,0))
  const first=assert.rejects(run())
  assert.equal(requests.length,2)
  for(const [i,p] of players.entries()){
   assert.equal(requests[i][1].image_url.url,p.photo)
   assert.ok(requests[i][0].text.includes(p.name.toUpperCase()))
   assert.ok(requests[i][2].image_url.url.startsWith('data:image/jpeg;base64,'))
  }
  assert.notEqual(requests[0][2].image_url.url,requests[1][2].image_url.url)
  pending[1]();await tick();assert.equal(requests.length,2)
  pending[0]();await tick();assert.equal(requests.length,6)
  for(let i=2;i<6;i++){
   assert.equal(requests[i].length,2)
   assert.equal(requests[i][1].image_url.url,players[i<4?0:1].faces.neutral)
   pending[i]()
  }
  await first
  const retry=run()
  assert.equal(requests.length,7)
  pending[6]();await retry
  assert.ok(players.every(p=>p.faces.happy&&p.faces.angry))
 }finally{globalThis.fetch=original}
})

test('Une voix trop faible pour être une réponse ne déclenche pas la dictée',()=>{
 for(const rate of [16000,44100,48000]){
  let starts=0,sent=0
  const feed=segment(rate,()=>sent++,()=>starts++)
  const sound=amplitude=>Float32Array.from({length:rate*.45},(_,i)=>amplitude*Math.sin(i*2*Math.PI*(180+90*i/rate)/rate))
  feed(sound(.006))
  feed(new Float32Array(rate*1.5))
  assert.deepEqual([starts,sent],[0,0])
  feed(sound(.06))
  feed(new Float32Array(rate*1.5))
  assert.deepEqual([starts,sent],[1,1])
 }
})

test('Départ anticipé : 80 ms avant la fin puis 80 ms après, sans déclenchement sur la voix seule',()=>{
 for(const rate of [16000,44100,48000]){
  const sound=Float32Array.from({length:rate*.16},(_,i)=>.2*Math.sin(i*2*Math.PI*(180+60*i/rate)/rate)+.08*Math.sin(i*2*Math.PI*620/rate))
  const lead=new Float32Array(rate*.15)
  lead.set(sound.slice(0,rate*.08),rate*.07)
  let sent=0
  for(const speech of [false,true]){
   const feed=segment(rate,()=>sent++,()=>{},lead)
   if(speech)feed(sound.slice(rate*.08))
   feed(new Float32Array(2*rate))
   assert.equal(sent,Number(speech))
  }
 }
})
test('Public : une rotation complète, aucune répétition entre les cycles',async()=>{
 const old=globalThis.Audio
 try{
  globalThis.Audio=class {setAttribute(){}}
  const {cycle}=await import('./web/audio.mjs')
  const next=cycle([1,2,3,4],()=>.99)
  const result=Array.from({length:16},next)
  for(let i=0;i<16;i+=4)assert.equal(new Set(result.slice(i,i+4)).size,4)
  assert.ok(result.every((x,i)=>x!==result[i-1]))
  for(let i=1;i<=6;i++)assert.ok(readFileSync('web/public-'+i+'.mp3').length>10000)
 }finally{globalThis.Audio=old}
})

import {needsMedia} from './web/live.mjs'
import {hostBank,milestone,lines} from './web/host.mjs'
test('Jeu à voix haute, même après révision',async t=>{
 for(const q of ['De quel bois est fait ce meuble ?', 'Quel pays montre cette carte ?', 'Quel est cet animal ?', 'Quel monument apparaît sur l’image ?', 'Quelle ville voyez-vous à l’écran ?', 'Identifie le portrait ci-dessous.', 'Quel artiste chante dans cet extrait ?'])assert.ok(needsMedia(q),q)
 for(const q of ['Quel peintre a réalisé la Joconde ?', 'Quelle est cette ville où se trouve la tour Eiffel ?', 'Il cache le soleil et stocke tes photos.'])assert.ok(!needsMedia(q),q)
 t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:'1|Anna\n2|Berlin\n3|Le Caire'}}]}))
 const output=[]
 await review('test',[{l:'A',a:'Anna',q:'Qui est sur cette photo ?'},{l:'B',a:'Berlin',q:'Quelle ville se trouve sur cette photo ?'},{l:'C',a:'Caire',q:'Quelle est la capitale de l’Égypte ?'}],new Set(),new AbortController().signal,x=>output.push(x.l))
 assert.deepEqual(output,['C'])
})
test('Félicitations adaptées au score et rotation après écoute',async()=>{
 const event=(points,combo=0,misses=0,record=0,other)=>milestone({players:other===undefined?[{points}]:[{points},{points:other}],active:0,score:points,combo,misses,record})
 assert.deepEqual([event(0),event(2,0,0,0,2),event(2,2),event(4,4),event(10,9),event(8,0,0,8),event(1,0,2),event(1)],['first','lead','three','five','streak','record','comeback',null])
 assert.equal(new Set(Object.values(lines).flat()).size,42)
 const bank=hostBank(pool=>{let i=0;return ()=>pool[i++%pool.length]})
 const prep=(name='Léon',lang='fr-CA')=>bank('first',name,lang,async text=>text)
 const first=prep()
 await Promise.resolve()
 assert.equal(first.buf,first.text)
 assert.equal(first,prep())
 assert.notEqual(first,prep('Julie'))
 assert.notEqual(first,prep('Léon','fr-FR'))
 first.played()
 assert.notEqual(first.text,prep().text)
})
test('Le public attend la voix, monte en douceur et respecte une interruption',async t=>{
 const prev=[globalThis.Audio,globalThis.window]
 try{
  const ramps=[]
  globalThis.Audio=class {setAttribute(){} pause(){}}
  globalThis.window={AudioContext:class {
   currentTime=0
   async resume(){}
   async decodeAudioData(){return {}}
   createBufferSource(){return {connect:g=>g,start(){}}}
   createGain(){return {connect(){},gain:{setValueAtTime:(...args)=>ramps.push(args),linearRampToValueAtTime:(...args)=>ramps.push(args)}}}
  }}
  t.mock.method(globalThis,'fetch',async()=>new Response(new Uint8Array(128)))
  const audio=await import('./web/audio.mjs?timing')
  audio.unlock()
  await audio.warmCrowd()
  t.mock.timers.enable({apis:['setTimeout']})
  audio.cheerAfterSpeech()
  audio.stop()
  t.mock.timers.tick(500)
  audio.cheerAfterSpeech()
  t.mock.timers.tick(449)
  assert.deepEqual(ramps,[])
  t.mock.timers.tick(1)
  assert.deepEqual(ramps,[[0,0],[.32,.6]])
 }finally{[globalThis.Audio,globalThis.window]=prev}
})


test('Une validation tardive survit au rechargement et ne sert qu’une fois',async t=>{
 const data=new Map()
 const old=Object.getOwnPropertyDescriptors(globalThis)
 for(const [key,value] of Object.entries({
  localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},
  document:{documentElement:{lang:'fr-CA'}}
 })){
  Object.defineProperty(globalThis,key,{configurable:true,value})
  t.after(()=>{if(old[key])Object.defineProperty(globalThis,key,old[key]);else delete globalThis[key]})
 }
 let online=true
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  if(url.endsWith('speech'))return new Response(new Uint8Array(1024))
  if(!online)throw Error('hors ligne')
  if(!JSON.parse(opts.body).stream)return approveBatch(opts)
  const content='Agenda|Où peut-on noter tous ses rendez-vous ?|Bien joué Léon !|\nBoussole|Quel instrument indique le nord en toutes circonstances ?|Bravo !|'
  return new Response('data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\n')
 })
 const start=()=>studio('test',[],async data=>data,()=>{},'Léon')
 const fixed={a:'Avocat',l:'A',q:'Indice fixe'}
 let feed=start()
 assert.equal(feed.take(0,fixed),fixed)
 await feed.ready()
 feed.close()
 online=false
 document.documentElement.lang='fr-FR'
 feed=start()
 await feed.ready()
 assert.equal(feed.take(0,fixed),fixed)
 feed.close()
 document.documentElement.lang='fr-CA'
 feed=start()
 await feed.ready()
 const a=feed.take(0,fixed)
 assert.equal(a.a,'Agenda')
 assert.equal(a.live,true)
 assert.ok(a.audio)
 assert.doesNotMatch(a.j,/Léon/)
 assert.equal(feed.take(1,fixed).a,'Boussole')
 feed.close()
 feed=start()
 await feed.ready()
 assert.equal(feed.take(0,fixed),fixed)
 feed.close()
})

import {templates,render,savePrompts,cueKey} from './web/settings.mjs?quiz=7'
import {questions,voice} from './web/live.mjs'
import {judge} from './web/referee.mjs'
test('Les requêtes utilisent les prompts enregistrés et leurs variables, puis les originaux',async t=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 const data=new Map()
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)
 }})
 t.after(()=>{
  savePrompts({})
  if(old)Object.defineProperty(globalThis,'localStorage',old)
  else delete globalThis.localStorage
 })
 const calls=[]
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  const body=JSON.parse(opts.body)
  calls.push(body.messages?.[0].content??body.prompt??body.input)
  if(body.stream)return new Response('data: [DONE]\n')
  if(body.prompt)return Response.json({data:[{b64_json:'AAAA',media_type:'image/png'}]})
  if(body.input)return new Response(new Uint8Array(1024))
  return Response.json({choices:[{message:{content:'1'}}]})
 })
 const signal=new AbortController().signal
 const row={l:'A',a:'Arbre',q:'Question',j:'Bien'}
 const changes={questions:'Test {{lettres}} {{oral}}',topicsCA:'Canada',oral:'Radio',review:'Vérifie',judgeAudio:'Écoute',judgeText:'Lis',cue:'[calm] {{texte}}',neutral:'Photo {{prenom}} {{couleur}}'}
 assert.throws(()=>savePrompts({cue:'Sans variable'}))
 savePrompts(changes)
 assert.notEqual(cueKey('fr-CA'),'')
 await questions('test','AB',new Set(),'facile',signal,()=>{})
 await review('test',[row],new Set(),signal,()=>{})
 await judge(row,['Arbre'],'test')
 await judge(row,['Arbre'],'test',{format:'wav',bytes:new Uint8Array(2)})
 await portrait('test',{name:'Ana',side:0,photo:'test'},'neutral',signal)
 await voice('test','Bravo !',signal,'cue')
 assert.deepEqual(calls.slice(0,5),['Test AB Radio\nCanada','Vérifie','Lis','Écoute','Photo "ANA" bleu'])
 assert.match(calls[5],/\[calm\] Bravo !$/)
 savePrompts({...changes,cue:templates.cue.body})
 assert.equal(cueKey('fr-CA'),'')
 assert.equal(render('oral'),'Radio')
 assert.equal(JSON.parse(data.get('alfaPrompts.v1')).cue,undefined)
 savePrompts({})
 assert.equal(data.size,0)
 assert.equal(render('oral'),templates.oral.body)
})

test('Les deux lots partent ensemble et la lecture attend le bon clip en cours',async t=>{
 const batches=[],audio=[]
 const tick=()=>new Promise(r=>setImmediate(r))
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  const body=JSON.parse(opts.body)
  if(body.stream)return new Promise(resolve=>batches.push({resolve,prompt:body.messages[0].content}))
  if(!url.endsWith('/speech'))return approveBatch(opts)
  if(body.input.includes('Lettre '))return new Promise(resolve=>audio.push({resolve,text:body.input}))
  return new Response(new Uint8Array(1024))
 })
 const feed=studio('test',[],async bytes=>new Uint8Array(bytes)[0],()=>{})
 t.after(()=>feed.close())
 assert.equal(batches.length,2)
 const send=(index,group)=>{
  const content=[...group].map(l=>l+'nom|Quel est le mot à découvrir en '+l+' ?|Bravo !').join('\n')
  batches[index].resolve(new Response('data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n'))
 }
 send(1,'EFGHIJ')
 await tick()
 send(0,'ABCD')
 await tick()
 const a=feed.take(0,base[0])
 assert.equal(a.a,'Anom')
 const job=feed.narrate(a)
 assert.equal(feed.narrate(a),job)
 const first=audio.filter(x=>x.text.includes('Lettre A !'))
 assert.equal(first.length,1)
 first[0].resolve(new Response(new Uint8Array(1024).fill(42)))
 assert.equal(await job,42)
 assert.equal(a.audio,42)
 assert.equal(await feed.narrate(a),42)
 for(const held of audio)held.resolve(new Response(new Uint8Array(1024)))
})
test('Un échec de synthèse pour une question de secours permet de réessayer',async t=>{
 let attempts=0
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  if(!url.endsWith('/speech'))return new Response('')
  assert.match(JSON.parse(opts.body).input,/Lettre A ! .*Parthénon/)
  return ++attempts===1?new Response('',{status:503}):new Response(new Uint8Array(1024))
 })
 const feed=studio('test',[],async()=>({clip:true}),()=>{})
 t.after(()=>feed.close())
 const x={...base[0]}
 assert.equal(await feed.narrate(x),null)
 assert.ok((await feed.narrate(x)).clip)
 assert.equal(attempts,2)
})
test('La voix indisponible suspend la partie au lieu de démarrer le délai de réponse',async()=>{
 const prev=[globalThis.Audio,globalThis.window]
 try{
  const events=[]
  globalThis.Audio=class{setAttribute(){} pause(){}}
  globalThis.window={dispatchEvent:e=>events.push(e.type)}
  const audio=await import('./web/audio.mjs?blocked')
  audio.speak('Une question ?',null,()=>events.push('écoute'),()=>events.push('lecture'),()=>{})
  assert.deepEqual(events,['audio-blocked'])
 }finally{[globalThis.Audio,globalThis.window]=prev}
})

import {numberedVerdict,checkIdentity} from './web/base.mjs'
import {openQuestion} from './web/live.mjs'
test('Un souverain doit être identifié par son nom et son numéro',()=>{
 for(const a of ['Henri IV','Henry IV','Henri 4','Henri quatre','Henry iv']){
  for(const s of ['Henry','Henri','Henri II','Henry 6','Henri VI','Henri trois','quatre','Louis IV','Henri IV ou V'])
   assert.equal(numberedVerdict(a,[s]),false,s)
  for(const s of ['Henri IV','Henry 4','Henri quatre','C’est Henri quatre !','le roi Henry IV'])
   assert.equal(numberedVerdict(a,[s]),true,s)
 }
 assert.equal(numberedVerdict('Louis XIV',['Louis quatorze']),true)
 assert.equal(numberedVerdict('Jean-Paul II',['Jean Paul deux']),true)
 assert.equal(numberedVerdict('Jean XXIII',['Jean vingt-trois']),true)
 assert.equal(numberedVerdict('François Ier',['François premier']),true)
 assert.equal(numberedVerdict('Henri',['Henri']),null)
})
test('3 à 15 mots, ponctuation exclue et questions ouvertes',()=>{
 for(const q of ['Qui gouverne ?','Qui a écrit ? ?',"L’auteur de La Métamorphose est-ce que c’est qui ?",
  "Ce compositeur hongrois a-t-il été l’amant de la comtesse d’Agoult ?",
  "Ce révolutionnaire a-t-il été poignardé dans sa baignoire ?","Est-ce que c’est qui ?",
  'Qui '+('mot '.repeat(15))+'?'])assert.equal(openQuestion(q),false,q)
 for(const q of ['Qui réalise Titanic ?', 'Qui réalise Titanic?', 'Qui a écrit La Métamorphose ?',
  'Quel compositeur hongrois a écrit les Rhapsodies hongroises ?','Quel révolutionnaire fut poignardé dans sa baignoire ?',
  "D’où vient l’origami ?",'Qui '+('mot '.repeat(14))+'?'])assert.ok(openQuestion(q),q)
})
test('Révision facultative : un seul appel MiMo et filtre local toujours actif',async t=>{
 const calls=[],out=[]
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  const body=JSON.parse(opts.body)
  calls.push(body.model)
  const content="Kafka|Qui a écrit La Métamorphose ?|Beau réveil !\nLiszt|Ce compositeur a-t-il écrit ces œuvres ?|Bravo !\n"
  return new Response('data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n')
 })
 await questions('test','KL',new Set(),'adulte',new AbortController().signal,x=>out.push(x.a),'',false)
 assert.deepEqual(calls,['xiaomi/mimo-v2.6-pro'])
 assert.deepEqual(out,['Kafka'])
})

test('Un autre prénom dans un nom composé impose une vérification',()=>{
 assert.equal(checkIdentity('Marie Curie',['Pierre Curie']),true)
 assert.equal(checkIdentity('Alexandre Dumas',['Dumas']),true)
 assert.equal(checkIdentity('Victor Hugo',['Victor Hugo']),false)
 assert.equal(checkIdentity('Kafka',['Kafca']),false)
})

import {judge as serverJudge} from './judge.mjs'
test('DeepSeek 0731 pour la révision et le texte, Gemini uniquement pour la réécoute',async t=>{
 const calls=[]
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  const body=JSON.parse(opts.body)
  calls.push(body)
  return Response.json({choices:[{message:{content:calls.length===1?'1|Kafka':calls.length===3?'Kafka.':'1'}}]})
 })
 const row={l:'K',q:'Qui a écrit La Métamorphose ?',a:'Kafka'}
 const accepted=[]
 await review('test',[row],new Set(),new AbortController().signal,x=>accepted.push(x))
 assert.deepEqual(accepted,[row])
 assert.equal(await judge(row,['caf ka'],'test'),true)
 assert.equal(await judge(row,['caf ka'],'test',{format:'wav',bytes:new Uint8Array(2)}),true)
 assert.equal(await serverJudge(row,['caf ka']),true)
 const ds='deepseek/deepseek-v4-flash-0731'
 assert.deepEqual(calls.map(x=>x.model),[ds,ds,'google/gemini-3.1-flash-lite',process.env.JUDGE_MODEL||ds])
 assert.ok(calls[2].messages[1].content.some(x=>x.type==='input_audio'))
 assert.deepEqual(calls.slice(0,3).map(x=>x.max_tokens),[500,128,32])
 for(const body of calls.filter(x=>x.model===ds)){
  assert.equal(body.reasoning.enabled,false)
  assert.equal(body.provider.sort,'latency')
  assert.ok(!JSON.stringify(body.messages).includes('input_audio'))
 }
})

test('La seconde proposition peut sauver une lettre pendant la révision',async t=>{
 let release
 const pending=new Promise(resolve=>{release=resolve})
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  if(url.endsWith('/speech'))return new Response(new Uint8Array(1024))
  const body=JSON.parse(opts.body)
  if(!body.stream){
   await pending
   return Response.json({choices:[{message:{content:'1|NON\n2|Aïda'}}]})
  }
  const content="Alpes|Quel massif borde la France ?|Bravo !\nAïda|Quel opéra de Verdi met en scène Radamès ?|Quel spectacle !\n"
  return new Response('data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n')
 })
 const feed=studio('test',[],async()=>true,()=>{})
 t.after(()=>feed.close())
 const pick=feed.waitFor(0).then(()=>feed.take(0,base[0]))
 await new Promise(r=>setImmediate(r))
 release()
 assert.equal((await pick).a,'Aïda')
})

test('Le studio reprend après six lots indisponibles',async t=>{
 let calls=0
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  if(url.endsWith('/speech'))return new Response(new Uint8Array(1024))
  if(!JSON.parse(opts.body).stream)return approveBatch(opts)
  if(++calls<=6)return new Response('',{status:429})
  const content='Anom|Quel est le mot à découvrir en A ?|Bravo !\n'
  return new Response('data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n')
 })
 const feed=studio('test',[],async()=>true,()=>{})
 t.after(()=>feed.close())
 await feed.ready()
 for(let i=0;i<26;i++){
  feed.take(i,base[i])
  await new Promise(r=>setImmediate(r))
 }
 await feed.waitFor(26)
 assert.equal(feed.take(26,base[0]).a,'Anom')
})

test('Le générateur et le réviseur autorisent George Orwell en G et Orwell en O',async t=>{
 for(const id of ['questions','review']){
  assert.match(render(id),/prénom et nom, nom seul ou pseudonyme/)
  assert.doesNotMatch(render(id),/nom de famille seul|seulement le nom de famille|Évite les prénoms/)
 }
 const q='Quel écrivain britannique a créé le personnage de Big Brother dans 1984 ?'
 const items=['George Orwell','Orwell'].map(a=>parseLine(a+'|'+q+'|Bien vu !',a[0],new Set()))
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  const input=JSON.parse(opts.body).messages[1].content
  assert.equal(input,'1|'+q+' La réponse commence par la lettre G.\n2|'+q+' La réponse commence par la lettre O.')
  return Response.json({choices:[{message:{content:'1|George Orwell\n2|Orwell'}}]})
 })
 const accepted=[]
 await review('test',items,new Set(),new AbortController().signal,x=>accepted.push(x.a))
 assert.deepEqual(accepted,['George Orwell','Orwell'])
})

test('Seul le Québec ajoute la préférence canadienne en géographie et histoire',async t=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'document')
 const root={lang:'fr-FR'}
 Object.defineProperty(globalThis,'document',{configurable:true,value:{documentElement:root}})
 t.after(()=>old?Object.defineProperty(globalThis,'document',old):delete globalThis.document)
 const calls=[]
 t.mock.method(Math,'random',()=>0)
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  calls.push(JSON.parse(opts.body).messages[0].content)
  return new Response('data: [DONE]\n')
 })
 for(root.lang of ['fr-FR','fr-CA','fr-FR']){
  await questions('test','A',new Set(),'adulte',new AbortController().signal,()=>{})
 }
 assert.doesNotMatch(calls[0],/Canada/)
 assert.match(render('topicsCA'),/géographie et d’histoire.*Canada/)
 assert.equal(calls[1],calls[0].replace(render('registerFR'),render('registerCA'))+'\n'+render('topicsCA'))
 assert.equal(calls[2],calls[0])
})

test('Réécoute indépendante, refus des réponses fantaisistes et nouvelle tentative si inaudible',async t=>{
 const replies=['patate','Paris ou Lyon','pas Paris','[INAUDIBLE]','1','Paris','Paris','Paris','Henri','Henri quatre','Pierre Curie','vent','Je dirais Kafka.']
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  const {messages}=JSON.parse(opts.body)
  assert.deepEqual(messages[1].content.map(part=>part.type),['input_audio'])
  assert.doesNotMatch(JSON.stringify(messages),/Paris|capitale|patate|Henri|Curie|Dent/)
  return Response.json({choices:[{message:{content:replies.shift()}}]})
 })
 const listen=(text,a='Paris')=>judge({a,l:a[0],q:'Quelle est la capitale de la France ?'},[text],'test',{format:'wav',bytes:new Uint8Array(2)})
 for(const phrase of ['patate','Paris ou Lyon','pas Paris'])assert.equal(await listen(phrase),false)
 for(const phrase of ['bruit','bruit','patate','pas Paris'])assert.equal(await listen(phrase),null)
 assert.equal(await listen('Parisse'),true)
 assert.equal(await listen('Henri','Henri IV'),false)
 assert.equal(await listen('Henri quatre','Henri IV'),true)
 assert.equal(await listen('Pierre Curie','Marie Curie'),false)
 assert.equal(await listen('vent','Dent'),false)
 assert.equal(await listen('Je disais Kafka.','Kafka'),true)
})
test('Les termes proches restent distincts au micro',()=>{
 for(const [a,b] of [['Mars','Marc'],['Dent','vent'],['pomme','pompe'],['Paris','parmi'],['poisson','poison'],['Kafka','café'],['Bach','je sais pas'],['Rome','pomme']]){
  assert.equal(oralVerdict({a},[b]),'IA',a+' / '+b)
 }
 assert.equal(oralVerdict({a:'Bach',variants:['Jean-Sébastien Bach']},['Jean Sébastien Bach']),'orthographe')
 assert.equal(oralVerdict({a:'Bach',live:true,variants:['patate']},['patate']),'IA')
})
