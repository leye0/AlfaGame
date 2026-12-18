import {match} from './base.mjs?oral=2'
import {sameInflection} from './lexique.mjs'

// Alternate families so that similar lines never follow each other.
export const prompts=[
 'Pardon ?',
 'Pourriez-vous répéter ?',
 'J’ai mal entendu, répétez !',
 'Oh, pardon ?',
 'Vous pouvez répéter ?',
 'J’ai mal entendu. Encore une fois ?',
 'Pardon, vous avez dit ?',
 'Un peu plus fort, s’il vous plaît ?',
 'Je n’ai pas bien entendu. On réessaie ?'
].map((text,i)=>({text,file:'reprompt-'+(i+1)+'.mp3'}))

const normalize=text=>text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'')
 .replace(/[^a-z0-9]+/g,' ').trim()
const markers=[
 /\bmercis?\b/g,
 /\b(?:sous ?titr(?:es?|ages?|ee?s?)|sub ?titl(?:es?|ed|ing))\b/g,
 /\bamara org\b/g
]
// A marker in the expected answer is legitimate. Never filter the keyboard.
export function checkTranscript(row,text){
 const target=normalize(row.a),raw=normalize(text)
 // Count contractions and hyphenated words as one word each.
 const tokens=text.toLowerCase().normalize('NFC').replace(/[’‘ʼ]/g,"'").replace(/^([^\p{L}\d]*)c\s*'\s*est\b/u,"$1c'est").match(/[\p{L}\d]+(?:['‑-][\p{L}\d]+)*/gu)||[]
 if(tokens[0]==="c'est"&&tokens.length>=3&&!match(row,[text])&&!sameInflection(row.a,text))return {retry:true}
 let rest=raw
 for(const pattern of markers){
  if(!target.match(pattern))rest=rest.replace(pattern,' ')
 }
 if(raw===rest)return {text}
 rest=rest.trim().replace(/ +/g,' ')
 if(rest&&(match(row,[rest])||sameInflection(row.a,rest)))return {text:rest}
 return {retry:true}
}
export function rotation(start=0){
 let index=Number.isSafeInteger(start)&&start>=0?start%prompts.length:0
 return ()=>prompts[index++%prompts.length]
}
