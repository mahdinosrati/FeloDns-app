import {expiryLabel} from './expiry.mjs'
import React,{useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {invoke} from '@tauri-apps/api/core'
import {listen} from '@tauri-apps/api/event'
import {getCurrentWindow} from '@tauri-apps/api/window'
import {probe,select} from './network.mjs'
import {Sheet,Scan,Flag,Percentage,profiles,titles,symbols} from './panels.jsx'
import {ChevronDown,Signal,Sun,Moon,Minus,X,Power,Globe,History,Settings,House,Copy,Send,UserRound,ArrowLeft,RefreshCw,LogOut,Eye,EyeOff} from 'lucide-react'
import b from '../brand.json'
import logo from './logo.png'
import './style.css'
import './enhancements.css'
const native=!!window.__TAURI_INTERNALS__,preview=!native&&location.search.includes('preview'),mobile=/android/i.test(navigator.userAgent)
const api=(op,data=null)=>invoke('action',{op,data})
const store=localStorage, read=k=>JSON.parse(store[k]||'{}'),save=(k,v)=>store[k]=JSON.stringify(v)
const timer=s=>[s/3600,s/60%60,s%60].map(n=>String(Math.floor(n)).padStart(2,'0')).join(':')
const demo={name:'Arman',ip:'192.0.2.1',country:'DE',limit_bytes:25e9,used_bytes:6.5e9,expires_at:Date.now()/1000+18*86400+60}
const state={account:preview?demo:null,on:preview,wanted:preview,busy:false,error:'',route:'',list:[],last:0,pings:preview?Array.from({length:50},(_,i)=>i===49?28:27+4*Math.sin(i*.74)+2*Math.cos(i*.32)+1.2*Math.sin(i*2.7)):[],since:preview?Date.now()-5021000:0,log:read('history'),prefs:{profile:preview?'smart':'daily',theme:b.theme||'dark',en:b.language==='en',...read('options')},version:'',message:''}
let redraw=()=>{},clear
function text(f,e){return state.prefs.en?e:f}
function notice(msg,system=false){
 state.message=msg;redraw();clearTimeout(clear);clear=setTimeout(()=>{state.message='';redraw()},4000)
 if(system&&state.prefs.notify!==false)api('notify',msg+(state.account&&quota(state.account).days!=null?' · '+expiryLabel(state.account.expires_at,state.prefs.en)+text(' تا انقضا',' left'):'')).catch(()=>{})
}
const errors={secret:['رمز ثبت اشتباه است','Incorrect secret'],invalid:['توکن معتبر نیست','Invalid token'],expired:['اشتراک منقضی شده','Subscription expired'],quota:['حجم تمام شده','Quota exhausted'],suspended:['اشتراک غیرفعال است','Subscription suspended'],conflict:['این IP قبلاً ثبت شده','IP already registered'],offline:['شبکه در دسترس نیست','Offline'],vpn:['مجوز VPN یا اتصال را بررسی کنید','Check VPN permission'],dns:['سرور DNS پاسخ نداد','DNS test failed'],service:['سرویس ویندوز را بررسی کنید','Check Windows service'],restore:['بازیابی DNS ناموفق بود','DNS restore failed'],login:['وارد حساب شوید','Sign in'],vault:['خطای ذخیره امن','Secure storage failed'],panel:['پاسخ نامعتبر پنل','Invalid panel response']}
const error=e=>text(...(errors[e]||errors.panel))
function quota(a){
 const total=a.limit_bytes,used=a.used_bytes||0
 const pct=total?100*used/total:a.percent
 const gb=n=>(n/1e9).toFixed(2).replace(/\.?0+$/,'')+' GB'
 const parts=a.traffic?.split('/')||[]
 return {left:total?gb(Math.max(0,total-used)):a.left?.match(/[\d.,]+\s*[KMGT]?B/i)?.[0]||'∞',total:total?gb(total):parts[1]||'∞',used:total||a.used_bytes!=null?gb(used):parts[0]||'—',pct:pct==null?null:Math.max(0,Math.min(100,Math.round(100-pct))),days:a.expires_at?Math.max(0,Math.floor((a.expires_at-Date.now()/1000)/86400)):null}
}
function warn(){
 let q=quota(state.account)
 for(const [k,low,msg] of [['time',q.days!=null&&q.days<=3,text('کمتر از سه روز تا انقضا','Subscription ends soon')],['quota',q.pct!=null&&q.pct<=10,text('حجم باقی‌مانده کم است','Low data balance')]]){
 if(low&&store[k]!==new Date().toDateString()){store[k]=new Date().toDateString();notice(msg,true)}
 }
}
function record(p){
 const s=state,now=Date.now(),day=new Date().toLocaleDateString('sv-SE')
 let r=s.log[day]??={seconds:0,count:0,sum:0}
 if(s.tick)r.seconds+=Math.min(60,(now-s.tick)/1000)
 s.tick=now
 if(p){r.count++;r.sum+=p;s.pings=[...s.pings.slice(-49),p]}
 for(let k of Object.keys(s.log).sort().slice(0,-7))delete s.log[k]
 save('history',s.log)
}
const measure=alt=>api('ping',alt)
async function refresh(){
 const s=state
 if(!s.on||s.probing)return
 s.probing=true;redraw()
 const stats=preview?[{ping:28},{ping:42}]:await probe(measure,2)
 if(s.on)s.stats=stats
 s.probing=false;redraw()
}
async function stop(){
 const s=state
 s.pendingStop=false;s.stats=null;s.wanted=false;s.busy=true;redraw()
 try{await api('stop');s.error=''}catch(e){s.error=error(e);notice(s.error,true)}
 if(s.on)record()
 Object.assign(s,{on:false,busy:false,since:0,tick:0,pings:[]});redraw()
}
async function connect(credentials){
 const s=state
 if(s.busy||!native||s.consent)return
 if(mobile&&!store.dnsConsent){
  const accepted=await new Promise(resolve=>{s.consent=resolve;redraw()})
  if(!accepted)return
  store.dnsConsent='yes'
 }
 s.busy=true;s.error='';s.wanted=true;redraw()
 try{
 const net=await api('network',s.prefs.adapter||'')
 s.list=net.names||[]
 if(!net.route)throw 'offline'
 s.account=await api(credentials?'login':'renew',credentials||null)
 if(s.pendingStop)return
 store.saved='yes';s.last=Date.now()
 const profile=s.prefs.profile
 const reselect=!net.active||net.route!==s.route||profile!==s.applied||s.misses>=3||s.alt||profile!=='daily'
 if(reselect){
  const stats=await probe(measure,profile==='daily'?1:3)
  s.stats=stats
  if(s.pendingStop)return
  if(stats.every(v=>v.ping==null))throw 'dns'
  const alt=select(profile,stats)
  if(!net.active||s.route!==net.route||alt!==(net.alternate??s.alt)){
   await api('start',{adapter:s.prefs.adapter||'',alternate:alt})
  }
  if(alt!==s.alt)s.pings=[]
  s.alt=alt;s.applied=profile
 }
 if(mobile)await api('status',{expires:s.account.expires_at||0,en:!!s.prefs.en,notify:s.prefs.notify!==false}).catch(()=>{})
 if(mobile){await new Promise(r=>setTimeout(r,700));if(!(await api('network')).active)throw 'vpn'}
 const p=await measure(!!s.alt)
 s.misses=0;if(!s.on){s.since=Date.now();notice(text('اتصال برقرار شد','Connected'),true)}
 s.on=true;s.route=net.route;record(p);warn()
 }catch(e){await failed(e)}
 finally{s.busy=false;redraw();if(s.pendingStop){s.pendingStop=false;await stop()}}
}
async function failed(e){
 const s=state,prior=s.on
 s.on=false;s.pings=[];s.tick=0;s.error=error(e)
 s.wanted=!!store.saved&&['offline','dns'].includes(e)&&s.prefs.retry!==false
 try{await api('stop')}catch{ s.error=error('restore') }
 if(prior||!s.wanted)notice(s.error,true)
}
async function monitor(){
 const s=state
 if(!native||s.busy||!s.wanted)return
 if(!s.on){if(Date.now()-(s.attempt||0)>15000){s.attempt=Date.now();await connect()}return}
 s.busy=true
 try{
 const net=await api('network',s.prefs.adapter||'')
 if(!net.active||net.route!==s.route||s.applied!==s.prefs.profile||Date.now()-s.last>180000){s.busy=false;return await connect()}
 record(await measure(!!s.alt));s.misses=0
 }catch(e){if((s.misses=(s.misses||0)+1)>=3){s.busy=false;return await connect()}}
 finally{s.busy=false;redraw();if(s.pendingStop){s.pendingStop=false;await stop()}}
}
function toggle(){if(state.busy){if(state.wanted)state.pendingStop=true;return}if(!state.busy){if(state.wanted)stop();else if(store.saved)connect();else page('login')}}
let page
function Wave({on,profile,open}){
 const ref=useRef()
 useEffect(()=>{
  const c=ref.current,ctx=c.getContext('2d')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let id
  function frame(time){
   const t=time*.00055
   const pixels=Math.max(1,Math.round(c.clientHeight*window.devicePixelRatio))
   if(c.width!==pixels)c.width=c.height=pixels
   ctx.setTransform(pixels/720,0,0,pixels/720,0,0)
   ctx.clearRect(0,0,720,720)
   ctx.lineWidth=Math.max(1.3,720/pixels*.78)
   ctx.strokeStyle=getComputedStyle(c).color
   for(let j=0;j<11;j++){
    ctx.beginPath()
    ctx.globalAlpha=.6-j*.025
    for(let n=0;n<=192;n++){
     const a=n*Math.PI/96,phase=t+j*.05
     const r=184+j*12+16*Math.sin(5*a+phase)+8*Math.sin(3*a-phase)+6*Math.cos(2*a+t)
     ctx.lineTo(360+r*Math.cos(a),360+r*Math.sin(a))
    }
    ctx.closePath();ctx.stroke()
   }
   if(!reduce.matches&&!document.hidden)id=requestAnimationFrame(frame)
  }
  function resume(){cancelAnimationFrame(id);frame(performance.now())}
  reduce.addEventListener('change',resume)
  document.addEventListener('visibilitychange',resume)
  resume()
  return()=>{cancelAnimationFrame(id);reduce.removeEventListener('change',resume);document.removeEventListener('visibilitychange',resume)}
 },[])
 const idx=Math.max(0,profiles.indexOf(profile)),Icon=symbols[idx]
 return <div className={'wave'+(on?' connected':'')}><canvas aria-hidden="true" width="720" height="720" ref={ref}/><button className="power" onClick={toggle} aria-label="Power" aria-pressed={on}><Power/></button><button className="profile" dir="rtl" onClick={open}><ChevronDown/>{text(...titles[idx])}<Icon/></button></div>
}
function Chart({values}){
 const ref=useRef(),last=useRef([]),[point,hover]=useState(null)
 useEffect(()=>{
  const line=ref.current,area=line.previousElementSibling
  const samples=Array.from({length:50},(_,i)=>values[Math.max(0,values.length-50+i)]||0)
  const scale=Math.max(...samples,1)
  const next=samples.map(v=>values.length?54-v*38/scale:56)
  const from=last.current.length?last.current:next
  const start=performance.now()
  let id
  function draw(now){
   const p=matchMedia('(prefers-reduced-motion: reduce)').matches?1:1-Math.pow(1-Math.min(1,(now-start)/650),3)
   const ys=next.map((y,i)=>from[i]+(y-from[i])*p)
   last.current=ys
   let d='M0 '+ys[0]
   for(let i=1;i<50;i++){
    const x=i*10
    d+=' C'+[x-5,ys[i-1],x-5,ys[i],x,ys[i]].join(' ')
   }
   line.setAttribute('d',d);area.setAttribute('d',d+' V64 H0Z')
   if(p<1)id=requestAnimationFrame(draw)
  }
  draw(start)
  return()=>cancelAnimationFrame(id)
 },[values])
 function inspect(e){
  const rect=e.currentTarget.getBoundingClientRect()
  const idx=Math.round(49*(e.clientX-rect.left)/rect.width)
  hover(Math.max(50-values.length,Math.min(49,idx)))
 }
 return <div className="graph" dir="ltr" onPointerMove={inspect} onPointerDown={inspect} onPointerLeave={()=>hover(null)}>
 {point!=null&&values.length>0&&<output style={{left:(point*100/49)+'%'}}>{values[Math.max(0,values.length-50+point)]} ms</output>}
 <svg viewBox="0 0 490 64" preserveAspectRatio="none" className="chart" aria-hidden="true"><defs><linearGradient id="fade" x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".18"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs><path fill="url(#fade)"/><path ref={ref} stroke="currentColor" strokeWidth="1.25" vectorEffect="non-scaling-stroke" fill="none"/></svg></div>
}

function App(){
 const [sheet,setSheet]=useState('')
 const [,draw]=useState(0),[tab,setTab]=useState('home'),[visible,show]=useState(false)
 const s=state,p=s.prefs,a=s.account||{},q=quota(a),en=p.en,L=text
 page=setTab;redraw=()=>draw(n=>n+1)
 const theme=p.theme||'dark',light=theme==='light'||theme==='auto'&&matchMedia('(prefers-color-scheme:light)').matches
 function option(k,v){
  p[k]=v;save('options',p);redraw()
  if(mobile&&s.on&&['en','notify'].includes(k))api('status',{expires:a.expires_at||0,en:!!p.en,notify:p.notify!==false}).catch(()=>{})
 }
 async function check(manual){
 if(!b.repo)return
 try{const tag=await api('update');if(tag.replace(/^v/,'').localeCompare('3.2.1','en',{numeric:true})>0){s.version=tag;notice(L('نسخه جدید منتشر شد','Update available'),true)}else if(manual)notice(L('نسخه به‌روز است','Up to date'))}catch{if(manual)notice(L('بررسی ناموفق بود','Check failed'))}
 }
 useEffect(()=>{
 if(preview)option('theme',location.search.includes('light')?'light':'dark')
 if(!native)return
 const clock=setInterval(redraw,1000),poll=setInterval(monitor,3500),updates=setInterval(()=>check(false),43200000)
 let checking=false
 async function widget(){
  if(!mobile||checking||s.busy)return
  checking=true
  try{
   if((await api('widget')).toggle){
    const net=await api('network','')
    if(net.active||s.wanted)await stop()
    else toggle()
    return true
   }
  }catch{}finally{checking=false}
 }
 const foreground=()=>{if(!document.hidden)widget()}
 document.addEventListener('visibilitychange',foreground)
 window.addEventListener('focus',foreground)
 const taps=mobile?setInterval(()=>{if(!document.hidden)widget()},2000):null
 const unlisten=listen('toggle',toggle)
 check(false)
 widget().then(async handled=>{
  if(handled)return
  const v=await api('network','').catch(()=>({}))
  s.list=v.names||[]
  if(store.saved&&(p.auto||mobile&&v.active))connect()
 })
 return()=>{document.removeEventListener('visibilitychange',foreground);window.removeEventListener('focus',foreground);clearInterval(taps);clearInterval(clock);clearInterval(poll);clearInterval(updates);unlisten.then(f=>f())}
 },[])
 const decide=ok=>{const done=s.consent;s.consent=null;redraw();done(ok)}
 const copy=async v=>{try{await navigator.clipboard.writeText(v);notice(L('کپی شد','Copied'))}catch{notice(v)}}
 const link=k=>native?api(k):window.open(b[k],'_blank','noopener')
 const status=s.on?L('متصل هستید','Connected'):s.busy?L('در حال اتصال','Connecting'):s.wanted?L('تلاش مجدد','Reconnecting'):L('اتصال قطع است','Disconnected')
 const choose=profile=>{
  option('profile',profile);setSheet('')
  if(s.on&&!s.busy&&native)connect()
 }
 const latency=s.pings.at(-1),quality=!s.on?'idle':s.misses||latency>150?'poor':latency>70?'fair':'good'
 return <main data-quality={quality} lang={en?"en":"fa"} className={light?'light':'dark'} style={{'--accent':p.accent||b.accent}} dir={en?'ltr':'rtl'}>
 <header dir="ltr" data-tauri-drag-region><img src={logo}/><strong>{b.name}</strong><small>3.2.1</small><span className="grow" data-tauri-drag-region/>
 <button onClick={()=>option('en',!en)}>{en?'FA':'EN'}</button><i/><button aria-label={L("تغییر تم","Toggle theme")} onClick={()=>option('theme',light?'dark':'light')}>{light?<Moon/>:<Sun/>}</button>
 <button aria-label={L("انتقال به سینی سیستم","Hide to tray")} className="desktop" onClick={()=>native&&getCurrentWindow().hide()}><Minus/></button><button aria-label={L("بستن","Close")} className="desktop" onClick={()=>native&&getCurrentWindow().close()}><X/></button></header>
 {tab==='home'?<section>
 <div className="hero"><Wave on={s.on} profile={p.profile} open={()=>setSheet("profiles")}/><div className="status">
 <button className="user" onClick={()=>page(store.saved||preview?'settings':'login')}><UserRound/>{a.name||L(store.saved?'حساب من':'ورود به حساب',store.saved?'Account':'Sign in')}</button>
 <h1><em className={s.on?'online':''}/>{status}</h1>
 <div className="time">{s.on?timer((Date.now()-s.since)/1000):'00:00:00'}</div>
 {s.error&&<small>{s.error}</small>}
</div>
 <div className="addresses" dir="ltr">
 {[[s.on&&s.alt?b.backup:b.dns,'DNS'],[a.ip,'IP']].map(([value,label])=><button key={label} disabled={!value} onClick={()=>copy(value)} aria-label={L('کپی ','Copy ')+label}><span>{label}</span><b>{label==='IP'&&<Flag account={a}/>}{value||'—'}</b><Copy/></button>)}
 </div></div>
 <div className="card" dir="ltr">
 <div className="ping" role="button" tabIndex={0} onClick={()=>setSheet('health')} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSheet('health')}}} aria-label={L('وضعیت شبکه','Network health')}><div className="row">{L('پینگ زنده','Live ping')}<Signal aria-label={quality} className="quality"/></div>
 <div className="metric">{s.pings.at(-1)?.toFixed(0)||'—'} <small>ms</small></div>
 <Chart values={s.pings}/></div>
 <div className="quota"><div>{L('حجم باقی‌مانده','Data left')}</div>
 <div className="metric">{s.account?(/GB$/i.test(q.total.trim())?q.left.replace(/\s*GB$/i,''):q.left)+' / '+q.total.trim().replace(/\s*GB$/i,''):'—'}{s.account&&/GB$/i.test(q.total.trim())&&<small> GB</small>}</div>
 <Percentage pct={q.pct}/>
 <small dir={en?'ltr':'rtl'}>{!s.account?'—':<><bdi>{expiryLabel(a.expires_at,en)}</bdi>{q.days>0&&L(' تا انقضا',' left')}</>}</small>
 </div></div>

 </section>:<article key={tab}><button onClick={()=>page('home')}><ArrowLeft className="back"/>{L('خانه','Home')}</button>
 {tab==='login'?<form onSubmit={async e=>{e.preventDefault();const f=new FormData(e.target);await connect(Object.fromEntries(f));if(s.on)page('home')}}>
 <h2>{L('ورود به حساب','Sign in')}</h2><Scan L={L} notice={notice}/><input name="token" dir="ltr" required placeholder={L('لینک اشتراک یا توکن','Token or subscription URL')}/><div className="field"><input name="secret" dir="ltr" required type={visible?'text':'password'} placeholder={L('رمز ثبت','Registration secret')}/><button type="button" aria-label={L("نمایش یا پنهان کردن رمز","Toggle password visibility")} onClick={()=>show(!visible)}>{visible?<EyeOff/>:<Eye/>}</button></div><small>{L('اطلاعات ورود به‌صورت رمزگذاری‌شده روی دستگاه ذخیره می‌شود.','Credentials are encrypted on this device.')}</small><button className="primary" disabled={s.busy}>{L('ورود و اتصال','Sign in and connect')}</button>{s.error}</form>:tab==='history'?<><h2>{L('تاریخچه هفت روز اخیر','Last seven days')}</h2><div className="row">{L('تاریخ','Date')}<span>{L('زمان استفاده','Duration')}</span>{L('میانگین پینگ','Average ping')}</div>{Object.entries(s.log).sort().reverse().map(([day,r])=><div key={day} className="row">{day}<b>{timer(r.seconds)}</b>{r.count?Math.round(r.sum/r.count):'—'} ms</div>)}</>:<>
 <h2>{L('تنظیمات','Settings')}</h2>{s.account&&<div className="row">{L('حجم مصرف‌شده','Data used')}<bdi>{q.used}</bdi></div>}
 <div className="row">{L('ظاهر','Theme')}<select value={theme} onChange={e=>option('theme',e.target.value)}><option value="dark">{L('تیره','Dark')}</option><option value="light">{L('روشن','Light')}</option><option value="auto">{L('سیستم','System')}</option></select></div>
 <div className="row">{L('رنگ اصلی','Accent')}<span><input aria-label="Accent" type="color" value={p.accent||b.accent} onChange={e=>option('accent',e.target.value)}/><button onClick={()=>option('accent',b.accent)}>{L('پیش‌فرض','Reset')}</button></span></div>
 {mobile?<div className="row"><button onClick={()=>api('vpnSettings').catch(()=>notice(L('تنظیمات VPN را باز کنید','Open VPN settings')))}>{L('اتصال هنگام روشن شدن · VPN همیشه فعال','At boot · Always-on VPN')}</button></div>:
 <label className="row">{L('اجرا و اتصال هنگام ورود به ویندوز','Start and connect at Windows sign-in')}<input type="checkbox" checked={!!p.startup} onChange={async e=>{
  const checked=e.target.checked
  try{await api('startup',checked);option('startup',checked);option('auto',checked)}catch{notice(error('service'))}
 }}/></label>}
 {!mobile&&<div className="row">{L('شبکه','Network')}<select disabled={s.wanted} value={p.adapter||''} onChange={e=>option('adapter',e.target.value)}><option value="">{L('خودکار','Automatic')}</option>{s.list.map(v=><option key={v}>{v}</option>)}</select></div>}
 {[['retry',L('اتصال مجدد خودکار','Reconnect'),true],['auto',L('اتصال هنگام اجرا','Connect on launch'),false],['notify',L('اعلان‌ها','Notifications'),true]].map(([k,label,d])=><label className="row" key={k}>{label}<input type="checkbox" disabled={k==='auto'&&p.startup} checked={p[k]??d} onChange={e=>option(k,e.target.checked)}/></label>)}
 <div className="row">{b.repo&&<button onClick={()=>s.version?api('release').catch(()=>notice(L('خطای دریافت','Update failed'))):check(true)}><RefreshCw/>{s.version||L('بررسی به‌روزرسانی','Check updates')}</button>}{b.telegram&&<button onClick={()=>link('telegram')}><Send/>Telegram</button>}<button onClick={()=>link('site')}><Globe/>{L('وب‌سایت','Website')}</button></div>
 <div className="row"><button onClick={()=>copy(b.backup)}><Copy/>{b.backup}</button>{store.saved?<button disabled={s.busy} onClick={async()=>{await stop();await api('forget');delete store.saved;delete store.history;s.log={};s.account=null;page('home')}}><LogOut/>{L('خروج از حساب','Sign out')}</button>:<button onClick={()=>page('login')}>{L('ورود','Sign in')}</button>}</div>
 </>}</article>}
 <footer dir="ltr"><button className="desktop" aria-label={L("وب‌سایت","Website")} onClick={()=>link('site')}><Globe/></button>{b.telegram&&<button className="desktop" aria-label="Telegram" onClick={()=>link('telegram')}><Send/></button>}<span className="grow desktop"/>
 {['settings','history','home'].map((k,i)=><button key={k} className={(i===2?'phone ':'')+(tab===k?'active':'')} onClick={()=>page(k)}>{[<Settings/>,<History/>,<House/>][i]}{[L('تنظیمات','Settings'),L('تاریخچه','History'),L('خانه','Home')][i]}</button>)}</footer>
{sheet&&<Sheet kind={sheet} close={()=>setSheet('')} L={L} s={s} choose={choose} refresh={refresh} Chart={Chart} api={api}/>}
{s.consent&&<div className="consent"><div role="dialog" aria-modal="true" aria-labelledby="purpose">
 <h2 id="purpose">{L('اتصال DNS و حریم خصوصی','DNS and privacy')}</h2>
 <p>{L('برای ثبت IP عمومی و بررسی اشتراک، اطلاعات ورود به پنل زیر ارسال می‌شود.','Your sign-in details go to this panel to register your public IP and check your subscription.')}</p>
 <bdi>{new URL(b.panel).host}</bdi>
 <p>{L('برنامه از VPN محلی اندروید فقط برای هدایت درخواست‌های DNS استفاده می‌کند. نام دامنه‌ها با DNS معمولی و بدون رمزگذاری به سرور اصلی یا جایگزین ارسال می‌شود. سایر ترافیک اینترنت از این مسیر عبور نمی‌کند.','The local Android VPN forwards only DNS queries. Domain names are sent over unencrypted DNS to the primary or backup resolver. Other internet traffic is not routed through this VPN.')}</p>
 <bdi>{b.dns} · {b.backup}</bdi>
 <button className="primary" onClick={()=>decide(true)}>{L('موافقم و ادامه می‌دهم','Agree and continue')}</button>
 <button onClick={()=>decide(false)}>{L('انصراف','Cancel')}</button>
 </div></div>}

 {s.message&&<aside>{s.message}</aside>}</main>
}
createRoot(document.getElementById('root')).render(<App/>)

import "./enhancements.css"
