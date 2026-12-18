import {DatabaseSync} from 'node:sqlite'
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto'
import {createServer} from 'node:http'
import {isIPv4} from 'node:net'
import {createSocket} from 'node:dgram'
import {mkdirSync} from 'node:fs'
const env=process.env,dir=env.DATA_DIR||'./data'
mkdirSync(dir,{recursive:true,mode:0o700})
const db=new DatabaseSync(dir+'/clients.db')
db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS clients(token TEXT PRIMARY KEY, hash BLOB NOT NULL, name TEXT, ip TEXT UNIQUE, used_bytes INTEGER, limit_bytes INTEGER, expires_at INTEGER, last INTEGER)')
const now=()=>Math.floor(Date.now()/1000),hash=s=>createHash('sha256').update(s).digest()
const run=(q,...params)=>db.prepare(q).run(...params)
const [cmd,name,days,gb]=process.argv.slice(2)
if(cmd==='add'){
 if(!name||!(+days>0&&+days<36500&&+gb>0&&+gb<100000))throw Error('add NAME DAYS GB')
 const token=randomBytes(18).toString('hex'),secret=randomBytes(24).toString('base64url')
 run('INSERT INTO clients VALUES(?,?,?,NULL,0,?,?,0)',token,hash(secret),name,Math.floor(+gb*1e9),now()+Math.ceil(+days*86400))
 console.log(JSON.stringify({token,secret}));process.exit()
}
if(cmd==='remove'){console.log(run('DELETE FROM clients WHERE token=?',name).changes);process.exit()}
if(cmd==='list'){console.table(db.prepare('SELECT name,token,ip,used_bytes,limit_bytes,expires_at,last FROM clients').all());process.exit()}
if(cmd!=='serve')throw Error('Use serve, list, add or remove')
const select=db.prepare('SELECT * FROM clients WHERE token=?')
const limits=new Map()
setInterval(()=>limits.clear(),60000).unref()
function allowed(id,count){
 const n=limits.get(id)||0
 if(n>=count||limits.size>20000)return false
 limits.set(id,n+1);return true
}
createServer({requestTimeout:10000},async(req,res)=>{
 function send(code,obj){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
 const fail=(reason,status=403)=>send(status,{reason})
 if(req.url!=='/v1/session'||req.method!=='POST')return fail('invalid',404)
 const ip=req.headers['x-real-ip']
 if(!isIPv4(ip)||!allowed('web'+ip,30))return fail('invalid',429)
 try{
 let body=''
 for await(const buf of req){body+=buf;if(body.length>2048)return fail('invalid',413)}
 const {token,secret}=JSON.parse(body)
 if(typeof token!=='string'||typeof secret!=='string')return fail('invalid')
 const row=select.get(token)
 if(!row||!timingSafeEqual(hash(secret),row.hash))return fail('secret')
 if(row.expires_at<=now())return fail('expired')
 if(row.used_bytes>=row.limit_bytes)return fail('quota')
 run('UPDATE clients SET ip=NULL WHERE ip=? AND (last<? OR expires_at<=? OR used_bytes>=limit_bytes)',ip,now()-600,now())
 try{run('UPDATE clients SET ip=?, last=? WHERE token=?',ip,now(),token)}catch{return fail('conflict')}
 const {name,used_bytes,limit_bytes,expires_at}=row
 send(200,{name,ip,used_bytes,limit_bytes,expires_at})
 }catch{fail('invalid',400)}
}).listen(+env.HTTP_PORT||8080,'127.0.0.1')
const dns=createSocket('udp4'),lookup=db.prepare('SELECT token FROM clients WHERE ip=? AND last>=? AND expires_at>? AND used_bytes<limit_bytes')
let active=0
dns.on('message',(q,peer)=>{
 if(q.length<17||q.length>1232||q[2]&128||q.readUInt16BE(4)!==1||active>=256)return
 const client=lookup.get(peer.address,now()-600,now())
 if(!client||!allowed('dns'+peer.address,3000))return
 const upstream=createSocket('udp4'),id=q.subarray(0,2),wire=Buffer.from(q)
 randomBytes(2).copy(wire)
 active++
 let closed=false
 function close(){if(!closed){closed=true;active--;clearTimeout(timeout);upstream.close()}}
 const timeout=setTimeout(close,3000)
 upstream.on('error',close)
 upstream.on('message',reply=>{
 if(closed||reply.length<12||reply.length>4096||!(reply[2]&128)||reply.readUInt16BE(0)!==wire.readUInt16BE(0))return
 close()
 const cost=q.length+reply.length
 if(run('UPDATE clients SET used_bytes=used_bytes+? WHERE token=? AND ip=? AND used_bytes+?<=limit_bytes',cost,client.token,peer.address,cost).changes){
 id.copy(reply);dns.send(reply,peer.port,peer.address,()=>{})
 }
 })
 upstream.connect(+env.UPSTREAM_PORT||53,env.UPSTREAM||'1.1.1.1',()=>{if(!closed)upstream.send(wire)})
})
dns.bind(+env.DNS_PORT||53,env.DNS_BIND||'127.0.0.1')
