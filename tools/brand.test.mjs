import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {validate} from '../docs/validate.mjs'
const read=f=>fs.readFileSync(f,'utf8')
const sample=validate(JSON.parse(read('tools/brand.example.json')),{custom:true})
assert.equal(validate({...sample,repo:''},{custom:true}).repo,'')
for(const invalid of [{name:'CON'},{id:'a.class.b'},{dns:'256.1.1.1'},{repo:'a/b?token'},{panel:'https://user:pass@example.org'},{secret:'test'},{logo:'data:image/png;base64,AAAA'},{theme:'red'}])
 assert.throws(()=>validate({...sample,...invalid}))
const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'studio-'))
const file=f=>path.join(cwd,f)
try{
 for(const f of ['web/index.html','src-tauri/tauri.conf.json','DnsService.cs','Setup.wxs']){
  fs.mkdirSync(path.dirname(file(f)),{recursive:true})
  fs.copyFileSync(f,file(f))
 }
 fs.writeFileSync(file('brand.json'),JSON.stringify({...sample,dns:'1.1.1.1'}))
 execFileSync(process.execPath,[path.resolve('tools/configure.mjs')],{cwd})
 assert.equal(JSON.parse(read(file('src-tauri/tauri.conf.json'))).identifier,sample.id)
 assert.ok(read(file('web/index.html')).includes('<title>'+sample.name+'</title>'))
 assert.ok(read(file('DnsService.cs')).includes('"1.1.1.1","'+sample.backup+'"'))
 assert.ok(read(file('Setup.wxs')).includes(sample.site))
}finally{fs.rmSync(cwd,{recursive:true,force:true})}
