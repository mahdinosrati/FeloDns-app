// Input: https://github.com/sapics/ip-location-db/releases/download/latest/iptoasn-country-ipv4.csv (IPtoASN, PDDL)
import fs from 'node:fs'
const data=fs.readFileSync(process.argv[2],'utf8').trim().split(/\r?\n/)
const out=Buffer.alloc(data.length*10)
const ip=x=>x.split('.').reduce((n,s)=>n*256+Number(s),0)
let last=-1
data.forEach((row,i)=>{
 const [lo,hi,code]=row.split(',')
 if(!/^[A-Z]{2}$/.test(code)||ip(lo)<=last||ip(hi)<ip(lo))throw Error(row)
 out.writeUInt32BE(ip(lo),10*i)
 out.writeUInt32BE(last=ip(hi),10*i+4)
 out.write(code,i*10+8)
})
fs.writeFileSync('web/public/ipv4.bin',out)
