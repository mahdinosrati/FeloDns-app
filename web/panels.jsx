import React,{useEffect,useRef,useState} from 'react'
import {Sparkles,Gamepad2,Globe,X,Check,QrCode,RefreshCw} from 'lucide-react'
import {country,jitter,qrFields} from './network.mjs'
import b from '../brand.json'
export const profiles=['smart','game','daily']
export const symbols=[Sparkles,Gamepad2,Globe]
export const titles=[['هوشمند','Smart'],['گیمینگ','Gaming'],['روزمره','Everyday']]
const subtitles=[['انتخاب سریع‌ترین سرور','Fastest responding DNS'],['اولویت با پایداری','Prefer stable DNS'],['اولویت با سرور اصلی','Prefer primary DNS']]
let db
export function Flag({account}){
 const [img,set]=useState(null)
 useEffect(()=>{
  let alive=true
  set(null)
  async function load(){
   if(!account.ip)return
   const flags=await import('country-flag-icons/string/3x2')
   db??=fetch('/ipv4.bin').then(r=>r.arrayBuffer()).then(v=>new DataView(v))
   const code=account.country||country(await db,account.ip)
   if(alive&&/^[A-Z]{2}$/.test(code)&&flags[code])set({code,url:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(flags[code])})
  }
  load().catch(()=>{})
  return ()=>{alive=false}
 },[account.ip,account.country])
 return img?<img className="flag" alt={img.code} title={img.code} src={img.url}/>:null
}
export function Scan({L,notice}){
 const input=useRef()
 async function scan(e){
  const file=e.target.files[0],form=e.target.form
  e.target.value=''
  if(!file)return
  let image
  try{
   if(file.size>15000000)throw Error()
   image=await createImageBitmap(file)
   const canvas=document.createElement('canvas'),k=Math.min(1,1600/Math.max(image.width,image.height))
   const w=canvas.width=Math.round(k*image.width),h=canvas.height=Math.round(k*image.height)
   const ctx=canvas.getContext('2d')
   ctx.drawImage(image,0,0,w,h)
   const decode=(await import('jsqr')).default
   const fields=qrFields(decode(ctx.getImageData(0,0,w,h).data,w,h).data,b.panel)
   for(const name in fields)form.elements.namedItem(name).value=fields[name]
   form.elements.namedItem('secret').focus()
   notice(L('کد خوانده شد. ورود را تأیید کنید.','QR read. Confirm to sign in.'))
  }catch{notice(L('تصویر QR اشتراک معتبر نیست','Invalid subscription QR image'))}
  finally{image?.close()}
 }
 return <><input type="file" hidden accept="image/*" ref={input} onChange={scan}/><button type="button" onClick={()=>input.current.click()}><QrCode/>{L('ورود با تصویر QR','Sign in with QR image')}</button></>
}
export function Percentage({pct}){
 const [display,set]=useState(0),last=useRef(0)
 useEffect(()=>{
  if(pct==null)return
  const from=last.current,start=performance.now()
  let id
  function move(now){
   const t=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,(now-start)/650)
   last.current=Math.round(from+(pct-from)*(1-(1-t)**3))
   set(last.current)
   if(t<1)id=requestAnimationFrame(move)
  }
  move(start)
  return ()=>cancelAnimationFrame(id)
 },[pct])
 return <div className="meter"><div className="bar"><div style={{width:(pct??0)+'%'}}/></div>{pct==null?'—':display+'%'}</div>
}
export function Sheet({kind,close,L,s,choose,refresh,Chart,api}){
 const ref=useRef()
 const [test,setTest]=useState(null)
 useEffect(()=>{
  const dialog=ref.current
  dialog.showModal()
  if(kind==='health')refresh()
  return ()=>dialog.close()
 },[kind])
 const metric=n=>n==null?'—':n+' ms'
 async function check(){
  setTest('busy')
  try{setTest(await api('leak',!!s.alt))}catch{setTest('unknown')}
 }
 return <dialog className="sheet" ref={ref} aria-labelledby="sheetTitle" onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
 <div className="sheetBody">
 <div className="row"><h2 id="sheetTitle">{kind==='profiles'?L('پروفایل اتصال','Connection profile'):L('وضعیت شبکه','Network health')}</h2>
 <button onClick={close} aria-label={L('بستن','Close')}><X/></button></div>
 {kind==='profiles'?<>
 {profiles.map((key,i)=>{
  const Icon=symbols[i],selected=key===(s.prefs.profile||'daily')
  return <button key={key} className="choice" aria-pressed={selected} onClick={()=>choose(key)}>
   <Icon/><div>{L(...titles[i])}<small>{L(...subtitles[i])}</small></div>{selected&&<Check/>}
  </button>
 })}
 <small>{L('حالت هوشمند و گیمینگ ممکن است سرور جایگزین را انتخاب کنند.','Smart and Gaming may prefer the backup resolver.')} <bdi>{b.backup}</bdi></small>
 </>:<>
 <div className="pair" dir="ltr"><div>Ping<b>{metric(s.pings.at(-1))}</b></div><div>Jitter<b>{metric(jitter(s.pings.slice(-20)))}</b></div></div>
 <Chart values={s.pings}/>
 {[b.dns,b.backup].map((ip,i)=>{
  const result=s.stats?.[i]
  return <div className="server row" key={i} dir="ltr"><span><em className={result?.ping!=null?'online':''}/>{ip}{s.on&&i===Number(!!s.alt)&&<Check size={15}/>}</span>{s.probing?'…':result?result.ping==null?L('بدون پاسخ','No reply'):metric(result.ping):'—'}</div>
 })}
 <div className="row"><button onClick={refresh} disabled={!s.on||s.probing}><RefreshCw/>{L('بررسی مجدد','Refresh')}</button>
 <button className="test" disabled={!s.on||test==='busy'} onClick={check}>{L('تست نشت DNS','DNS leak test')}</button></div>
 <small>{!s.on?L('ابتدا متصل شوید','Connect first'):test==='busy'?'…':test==='unknown'?L('نتیجه نامشخص','Inconclusive'):test?test.matched?L('مسیرهای بررسی‌شده یکسان‌اند','Sampled paths agree'):L('مسیر متفاوت است؛ نیاز به بررسی','Different path, investigate'):L('مقایسهٔ مسیر سیستم و DNS با درخواست به Akamai','Compare system and direct DNS using Akamai')}</small>
 {test?.system&&<small dir="ltr">System · {test.system.join(', ')}<br/>DNS · {test.direct.join(', ')}</small>}
 </>}
 </div></dialog>
}
