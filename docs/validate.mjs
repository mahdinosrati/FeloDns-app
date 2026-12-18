export function validate(b){
 const fields={name:/^[A-Za-z][A-Za-z0-9]{2,30}$/,id:/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){2,5}$/,repo:/^[\w-]+\/[\w.-]+$/,protocol:/^(hyperdns|session)$/,accent:/^#[0-9a-fA-F]{6}$/,panel:/^https:\/\/[a-zA-Z0-9.-]+(:\d+)?(\/[\w.-]+)*$/,site:/^https:\/\/[a-zA-Z0-9.-]+(:\d+)?(\/[\w.-]+)*$/,telegram:/^https:\/\/t\.me\/[A-Za-z0-9_]+$/,dns:/^\d+(\.\d+){3}$/,backup:/^\d+(\.\d+){3}$/}
 for(let k in fields)if(typeof b[k]!=='string'||!fields[k].test(b[k])||b[k].length>256)throw Error(k)
 for(let k of ['dns','backup'])if(b[k].split('.').some(n=>+n>255||String(+n)!==n)||b[k].startsWith('0.'))throw Error(k)
 for(let k of ['panel','site'])new URL(b[k])
 if(b.name.toLowerCase()==='felodns'&&b.id!=='ir.felodns.client'||b.name!=='FeloDns'&&b.id==='ir.felodns.client')throw Error('name & id')
 if(b.logo&&(!/^data:image\/png;base64,[\w+/=]+$/.test(b.logo)||b.logo.length>350000))throw Error('PNG')
 for(let k in b)if(!Object.hasOwn(fields,k)&&k!=='logo')throw Error(k)
 return b
}
