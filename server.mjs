import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {base} from './web/base.mjs'
import {judge} from './judge.mjs'
const pack=existsSync('web/pack.json')?JSON.parse(readFileSync('web/pack.json')):[]
const types={gz:'application/gzip',html:'text/html',mjs:'text/javascript',css:'text/css',json:'application/json',mp3:'audio/mpeg',wav:'audio/wav'}
const active=!!process.env.OPENROUTER_API_KEY
let reset=0,count=0
createServer(async(req,res)=>{
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
 try{
  if(req.url==='/api/status')return send(200,{active})
  if(req.url==='/api/judge'){
   if(!active)return send(503,null)
   if(req.method!=='POST'||req.headers['content-type']!=='application/json'||(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host))return send(403,null)
   if(Date.now()>reset){reset=Date.now()+60000;count=0}
   if(++count>60)return send(429,null)
   let body=''
   req.setEncoding('utf8')
   for await(const chunk of req){body+=chunk;if(body.length>1500)return send(413,null)}
   const {a,q,heard}=JSON.parse(body)
   const row=[...base,...pack].find(x=>x.q===q&&x.a===a)
   if(!row||!Array.isArray(heard)||!heard.length||heard.length>4||heard.some(x=>typeof x!=='string'||x.length>80))return send(400,null)
   return send(200,await judge(row,heard))
  }
  const path=req.url==='/'?'index.html':req.url.split('?')[0].slice(1)
  if(path==='pack.json')return send(200,pack)
  if(!/^(index\.html|style\.css|(game|settings|announcements|host|base|fvad|reprompt|lexique|phonetics|audio|cipher|referee|live|drama|microphone|capture|profile|players|looks)\.mjs|lexique383\.gz|vault\.json|public(?:-[1-6])?\.mp3|reprompt-[1-9]\.mp3|take-chuckle\.mp3|host-(cue|question|reply)\.mp3|clip-\d+-(reply|audio)\.(mp3|wav))$/.test(path))return send(404,null)
  const data=readFileSync('web/'+path)
  res.writeHead(200,{'Content-Type':types[path.split('.').pop()],'Cache-Control':'no-cache'})
  res.end(data)
 }catch(e){send(e.code==='ENOENT'?404:502,null)}
}).listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1',()=>console.log('AlfaGame • arbitre',active?'actif':'local'))
