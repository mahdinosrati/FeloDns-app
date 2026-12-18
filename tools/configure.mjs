import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {validate} from '../docs/validate.mjs'
const read=f=>fs.readFileSync(f,'utf8'), write=fs.writeFileSync
const b=validate(JSON.parse(read('brand.json')))
if(b.logo){
 const img=Buffer.from(b.logo.split(',')[1],'base64')
 if(img.readUInt32BE(16)!==img.readUInt32BE(20)||img.readUInt32BE(16)>1024)throw Error("Square PNG up to 1024px required")
 write('web/logo.png',img)
 delete b.logo;write('brand.json',JSON.stringify(b))
}
write('web/index.html',read('web/index.html').replace('<title>FeloDns</title>','<title>'+b.name+'</title>'))
const file='src-tauri/tauri.conf.json',t=JSON.parse(read(file))
t.productName=t.app.windows[0].title=b.name;t.identifier=b.id
write(file,JSON.stringify(t,null,2))
write('DnsService.cs',read('DnsService.cs').replaceAll('FeloDns',b.name).replace('"37.221.93.182","1.1.1.1"',JSON.stringify(b.dns)+','+JSON.stringify(b.backup)))
let xml=read('Setup.wxs').replace('https://felodns.ir/',b.site).replaceAll(/FeloDns/gi,b.name).replace('2.1.0',t.version)
if(b.id!=='ir.felodns.client')xml=xml.replace(/[0-9A-F-]{36}/g,x=>createHash('sha256').update(b.id+x).digest('hex').slice(0,32).replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/,'$1-$2-$3-$4-$5'))
write('Setup.wxs',xml)
