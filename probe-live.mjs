import {studio} from './web/live.mjs'
import {base,clean} from './web/base.mjs'
import {setTimeout as sleep} from 'node:timers/promises'
const actual=fetch
const recent=new Set()
for(let round=0;round<2;round++){
 const start=Date.now(),log=(...args)=>console.log('QUIZ',round,Date.now()-start,...args)
 const served=[]
 globalThis.fetch=async(url,opts)=>{
  const req=JSON.parse(opts.body)
  if(url.endsWith('/speech'))return new Response(new Uint8Array(1024))
  const group=req.stream?req.messages[0].content.match(/ordre : ([A-Z]+)/)?.[1]:'review'
  log('request',group)
  const r=await actual(url,opts)
  if(!r.ok){log('ERROR',group,r.status);return r}
  return r

 }
 const feed=studio(process.env.OPENROUTER_API_KEY,[...recent],async()=>true,()=>{},'Alex')
 await feed.ready()
 log('ready')
 for(let i=0;i<10;i++){
  await feed.waitFor(i)
  const x=await feed.take(i,{...base[i]})
  served.push([x.l,x.a,!!x.live])
  await sleep(1100)
 }
 feed.close()
 log('served',JSON.stringify(served))
 for(const x of base)recent.add(clean(x.a))
 for(const x of served)recent.add(clean(x[1]))
}
