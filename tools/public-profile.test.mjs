import assert from 'node:assert/strict'
import fs from 'node:fs'
import {makeRequest} from '../docs/request.mjs'
import {fromIssue} from './public-profile.mjs'

const brand={...JSON.parse(fs.readFileSync('tools/brand.example.json')),repo:'',
 logo:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFgAI/ScL1WQAAAABJRU5ErkJggg=='}
const {url}=await makeRequest(brand,'0123456789abcdef01234567')
assert.ok(url.length<7200)
const {title,body}=Object.fromEntries(new URL(url).searchParams)
const issue={title,body:body.replaceAll('\n','\r\n'),user:{type:'User',id:123}}
assert.deepEqual(fromIssue(issue),brand)
assert.throws(()=>fromIssue({...issue,title:title+'edited'}))
assert.throws(()=>fromIssue({...issue,user:{type:'Bot',id:123}}))
assert.throws(()=>fromIssue({...issue,body:'invalid'}))
for(const invalid of [{repo:'attacker/app'},{name:'FeloDns'},{id:'ir.felodns.client'},{secret:'test'},{logo:null}]){
 await assert.rejects(makeRequest({...brand,...invalid},'0123456789abcdef01234567'))
}
console.log('Public issue round trip and rejection cases passed')
