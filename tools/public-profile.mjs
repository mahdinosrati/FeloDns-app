import fs from 'node:fs'
import {inflateSync} from 'node:zlib'
import {checkPublic} from '../docs/request.mjs'
import {validate} from '../docs/validate.mjs'

export function fromIssue(issue){
 if(issue?.user?.type!=='User'||!Number.isSafeInteger(issue.user.id)||issue.user.id<1)throw Error('Author')
 const title=/^FeloDns Studio · ([A-Za-z0-9]{3,31}) · ([a-f0-9]{24})$/.exec(issue.title)
 const payload=/^FDS1\.([A-Za-z0-9_-]{1,6600})$/m.exec(issue.body.replaceAll('\r',''))
 if(!title||!payload)throw Error('Submit the unmodified Studio form')
 const decoded=JSON.parse(inflateSync(Buffer.from(payload[1],'base64url'),{maxOutputLength:64000}))
 if(decoded.request!==title[2]||decoded.brand?.name!==title[1])throw Error('Unmatched request')
 return checkPublic(decoded.brand)
}
export function readProfile(){
 const event=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH))
 if(process.env.GITHUB_EVENT_NAME==='issues')return fromIssue(event.issue)
 if(process.env.GITHUB_EVENT_NAME==='workflow_dispatch'){
  return validate({...JSON.parse(fs.readFileSync('tools/brand.example.json')),repo:''},{custom:true})
 }
 throw Error('Unsupported event')
}
if(process.argv[2]==='write')fs.writeFileSync('brand.json',JSON.stringify(readProfile()))
if(process.argv[2]==='check'){
 const profile=readProfile()
 fs.appendFileSync(process.env.GITHUB_OUTPUT,'package='+profile.id+'\nname='+profile.name+'\n')
}
