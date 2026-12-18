export const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ'
export const base=`Avocat|Il plaide à la cour et finit en guacamole.|Objection, votre honneur !|à vos cas
Banc|On s’y assoit au parc, il nage en groupe.|Les poissons restent debout.
Ciseaux|Deux lames et deux anneaux pour couper le papier.|Ça coupe court !
Dent|De lait ou de sagesse, elle peut avoir une carie.|Même la sagesse fait mal.
Escargot|Il déménage sans quitter sa coquille.|Il arrive demain !|est ce cargo
Foudre|Elle frappe pendant l’orage ou au premier regard.|Quel coup de cœur !
Guitare|On gratte ses six cordes pour jouer un accord.|Gare aux voisins !
Hibou|Rapace nocturne avec des aigrettes sur la tête.|Lui aussi veille tard.
Igloo|Abri en blocs de neige.|Chauffage déconseillé.|iglou
Jumelles|Deux sœurs identiques pour voir au loin.|Je vois double !
Kangourou|Sa poche transporte un petit en Australie.|Taxi avec poche !
Lune|On y marche rarement, on y est souvent dans ses pensées.|On redescend sur Terre.
Marteau|Il a une tête et enfonce les clous.|Ça frappe fort !
Nuage|Il cache le soleil et stocke tes photos.|Mot de passe pluvieux.
Oignon|Ses couches font pleurer le cuisinier.|Quelle histoire émouvante !|ognon
Peigne|Il a des dents pour démêler les cheveux.|Pas besoin de dentiste.
Quille|Au bowling, la boule la fait tomber.|Elle perd toujours pied.
Réveil|Il sonne le matin et on le déteste le lundi.|Encore cinq minutes !
Soleil|Étoile qui nous donne des coups de chaleur.|Crème solaire, vite !
Timbre|On le colle sur une enveloppe pour l’expédier.|Il voyage collé.
Uniforme|Tenue commune aux membres d’un corps de métier.|Tout le monde pareil !
Volcan|Montagne qui crache de la lave.|Ça chauffe en studio !
Wagon|Il suit la locomotive sur les rails.|Toujours à la traîne.
Xylophone|On frappe ses lames de bois avec des maillets.|Pardon pour les voisins !
Yoga|On y pratique la posture du chien tête en bas.|Respire, ça va aller.
Zèbre|Équidé africain en pyjama rayé.|Le code-barres sauvage !
Aiguille|Elle traverse le tissu en entraînant le fil.|Ça pique un peu !
Boussole|Son aiguille indique le nord magnétique.|On garde le cap !
Château|Demeure fortifiée du seigneur au Moyen Âge.|Gros budget de chauffage.|chat tôt
Domino|Tuile de jeu à points qui tombe en cascade.|Et voilà le suivant !
Éponge|Elle boit l’eau puis se laisse essorer.|Une vraie soif !
Fourchette|Ses dents piquent la nourriture à table.|Quatre dents, quel appétit !
Glaçon|Petit cube qui refroidit ton verre en fondant.|Carrière de courte durée.
Horizon|Ligne où le ciel semble toucher la mer.|Il recule encore !
Île|Terre entourée d’eau de tous côtés.|Piscine tout autour !
Joker|Carte qui peut remplacer toutes les autres.|Quel beau passe-droit !
Kiwi|Fruit à peau brune et oiseau de Nouvelle-Zélande.|À éplucher avec précaution.
Livre|Il a une couverture et des pages.|Pas besoin d’oreiller.
Miroir|Il te renvoie ton reflet dans la salle de bain.|Quelle belle réponse !
Neige|Elle tombe en flocons et se ramasse à la pelle.|Bienvenue à Montréal !
Oreiller|On y pose la tête pour dormir.|Pause sieste refusée !
Parapluie|On l’ouvre au-dessus de soi pendant une averse.|Sauf par grand vent !
Québec|Province canadienne dont la capitale porte le même nom.|On joue à domicile !
Raisin|Il pousse en grappe sur la vigne.|Il finit parfois sec.
Sablier|Il mesure le temps avec deux bulbes et du sable.|Retourne-moi ça !
Tortue|Reptile à carapace qui bat le lièvre dans la fable.|Lentement mais sûrement !
Usine|Lieu de fabrication industrielle à la chaîne.|Ça roule ici !
Violon|Instrument à quatre cordes coincé sous le menton.|Un petit air triste ?
Wifi|Réseau sans fil dont les invités demandent le mot de passe.|Essaie un deux trois.|wi fi
Xénon|Gaz noble de symbole Xe.|Très chic, ce gaz.
Yéti|Créature légendaire des neiges de l’Himalaya.|Photo floue garantie !
Zoo|Parc où l’on peut admirer des animaux exotiques.|Le public rugit !`.split('\n').map(line=>{
 const [a,q,j,...variants]=line.split('|')
 return {a,q,j,variants,l:a.normalize('NFD')[0]}
})
export function clean(s){
 return s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim()
 .replace(/^(?:(?:je dirais|je pense que|c est|la reponse est|un|une|des|les|le|la|l|du|de|euh) )+/,'').replaceAll(' ','')
}
export function match(row,heard){
 return [row.a,...(row.variants||[])].some(a=>heard.some(x=>clean(a)===clean(x)))
}
function phonetic(s){
 return clean(s).replace(/eaux?$/,'o').replace(/aux?$/,'o').replace(/ph/g,'f')
  .replace(/qu/g,'k').replace(/c(?=[aou])/g,'k').replace(/(.)\1/g,'$1').replace(/s$/,'')
}
export function near(row,heard){
 const a=phonetic(row.a)
 return a.length>=3&&heard.some(x=>phonetic(x)===a)
}

// Décisions locales réservées au micro. Les cas ambigus restent à l'arbitre.
const homophones=[
 ['dent','dents','dans','den'], ['mer','mers','mere','meres','maire','maires'],
 ['ver','vers','vert','verts','verre','verres','vair'],
 ['pain','pains','pin','pins','peint','peints'], ['voix','voie','voies','voit','vois'],
 ['sang','sans','cent','cents','sent'], ['seau','seaux','saut','sauts','sot','sots','sceau','sceaux'],
 ['cou','cous','coup','coups','cout','couts'], ['foi','fois','foie','foies'],
 ['chat','chats','chas'], ['nez','ne','nes'], ['lait','laid','laids']
]
export function oralMatch(row,heard){
 const target=clean(row.a)
 const group=homophones.find(words=>words.includes(target))
 return heard.some(text=>{
  const word=clean(text)
  if(group?.includes(word))return true
  // Une attaque coupée peut laisser un mot entier (« ballon » → « allons »).
  // Exiger toute la suite, à un s final près, sans substitution de consonne.
  const stem=target.replace(/s$/,'')
  return stem.length>=5 && /^[bcdfgjklmnprstvz][aeiou]/.test(stem)
   && stem.slice(1)===word.replace(/s$/,'')
 })
}
