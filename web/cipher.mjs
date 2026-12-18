const enc=new TextEncoder()
async function derive(password,salt){
 const material=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)))
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
export async function seal(password,token){
 if(!password||!token)throw Error('Secrets manquants')
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},await derive(password,salt),enc.encode(token))
 return [salt,iv,data].map(encode)
}
export async function openBox(password,box){
 const [salt,iv,data]=box.map(decode)
 return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv},await derive(password,salt),data))
}
