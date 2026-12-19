export const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ'
export const base=`Athènes|Dans quelle ville se trouve le Parthénon ?|Belle montée en perspective !
Bach|Quel compositeur allemand a écrit les Concertos brandebourgeois ?|Du grand baroque !|Jean-Sébastien Bach
Cervantès|Quel écrivain espagnol a créé Don Quichotte ?|Attention aux moulins !|Miguel de Cervantès
Danube|Quel fleuve traverse Vienne, Bratislava et Budapest ?|Une valse au fil de l’eau !
Édith|Quel était le prénom de la chanteuse surnommée la Môme Piaf ?|La vie en rose !
Florence|Dans quelle ville italienne peut-on visiter la galerie des Offices ?|La Renaissance à chaque coin !
Gagarine|Quel cosmonaute a été le premier humain dans l’espace ?|Un tour historique !|Youri Gagarine
Hitchcock|Quel cinéaste a réalisé Fenêtre sur cour et Psychose ?|Fermez les rideaux !|Alfred Hitchcock
Istanbul|Quelle ville portait autrefois le nom de Constantinople ?|Deux continents pour une ville !
Jupiter|Autour de quelle planète gravitent Io, Europe, Ganymède et Callisto ?|Quelle belle compagnie !
Kahlo|Quelle peintre mexicaine a signé La Colonne brisée ?|Un autoportrait bouleversant !|Frida Kahlo
Lisbonne|Dans quelle capitale européenne se trouve la tour de Belém ?|Au bord du Tage !
Molière|Quel dramaturge a créé le personnage d’Harpagon dans L’Avare ?|Pas un sou de perdu !
Népal|De quel pays Katmandou est-elle la capitale ?|Prenez de la hauteur !
Ottawa|Dans quelle ville se trouve le Musée des beaux-arts du Canada ?|Une capitale haute en couleur !
Pasteur|Quel savant français a mis au point le premier vaccin contre la rage ?|Une avancée décisive !|Louis Pasteur
Québec|Dans quelle ville les armées de Wolfe et de Montcalm se sont-elles affrontées ?|Sur les plaines d’Abraham !
Ravel|Quel compositeur français a écrit le Boléro créé en 1928 ?|Tout en crescendo !|Maurice Ravel
Saturne|Autour de quelle planète gravite Titan, exploré par la sonde Huygens ?|Un voyage avec anneaux !
Tolkien|Quel écrivain a inventé la Terre du Milieu et les Hobbits ?|Un anneau pour tous !|J R R Tolkien
Ulysse|Quel roi d’Ithaque affronte le cyclope Polyphème dans l’Odyssée ?|Pénélope a bien attendu !
Venise|Dans quelle ville italienne le palais des Doges borde-t-il la place Saint-Marc ?|Arrivée en gondole !
Waterloo|À quelle bataille Napoléon a-t-il subi sa défaite finale en 1815 ?|La fin des Cent-Jours !
Xénon|Quel gaz noble porte le numéro atomique 54 ?|Une réponse lumineuse !
Yukon|Dans quel territoire canadien se trouve la région aurifère du Klondike ?|Une vraie ruée vers l’or !
Zola|Quel écrivain a publié J’accuse pour défendre Alfred Dreyfus ?|Une plume engagée !|Émile Zola
Argentine|Quel pays partage les chutes d’Iguazú avec le Brésil ?|Une frontière spectaculaire !
Bizet|Quel compositeur français a signé l’opéra Carmen ?|Place à la habanera !|Georges Bizet
Curie|Quel nom de famille partageaient les découvreurs du radium, Marie et Pierre ?|Un duo rayonnant !
Dalí|Quel surréaliste espagnol a peint La Persistance de la mémoire ?|Le temps se ramollit !|Salvador Dalí
Équateur|À quel pays appartiennent les îles Galápagos ?|Darwin en a pris des notes !
Fleming|Quel scientifique écossais a découvert la pénicilline en 1928 ?|Une moisissure bien utile !|Alexander Fleming
Gibraltar|Quel détroit relie l’Atlantique à la Méditerranée ?|Entre deux continents !
Hugo|Quel romancier a créé Jean Valjean et Javert ?|Quelle poursuite !|Victor Hugo
Inde|Dans quel pays se trouve la ville sacrée de Varanasi ?|Sur les rives du Gange !
Japon|Quel pays a accueilli les Jeux olympiques d’hiver de Nagano ?|La neige au soleil levant !
Kafka|Quel auteur a imaginé la transformation de Gregor Samsa en insecte ?|Quel réveil !|Franz Kafka
Louvre|Dans quel musée parisien est exposée la Victoire de Samothrace ?|Une arrivée triomphale !
Monet|Quel peintre impressionniste a consacré une série aux nymphéas de Giverny ?|Reflets sur l’étang !|Claude Monet
Norvège|Dans quel pays le prix Nobel de la paix est-il remis ?|Direction Oslo !
Orwell|Quel écrivain a imaginé Big Brother dans le roman 1984 ?|On vous surveille !|George Orwell
Pérou|Dans quel pays se trouve l’ancienne capitale inca de Cuzco ?|Au cœur des Andes !
Quito|Quelle capitale sud-américaine se situe au pied du volcan Pichincha ?|À deux pas de l’équateur !
Rodin|Quel sculpteur français a créé Le Penseur et Les Bourgeois de Calais ?|Ça donne à réfléchir !|Auguste Rodin
Sydney|Quelle ville australienne a accueilli les Jeux olympiques d’été de 2000 ?|Au pied de l’opéra !
Tamise|Quel fleuve londonien passe sous le pont de Westminster ?|Big Ben vous salue !
Uruguay|Quel pays a remporté la première Coupe du monde masculine de football ?|À domicile en 1930 !
Vivaldi|Quel compositeur vénitien a écrit les concertos des Quatre Saisons ?|Toute une année en musique !|Antonio Vivaldi
Wagner|Quel compositeur allemand a écrit la Chevauchée des Walkyries ?|Les cuivres au galop !|Richard Wagner
Xavier|Quel est le prénom du cinéaste québécois Dolan, réalisateur de Mommy ?|Du cinéma bien de chez nous !
Yémen|De quel pays de la péninsule arabique Sanaa est-elle la capitale historique ?|Au sud de l’Arabie !
Zurich|Quelle ville suisse abrite le siège de la FIFA ?|Le ballon rond a son adresse !`.split('\n').map(line=>{
 const [a,q,j,...variants]=line.split('|')
 return {a,q,j,variants,l:a.normalize('NFD')[0]}
})
export function words(s){
 return s.toLowerCase().normalize('NFC').replace(/[^\p{L}0-9]+/gu,' ').trim()
  .replace(/^(?:(?:je dirais|je pense que|c est|la r[ée]ponse est|un|une|des|les|le|la|l|du|de|euh) )+/,'')
}
export function clean(s){
 return words(s).normalize('NFD').replace(/\p{M}/gu,'').replaceAll(' ','')
}
export function match(row,heard){
 return [row.a,...(row.variants||[])].some(a=>heard.some(x=>clean(a)===clean(x)))
}

