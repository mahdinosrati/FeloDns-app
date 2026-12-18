import {spawn,execFileSync} from 'node:child_process'
import {createSocket} from 'node:dgram'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const env={...process.env,DATA_DIR:mkdtempSync(join(tmpdir(),'dns-test-')),DNS_BIND:'127.0.0.1',UPSTREAM:'127.0.0.1',UPSTREAM_PORT:'27533',DNS_PORT:'27534',HTTP_PORT:'27535'}
const run=(...args)=>execFileSync(process.execPath,['server/service.mjs',...args],{env,encoding:'utf8'})
const test=JSON.parse(run('add','Test','1','1'))
const upstream=createSocket('udp4'),client=createSocket('udp4')
upstream.on('message',(q,p)=>{q[2]|=128;upstream.send(q,p.port,p.address)})
upstream.bind(27533,'127.0.0.1')
const app=spawn(process.execPath,['server/service.mjs','serve'],{env,stdio:'inherit'})
const auth=async(d,ip='127.0.0.1')=>(await fetch('http://127.0.0.1:27535/v1/session',{method:'POST',headers:{'x-real-ip':ip},body:JSON.stringify(d)})).json()
try{
 await delay(600)
 assert.equal((await auth({...test,secret:'wrong'})).reason,'secret')
 assert.equal((await auth(test)).name,'Test')
 assert.equal((await auth(JSON.parse(run('add','Second','1','2')))).reason,'conflict')
 const q=Buffer.from('123401000001000000000000076578616d706c6503636f6d0000010001','hex')
 const wait=once(client,'message',{signal:AbortSignal.timeout(3000)})
 client.send(q,27534,'127.0.0.1')
 assert.equal((await wait)[0].readUInt16BE(),0x1234)
 const moved=await auth(test,'192.0.2.7')
 assert.equal(moved.ip,'192.0.2.7');assert.equal(moved.used_bytes,2*q.length)
 run('remove',test.token);assert.equal((await auth(test)).reason,'secret')
 console.log('PASS auth, conflict, UDP, quota metering, IP change, revoke')
}finally{client.close();upstream.close();app.kill();await once(app,'exit');rmSync(env.DATA_DIR,{recursive:true})}
