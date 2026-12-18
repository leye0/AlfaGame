import {existsSync,writeFileSync} from 'node:fs'
import {drama} from './web/drama.mjs'
import {prompts} from './web/reprompt.mjs'
const styles=['curious','friendly','playful','surprised','encouraging','warm','curious','upbeat','reassuring']
for(const [i,{text,file}] of prompts.entries()){
 const path='web/'+file
 if(existsSync(path))continue
 const body={...drama(text),input:'['+styles[i]+'] '+text}
 const r=await fetch('https://openrouter.ai/api/v1/audio/speech',{
  method:'POST',headers:{Authorization:'Bearer '+process.env.OPENROUTER_API_KEY,'Content-Type':'application/json'},
  body:JSON.stringify(body),signal:AbortSignal.timeout(45000)
 })
 if(!r.ok)throw Error(file+' HTTP '+r.status)
 const data=Buffer.from(await r.arrayBuffer())
 if(data.length<1000||r.headers.get('content-type')?.includes('json'))throw Error('Audio invalide '+file)
 writeFileSync(path,data)
 console.log(file,data.length)
}
