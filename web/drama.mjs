export const model='fish-audio/drama-3'
export const host='b23f534ea13e4165b602c571cca139e8'
export function drama(input,style='cue'){
 const direction=style==='reply'?'Amusé, complice':style==='question'?'Ton vif et souriant, diction nette':'Enthousiaste'
 return {model,voice:host,response_format:'mp3',input:'[Animateur de jeu télé français. '+direction+'.] '+input.replace(/[<>\[\]]/g,'')}
}
