export const model='fish-audio/drama-3'
export const host='b23f534ea13e4165b602c571cca139e8'
export function drama(input,style='cue'){
 const line=input.replace(/[<>\[\]]/g,'')
 let directed='[excited, energetic French game show host] '+line
 if(style==='question')directed='[Animateur de jeu télé français. Ton vif et souriant, diction nette.] '+line
 if(style==='reply'){
  const pos=line.indexOf('!')
  const word=line.slice(0,pos).trim()
  const variant=Array.from(word).reduce((n,c)=>n+c.codePointAt(0),0)%4
  const cue=word.toLowerCase()==='avocat'?'[chuckling]':['[playful]','[chuckling]','[surprised]','[teasing]'][variant]
  directed='[playful] '+(pos<0?line:line.slice(0,pos+1)+' '+cue+line.slice(pos+1))
 }
 if(style==='intro')directed=directed.replace('! Trois','! [enthusiastic] Trois')
 if(globalThis.document)directed=(document.documentElement.lang==='fr-FR'?'[Français de France, naturel] ':'[Français québécois standard, accent naturel de Montréal] ')+directed
 return {model,voice:host,response_format:'mp3',input:directed}
}
