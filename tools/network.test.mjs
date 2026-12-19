import assert from 'node:assert/strict'
import fs from 'node:fs'
import {select,summary,probe,jitter,country,qrFields} from '../web/network.mjs'
const samples=[[33,32,31],[10,33,12]].map(summary)
assert.equal(jitter([30,34,32]),3)
assert.equal(jitter([30]),null)
assert.equal(select('game',samples),false)
assert.equal(select('smart',samples),true)
assert.equal(select('daily',samples),false)
const unavailable=await probe(async alt=>{if(!alt)throw Error();return 32})
for(const p of ['game','smart','daily'])assert.equal(select(p,unavailable),true)
assert.equal(select('smart',[summary([40,40,40]),summary([1,null])]),false)
assert.equal(select('smart',[summary([30]),summary([30])]),false)
const host='https://panel.example.org'
assert.deepEqual(qrFields(host+'/sub/test?secret=abc',host),{token:'test',secret:'abc'})
assert.deepEqual(qrFields('{"token":"abc","secret":"xyz"}',host),{token:'abc',secret:'xyz'})
assert.throws(()=>qrFields('https://other.example.org/sub/abc',host))
assert.throws(()=>qrFields('{"token":4}',host))
const geo=new DataView(Uint8Array.from(fs.readFileSync('web/public/ipv4.bin')).buffer)
assert.equal(country(geo,'192.0.2.1'),'')
assert.equal(country(geo,'8.8.8.8'),'US')
assert.equal(country(geo,'::1'),'')
console.log('Network, profile, offline flag and QR tests passed')
