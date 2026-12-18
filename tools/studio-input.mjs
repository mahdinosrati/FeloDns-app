import fs from 'node:fs'
import {validate} from '../docs/validate.mjs'

// Read the event as data. Never interpolate user input into a shell script.
const {inputs}=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'))
if(inputs?.profile){
 if(String(inputs.example)==='true')throw Error('Choose either a Studio profile or the example')
 const b=validate(JSON.parse(inputs.profile),{custom:true})
 fs.writeFileSync('brand.json',JSON.stringify(b))
}
