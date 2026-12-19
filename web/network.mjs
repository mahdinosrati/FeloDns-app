export function jitter(samples){
 if(samples.length<2)return null
 return Math.round(samples.slice(1).reduce((sum,v,i)=>sum+Math.abs(v-samples[i]),0)/(samples.length-1))
}
export function summary(series){
 const ok=series.filter(Number.isFinite)
 return {ping:ok.length?Math.round(ok.reduce((s,n)=>s+n,0)/ok.length):null,jitter:jitter(ok),misses:series.length-ok.length}
}
export function select(profile,stats){
 function score(s){
  if(s.ping==null)return Infinity
  return s.misses*5000+(profile==='daily'?0:s.ping)+(profile==='game'?4*(s.jitter??0):0)
 }
 return score(stats[1])<score(stats[0])
}
export async function probe(ping,count=3){
 return Promise.all([false,true].map(async alt=>{
  const series=[]
  for(let n=0;n<count;n++){
   try{series.push(await ping(alt))}catch{series.push(null);break}
  }
  return summary(series)
 }))
}
export function country(buf,ip){
 const parts=ip?.split('.')||[]
 if(parts.length!==4||!parts.every(x=>/^\d{1,3}$/.test(x)&&+x<256))return ''
 const key=parts.reduce((n,x)=>n*256+Number(x),0)
 let lo=0,hi=Math.floor(buf.byteLength/10)-1
 while(lo<=hi){
  const mid=(lo+hi)>>1,offset=mid*10
  if(key<buf.getUint32(offset))hi=mid-1
  else if(key>buf.getUint32(offset+4))lo=mid+1
  else return String.fromCharCode(buf.getUint8(offset+8),buf.getUint8(offset+9))
 }
 return ''
}
export function qrFields(raw,panel){
 let token=raw.trim(),secret=''
 if(token.startsWith('{')){
  const obj=JSON.parse(token)
  token=obj.token
  secret=obj.secret??''
 }
 if(typeof token!=='string'||typeof secret!=='string'||secret.length>1024)throw Error()
 if(token.startsWith('https://')){
  const url=new URL(token)
  if(url.origin!==new URL(panel).origin||url.username||url.password)throw Error()
  token=url.pathname.split('/').filter(Boolean).at(-1)
  secret=url.searchParams.get('secret')||secret
 }
 if(!token||!/^[a-zA-Z0-9_-]{1,256}$/.test(token))throw Error()
 return {token,secret}
}
