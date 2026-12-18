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

export function suspectTranscript(text){
 const normalized=text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'')
  .replace(/[^a-z0-9]+/g,' ').trim()
 return /(?:^| )(?:mercis?|sous ?titr(?:es?|ages?|ee?s?)|sub ?titl(?:es?|ed|ing)|amara org)(?: |$)/.test(normalized)
}
export function rotation(start=0){
 let index=Number.isSafeInteger(start)&&start>=0?start%prompts.length:0
 return ()=>prompts[index++%prompts.length]
}