// A regnal number identifies the person. Never let fuzzy matching drop it.
const romanUnits=['','i','ii','iii','iv','v','vi','vii','viii','ix']
const smallNumbers='zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf'.split(' ')
function spokenNumber(n){
 if(n<20)return smallNumbers[n]
 const tens=n<30?'vingt':'trente'
 return n%10===0?tens:tens+(n%10===1?' et un':' '+smallNumbers[n%10])
}
const numerals=new Map()
for(let n=1;n<=39;n++){
 const roman='x'.repeat(Math.floor(n/10))+romanUnits[n%10]
 for(const form of [roman,String(n),spokenNumber(n)])numerals.set(words(form),n)
}
for(const form of ['ier','1er','premier','ière','1re','première'])numerals.set(form,1)
function numberedName(text){
 const parts=words(text.replace(/(\p{L})(\d)/gu,'$1 $2')).split(' ')
 for(let i=Math.max(1,parts.length-3);i<parts.length;i++){
  const number=numerals.get(parts.slice(i).join(' '))
  if(number){
   const name=clean(parts.slice(0,i).join(' ').replace(/^(?:roi|reine|pape|empereur) /,''))
   return {name:name==='henry'?'henri':name,number}
  }
 }
}
// null means that the ordinary spelling, phonetic and referee rules apply.
export function numberedVerdict(target,heard){
 if(!/\s/.test(target))return null
 const expected=numberedName(target)
 if(!expected)return null
 return heard.some(text=>{
  const given=numberedName(text)
  return given?.number===expected.number&&given.name===expected.name
 })
}

// Do not award a partial multi-part name by edit distance alone.
export function checkIdentity(target,heard){
 const names=target.match(/(?:^|[ ’'-])\p{Lu}\p{L}*/gu)||[]
 return names.length>=2&&!heard.some(text=>clean(text)===clean(target))
}
