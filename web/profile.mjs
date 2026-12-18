// Keep one encrypted profile on this browser. The OpenRouter token stays in memory.
export function profileStore(mode,operation){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('alfa-profile',1)
  let expired=false,db,tx
  const timeout=setTimeout(()=>{
   expired=true
   try{tx?.abort()}catch{}
   db?.close()
   reject(new Error('Stockage indisponible'))
  },3000)
  function finish(error,value){
   clearTimeout(timeout)
   db?.close()
   if(error)reject(error)
   else resolve(value)
  }
  request.onupgradeneeded=()=>request.result.createObjectStore('profiles')
  request.onerror=()=>finish(request.error)
  request.onsuccess=()=>{
   db=request.result
   if(expired){db.close();return}
   try{
    tx=db.transaction('profiles',mode)
    const action=operation(tx.objectStore('profiles'))
    tx.oncomplete=()=>finish(null,action.result)
    tx.onabort=()=>finish(tx.error||new Error('Transaction annulée'))
   }catch(error){finish(error)}
  }
 })
}
export async function saveProfile(nickname,password){
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const bytes=new TextEncoder().encode(JSON.stringify({nickname,password}))
 const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes)
 await profileStore('readwrite',store=>store.put({key,iv,sealed},'player'))
}
export async function loadProfile(){
 const record=await profileStore('readonly',store=>store.get('player'))
 if(!record)return null
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv},record.key,record.sealed)
 return JSON.parse(new TextDecoder().decode(bytes))
}
export function forgetProfile(){
 return profileStore('readwrite',store=>store.delete('player'))
}
