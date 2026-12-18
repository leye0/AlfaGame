// Short lines for a shared clock. Only announce an event that actually happened.
export const lines={
 first:[
  'Et voilà, premier point au tableau !',
  'Bravo ! Le compteur est débloqué !',
  'C’est parti ! Le premier point est à toi !',
  'Bien joué ! Le zéro prend congé !',
  'Voilà ton premier point ! On continue !',
  'Exactement ! Te voilà dans la course !'
 ],
 lead:[
  'Et voilà ! Tu passes en tête !',
  'Bravo ! Un point d’avance, à toi de le défendre !',
  'Ça y est, tu prends les devants !',
  'Bien joué ! L’égalité, c’est terminé !',
  'Exact ! Tu viens de prendre la tête !',
  'Et le duel bascule en ta faveur !'
 ],
 three:[
  'Trois de suite ! Tu as trouvé le rythme !',
  'Et de trois ! Quelle précision !',
  'Bravo ! Trois bonnes réponses sans hésiter !',
  'Trois de suite ! Tu me laisses à peine respirer !',
  'Un, deux, trois ! Belle série !',
  'Ça fait trois ! On vise la quatrième ?'
 ],
 five:[
  'Cinq de suite ! Chapeau !',
  'Et de cinq ! Le public a bien compté !',
  'Cinq bonnes réponses de suite ! Quelle forme !',
  'La cinquième est dans la poche !',
  'Bravo ! Une main entière pour les compter !',
  'Cinq de suite ! Tu mérites ces applaudissements !'
 ],
 streak:[
  'Et la série continue ! Quel talent !',
  'Bravo ! Tu ne lâches rien !',
  'Encore une bonne réponse ! Quel parcours !',
  'Tu connais tout l’alphabet par cœur ou quoi ?',
  'On ne t’arrête plus ! Quelle série !',
  'Je crois qu’on va manquer de lettres !'
 ],
 record:[
  'Bravo ! Tu viens de battre ton record !',
  'Nouveau record personnel ! On le pousse encore ?',
  'Et voilà ! Ton ancien record vient de tomber !',
  'Bravo ! Tu n’avais jamais fait aussi bien !',
  'C’est ton meilleur résultat ! Et il reste du temps !',
  'Nouveau record ! Le public s’en souviendra !'
 ],
 comeback:[
  'Et voilà ! Tu retrouves le bon rythme !',
  'Bravo ! On repart du bon pied !',
  'Oui ! Celle-là fait du bien !',
  'Exactement ! Ça fait plaisir de te retrouver !',
  'Et ça repart ! Bien joué !',
  'Voilà la bonne réponse ! On garde le cap !'
 ]
}

export function milestone({players,active,score,record,combo,misses}){
 const p=players[active]
 if(players.length===1&&record>0&&score===record)return 'record'
 if(!p.points)return 'first'
 if(players.length===2&&p.points===players[1-active].points)return 'lead'
 if(combo===2)return 'three'
 if(combo===4)return 'five'
 if((combo+1)%5===0)return 'streak'
 if(players.length===1&&misses>=2)return 'comeback'
 return null
}

// Keep the prepared line through a miss. Advance the rotation only on playback.
export function hostBank(cycle){
 const draws=Object.fromEntries(Object.entries(lines).map(([key,options])=>[key,cycle(options)]))
 const pending=new Map()
 const audio=new Map()
 return (event,name,lang,produce)=>{
  if(!event)return null
  if(!pending.has(event))pending.set(event,draws[event]())
  const phrase=pending.get(event)
  const text=name?name+', '+phrase:phrase
  const key=lang+'|'+text
  let item=audio.get(key)
  if(!item){
   item={text,played(){if(pending.get(event)===phrase)pending.delete(event)}}
   if(audio.size>=24)audio.delete(audio.keys().next().value)
   audio.set(key,item)
   produce(text).then(buf=>item.buf=buf).catch(()=>{if(audio.get(key)===item)audio.delete(key)})
  }
  return item
 }
}
