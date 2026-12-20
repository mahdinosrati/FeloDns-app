const required=['name','id','accent','panel','protocol','dns','backup','site','telegram','repo']
const optional=['logo','language','theme']
const reserved=/^(con|prn|aux|nul|com\d|lpt\d)$/i
const keywords=new Set('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null'.split(' '))
function ipv4(s){
 const parts=s.split('.')
 return parts.length===4 && parts.every(n=>/^(0|[1-9]\d{0,2})$/.test(n)&&+n<256) && +parts[0]>0 && +parts[0]<224 && parts[0]!=='127'
}
function endpoint(s){
 if(!/^https:\/\/[a-z0-9.-]+(:[1-9]\d{0,4})?(\/[\w.-]+)*$/i.test(s))return false
 try{
  const u=new URL(s)
  const host=s.split('/')[2].split(':')[0].toLowerCase()
  if(host!==u.hostname||!host.includes('.')||s.split('/').some(v=>v==='.'||v==='..'))return false
  return host.split('.').every(part=>/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(part))
 }catch{return false}
}
export function validate(b,{custom=false}={}){
 function check(ok,key){if(!ok)throw Error(key)}
 check(b&&typeof b==='object'&&!Array.isArray(b),'JSON')
 for(const k of Object.keys(b))check(required.includes(k)||optional.includes(k),'JSON')
 for(const k of required)check(typeof b[k]==='string'&&b[k].length<=256,k)
 check(/^[A-Za-z][A-Za-z0-9]{2,30}$/.test(b.name)&&!reserved.test(b.name),'name')
 check(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){2,5}$/.test(b.id)&&b.id.length<=150&&!b.id.split('.').some(p=>keywords.has(p)),'id')
 check(/^#[a-f0-9]{6}$/i.test(b.accent),'accent')
 check(['session','hyperdns'].includes(b.protocol),'protocol')
 for(const k of ['panel','site'])check(endpoint(b[k]),k)
 for(const k of ['dns','backup'])check(ipv4(b[k]),k)
 check(b.telegram===''||/^https:\/\/t\.me\/[A-Za-z0-9_]+$/.test(b.telegram),'telegram')
 check(b.repo===''||/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?\/[a-z0-9_.-]{1,100}$/i.test(b.repo)&&!['.','..'].includes(b.repo.split('/')[1]),'repo')
 const stock=b.id==='ir.felodns.client'&&b.name==='FeloDns'&&b.repo.toLowerCase()==='mahdinosrati/felodns-app'
 if(custom||!stock){
  check(b.name.toLowerCase()!=='felodns','name')
  check(b.id!=='ir.felodns.client','id')
  check(b.repo.toLowerCase()!=='mahdinosrati/felodns-app','repo')
 }
 if('language' in b)check(['fa','en'].includes(b.language),'language')
 if('theme' in b)check(['dark','light','auto'].includes(b.theme),'theme')
 if('logo' in b){
  check(typeof b.logo==='string'&&b.logo.length<=350000&&/^data:image\/png;base64,[\w+/]+={0,2}$/.test(b.logo),'logo')
  try{
   const bytes=Uint8Array.from(atob(b.logo.slice(22)),c=>c.charCodeAt(0))
   const view=new DataView(bytes.buffer),size=view.getUint32(16)
   check(view.getUint32(0)===0x89504e47&&view.getUint32(4)===0x0d0a1a0a&&view.getUint32(12)===0x49484452&&size>0&&size<=1024&&size===view.getUint32(20),'logo')
  }catch{throw Error('logo')}
 }
 return b
}
