import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {base,letters,match,near} from './web/base.mjs'
const edition=JSON.parse(readFileSync('edition.json'))
test('deux questions par initiale dans chaque série',()=>{
 for(const set of [base,edition]){
  for(const l of letters)assert.equal(set.filter(x=>x.l===l).length,2)
  for(const x of set){
   assert.equal(x.a.normalize('NFD')[0],x.l)
   assert.ok(x.q&&x.j)
   assert.ok(match(x,['euh je dirais '+x.a]))
  }
 }
})
test('dictée et faux positifs',()=>{
 assert.ok(match(base[0],['à vos cas']))
 assert.ok(match(base[0],['le chat','un avocat']))
 assert.ok(near({a:'Marteau'},['marto']))
 assert.ok(!near({a:'Marteau'},['manteau']))
 assert.ok(!match(base[0],['avocat ou arbre']))
})
import {parseLine} from './web/live.mjs'
test('filtrage des questions en direct',()=>{
 const line='Éclair|Il illumine le ciel pendant un orage.|Ça flash !|'
 assert.equal(parseLine(line,'EF',new Set()).l,'E')
 assert.equal(parseLine(line,'AB',new Set()),undefined)
 assert.equal(parseLine(line,'EF',new Set(['eclair'])),undefined)
 assert.equal(parseLine('Éclair|Un éclair dans le ciel.|Bravo !|','E',new Set()),undefined)
})
