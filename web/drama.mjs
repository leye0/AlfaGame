import {render} from './settings.mjs?culture=1'
export const model='fish-audio/drama-3'
export const host='b23f534ea13e4165b602c571cca139e8'
export function drama(input,style='cue'){
 const line=input.replace(/[<>\[\]]/g,'')
 let directed
 if(style==='intro'){
  const split=line.indexOf('! Trois')
  directed=render('intro',{salutation:split<0?line:line.slice(0,split+1),suite:split<0?'':line.slice(split+2)})
 }else if(style==='reply'){
  const pos=line.indexOf('!')
  const word=line.slice(0,pos).trim()
  const variant=Array.from(word).reduce((n,c)=>n+c.codePointAt(0),0)%4
  const cue=word.toLowerCase()==='avocat'?'[chuckling]':['[playful]','[chuckling]','[surprised]','[teasing]'][variant]
  directed=render('reply',{solution:pos<0?line:line.slice(0,pos+1),emotion:pos<0?'':cue,replique:pos<0?'':line.slice(pos+1)})
 }else directed=render(style==='question'?'question':'cue',{texte:line})
 if(globalThis.document)directed=render(document.documentElement.lang==='fr-FR'?'accentFR':'accentCA')+' '+directed
 return {model,voice:host,response_format:'mp3',input:directed}
}
