import {words,clean} from './base.mjs?oral=2'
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
export function phonetic(s){
 return words(s).split(' ').map(pronounce).join('')
}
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
 const target=clean(row.a)
 if(heard.some(text=>similarity(target,clean(text))>=.75))return 'orthographe'
 const sounds=phonetic(row.a)
 if(heard.some(text=>similarity(sounds,phonetic(text))>=.80))return 'phonétique'
 return 'IA'
}
