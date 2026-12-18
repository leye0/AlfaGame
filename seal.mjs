import {writeFileSync} from 'node:fs'
import {seal,openBox} from './web/cipher.mjs'
const {PASSWORD,OPENROUTER_API_KEY}=process.env
const box=await seal(PASSWORD,OPENROUTER_API_KEY)
if(await openBox(PASSWORD,box)!==OPENROUTER_API_KEY)throw Error('Échec du déchiffrement')
writeFileSync('web/vault.json',JSON.stringify(box))
