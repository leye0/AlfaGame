import {words,clean,match,checkIdentity,numberedVerdict} from './base.mjs?oral=2'
import {entries,sameInflection} from './lexique.mjs'
// One symbol per sound. Uppercase vowels represent nasals, J/W are glides.
function pronounce(word){
 let w=word.replace(/œ/g,'oe').replace(/[àâä]/g,'a').replace(/[îï]/g,'i')
  .replace(/[ôö]/g,'o').replace(/[ùûü]/g,'u').replace(/ç/g,'S')
  .replace(/([aeiouéèê])s([aeiouyéèê])/g,'$1z$2')
  .replace(/([aeio])ill/g,'$1J').replace(/([aeu])il$/,'$1J')
  .replace(/(eau|au|ou)x$/,'$1').replace(/[sx]$/,'')
  .replace(/([aeiou][nm])[cgdpt]$/,'$1').replace(/et$/,'è').replace(/([aeiou])[tdp]$/,'$1')
  .replace(/ez$/,'é').replace(/([aiou])z$/,'$1').replace(/r[td]$/,'r')
  .replace(/^(.+[^aeiou])er$/,'$1é')
  .replace(/([mn])\1/g,(_,c)=>c.toUpperCase()).replace(/([mn])e$/,'$1#')
  .replace(/gue$/,'g').replace(/ge$/,'ʒ').replace(/ce$/,'S').replace(/e$/,'').replace(/([bcdfgjklprstvz])\1/g,'$1')
 const rules=[
  [/^(?:eau|au|oo)/,'o'],[/^oeu|^eu/,'ø'],[/^ou/,'u'],[/^oin(?![aeiouy#])/,'WI'],
  [/^oi/,'Wa'],[/^ien(?=$|[^aeiouyéèê])/,'JI'],
  [/^(?:ain|ein|in|yn|im|ym)(?![aeiouymnéèê#])/,'I'],
  [/^(?:en|an|am|em)(?![aeiouymnéèê#])/,'A'],[/^o[nm](?![aeiouymnéèê#])/,'O'],
  [/^u[nm](?![aeiouymnéèê#])/,'U'],[/^(?:ai|ei|è|ê|ë)/,'ɛ'],
  [/^ch/,'ʃ'],[/^ph/,'f'],[/^gn/,'ɲ'],[/^qu/,'k'],[/^gu(?=[eiyéèê])/,'g'],
  [/^c(?=[eiyéèê])/,'s'],[/^g(?=[eiyéèê])/,'ʒ'],[/^tion/,'sJO'],
  [/^u(?=i)/,'ɥ'],[/^i(?=[aeouèéê])/,'J'],[/^e(?=[^aeiouy])/,'ɛ']
 ]
 let out=''
 while(w){
  const rule=rules.find(([re])=>re.test(w))
  if(rule){
   out+=rule[1]
   w=w.slice(w.match(rule[0])[0].length)
  }else{
   out+=({'#':'',S:'s',N:'n',M:'m',h:'',c:'k',q:'k',j:'ʒ',u:'y',y:'i',é:'e',e:'ə',x:'ks'})[w[0]]??w[0]
   w=w.slice(1)
  }
 }
 return out
}
// Use the same symbols for lexical and approximate pronunciations.
const symbols={R:'r',E:'ɛ',O:'ɔ','@':'A','§':'O','5':'I','1':'U','°':'ə',Z:'ʒ',S:'ʃ',N:'ɲ',G:'ŋ',j:'J',w:'W','8':'ɥ','2':'ø','9':'œ'}
function known(form){
 return [...new Set(entries(form).map(({phon})=>Array.from(phon,c=>symbols[c]??c).join('')))]
}
export function pronunciations(s){
 const phrase=words(s),whole=known(phrase)
 if(whole.length)return whole
 let paths=['']
 for(const part of phrase.split(' ')){
  const variants=known(part)
  if(!variants.length)variants.push(pronounce(part))
  paths=paths.flatMap(prefix=>variants.map(v=>prefix+v)).slice(0,16)
 }
 return paths
}
export function phonetic(s){return pronunciations(s)[0]}
// One insertion, deletion or substitution costs one unit in either alphabet.
export function similarity(a,b){
 if(!a||!b)return 0
 const row=Array.from({length:b.length+1},(_,j)=>j)
 for(let i=1;i<=a.length;i++){
  let diagonal=row[0]
  row[0]++
  for(let j=1;j<=b.length;j++){
   const above=row[j]
   row[j]=Math.min(above+1,row[j-1]+1,diagonal+Number(a[i-1]!==b[j-1]))
   diagonal=above
  }
 }
 return 1-row[b.length]/Math.max(a.length,b.length)
}
export function oralVerdict(row,heard){
 const numbered=numberedVerdict(row.a,heard)
 if(numbered!==null)return numbered?'numéro':'refus'
 if(!clean(row.a))return 'IA'
 if(match(row.live?{a:row.a}:row,heard))return 'orthographe'
 if(checkIdentity(row.a,heard))return 'IA'
 if(heard.some(text=>sameInflection(row.a,text)))return 'lexique'
 const sounds=pronunciations(row.a).filter(Boolean)
 if(heard.some(text=>pronunciations(text).some(p=>sounds.includes(p))))return 'phonétique'
 return 'IA'
}
