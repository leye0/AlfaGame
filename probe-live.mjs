import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {judge as old} from './web/referee.mjs'
import {judge as fresh} from './audio-probe/referee.mjs'
import {oralVerdict as before} from './web/phonetics.mjs'
import {oralVerdict as after} from './audio-probe/phonetics.mjs'
import {installLexique} from './web/lexique.mjs'
import {installLexique as next} from './audio-probe/lexique.mjs'
import {gunzipSync} from 'node:zlib'
import {transcribe} from './web/microphone.mjs'
const lex=gunzipSync(readFileSync('web/lexique383.gz')).toString()
await installLexique(lex);await next(lex)
const key=process.env.OPENROUTER_API_KEY
const actual=fetch;let transcript;globalThis.fetch=async (url,opts)=>{const r=await actual(url,opts);if(url.endsWith("completions")&&r.ok&&!opts.body.includes('cible'))transcript=(await r.clone().json()).choices?.[0]?.message?.content?.slice(0,55);return r}
for(const [a,q,words] of [
 ['Paris','Quelle est la capitale de la France ?',['patate','Parme','j’aime la soupe','Paris']],
 ['Mars','Quelle planète surnomme-t-on la planète rouge ?',['marsupial','Marc','n’importe quoi','Mars']],
 ['Kafka','Qui a écrit La Métamorphose ?',['café','je sais pas','Victor Hugo','Kafka']],
 ['Dent','Que soigne le dentiste ?',['vent','tente','banane','dent']]
]){
 const row={a,l:a[0],q}
 for(const word of words){
  try{
   execFileSync('espeak-ng',['-v','fr-fr','-s','145','-w','/tmp/sample.wav','Je dirais '+word])
   const bytes=readFileSync('/tmp/sample.wav')
   const heard=[await transcribe(key,bytes,AbortSignal.timeout(8000))]
   const score=async(fn,j)=>fn(row,heard)==='IA'?j(row,heard,key,{bytes,format:'wav'},6000).catch(()=>'error'):true
   transcript=null;const results=await Promise.all([score(before,old),score(after,fresh)])
   console.log('QUIZ',JSON.stringify([a,word,heard[0],transcript,...results]))
  }catch(e){console.log('QUIZ failure',e.message.slice(0,70))}
 }
}
