import {drama} from './web/drama.mjs'
import {writeFileSync} from 'node:fs'
const headers={Authorization:'Bearer '+process.env.OPENROUTER_API_KEY,'Content-Type':'application/json'}
const samples=[
 ['chuckle','[playful] Avocat ! [chuckling] Objection, votre honneur !'],
 ['laugh','[excited] Avocat ! [laughing] Objection, votre honneur !'],
 ['haha','[amused] Avocat ! [laughs] Ha ha ! Objection, votre honneur !'],
 ['intro','[excited, energetic French game show host] Bienvenue, Léon ! [enthusiastic] Trois minutes pour briller. À toi de jouer !']
]
const ids=[]
for(const [style,s] of samples){
 const body={...drama(s),input:s},t=Date.now()
 const r=await fetch('https://openrouter.ai/api/v1/audio/speech',{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(45000)})
 if(!r.ok){const e=await r.json().catch(()=>({}));throw Error('DRAMA HTTP '+r.status+' '+String(e.error?.message).replaceAll(process.env.OPENROUTER_API_KEY,'***').slice(0,160))}
 const b=Buffer.from(await r.arrayBuffer())
 if(b.length<1000||r.headers.get('content-type')?.includes('json'))throw Error('Invalid audio')
 const bytes=Buffer.byteLength(body.input)
 console.log('DRAMA',style,bytes,b.length,Date.now()-t,r.headers.get('content-type'))
 writeFileSync('web/take-'+style+'.mp3',b)
 ids.push([r.headers.get('x-generation-id'),bytes])
}
await new Promise(r=>setTimeout(r,2500))
for(const [id,bytes] of ids){
 if(!id)continue
 const r=await fetch('https://openrouter.ai/api/v1/generation?id='+encodeURIComponent(id),{headers})
 const data=(await r.json()).data
 console.log('DRAMA USD',data?.total_cost,'per million',data?.total_cost*1e6/bytes)
}
