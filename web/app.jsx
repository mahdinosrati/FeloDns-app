import {expiryLabel} from './expiry.mjs'
import React,{useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {invoke} from '@tauri-apps/api/core'
import {listen} from '@tauri-apps/api/event'
import {getCurrentWindow} from '@tauri-apps/api/window'
import {Sun,Moon,Minus,X,Power,Activity,History,Settings,House,Layers,CalendarDays,Copy,Send,ArrowUpRight,UserRound,ArrowLeft,RefreshCw,LogOut,Eye,EyeOff} from 'lucide-react'
import b from '../brand.json'
import logo from './logo.png'
import './style.css'
const native=!!window.__TAURI_INTERNALS__,preview=!native&&location.search.includes('preview'),mobile=/android/i.test(navigator.userAgent)
const api=(op,data=null)=>invoke('action',{op,data})
const store=localStorage, read=k=>JSON.parse(store[k]||'{}'),save=(k,v)=>store[k]=JSON.stringify(v)
const timer=s=>[s/3600,s/60%60,s%60].map(n=>String(Math.floor(n)).padStart(2,'0')).join(':')
const demo={name:'Arman',ip:'192.0.2.1',limit_bytes:25e9,used_bytes:6.5e9,expires_at:Date.now()/1000+18*86400}
const state={account:preview?demo:null,on:preview,wanted:preview,busy:false,error:'',route:'',list:[],last:0,pings:preview?Array.from({length:45},(_,i)=>28+8*Math.sin(i/2)+5*Math.sin(i*1.7)):[],since:preview?Date.now()-5011000:0,log:read('history'),prefs:read('options'),version:'',message:''}
let redraw=()=>{},clear
function text(f,e){return state.prefs.en?e:f}
function notice(msg,system=false){
 state.message=msg;redraw();clearTimeout(clear);clear=setTimeout(()=>{state.message='';redraw()},4000)
 if(system&&state.prefs.notify!==false)api('notify',msg).catch(()=>{})
}
const errors={secret:['رمز ثبت اشتباه است','Incorrect secret'],invalid:['توکن معتبر نیست','Invalid token'],expired:['اشتراک منقضی شده','Subscription expired'],quota:['حجم تمام شده','Quota exhausted'],suspended:['اشتراک غیرفعال است','Subscription suspended'],conflict:['این IP قبلاً ثبت شده','IP already registered'],offline:['شبکه در دسترس نیست','Offline'],vpn:['مجوز VPN یا اتصال را بررسی کنید','Check VPN permission'],dns:['سرور DNS پاسخ نداد','DNS test failed'],service:['سرویس ویندوز را بررسی کنید','Check Windows service'],restore:['بازیابی DNS ناموفق بود','DNS restore failed'],login:['وارد حساب شوید','Sign in'],vault:['خطای ذخیره امن','Secure storage failed'],panel:['پاسخ نامعتبر پنل','Invalid panel response']}
const error=e=>text(...(errors[e]||errors.panel))
function quota(a){
 const total=a.limit_bytes,used=a.used_bytes||0
 const pct=total?100*used/total:a.percent
 const gb=n=>(n/1e9).toFixed(2).replace(/\.?0+$/,'')+' GB'
 const parts=a.traffic?.split('/')||[]
 return {left:total?gb(Math.max(0,total-used)):a.left?.match(/[\d.,]+\s*[KMGT]?B/i)?.[0]||'∞',total:total?gb(total):parts[1]||'∞',used:total||a.used_bytes!=null?gb(used):parts[0]||'—',pct:pct==null?null:Math.max(0,Math.min(100,Math.round(100-pct))),days:a.expires_at?Math.max(0,Math.ceil((a.expires_at-Date.now()/1000)/86400)):null}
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
async function stop(){
 const s=state
 s.wanted=false;s.busy=true;redraw()
 try{await api('stop');s.error=''}catch(e){s.error=error(e);notice(s.error,true)}
 if(s.on)record()
 Object.assign(s,{on:false,busy:false,since:0,tick:0,pings:[]});redraw()
}
async function connect(credentials){
 const s=state
 if(s.busy||!native)return
 s.busy=true;s.error='';s.wanted=true;redraw()
 try{
 const net=await api('network',s.prefs.adapter||'')
 s.list=net.names||[]
 if(!net.route)throw 'offline'
 s.account=await api(credentials?'login':'renew',credentials||null)
 store.saved='yes';s.last=Date.now()
 if(!net.active||s.route!==net.route)await api('start',s.prefs.adapter||'')
 if(mobile){await new Promise(r=>setTimeout(r,700));if(!(await api('network')).active)throw 'vpn'}
 const p=await api('ping')
 s.misses=0;if(!s.on){s.since=Date.now();notice(text('اتصال برقرار شد','Connected'),true)}
 s.on=true;s.route=net.route;record(p);warn()
 }catch(e){await failed(e)}
 finally{s.busy=false;redraw();if(s.pendingStop){s.pendingStop=false;await stop()}}
}
async function failed(e){
 const s=state,prior=s.on
 s.on=false;s.tick=0;s.error=error(e)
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
 if(!net.active||net.route!==s.route||Date.now()-s.last>180000){s.busy=false;return connect()}
 record(await api('ping'));s.misses=0
 }catch(e){if((s.misses=(s.misses||0)+1)>=3){await failed(e);s.misses=0}}
 finally{s.busy=false;redraw();if(s.pendingStop){s.pendingStop=false;await stop()}}
}
function toggle(){if(state.busy){if(state.on)state.pendingStop=true;return}if(!state.busy){if(state.wanted)stop();else if(store.saved)connect();else page('login')}}
let page
function Wave({on}){
 const ref=useRef()
 useEffect(()=>{
 const c=ref.current,ctx=c.getContext('2d')
 let id,last=-100
 function frame(t){
 id=requestAnimationFrame(frame);if(t-last<33||document.hidden)return;last=t
 ctx.clearRect(0,0,600,600)
 let gradient=ctx.createLinearGradient(80,450,500,130)
 gradient.addColorStop(0,'#8051ff');gradient.addColorStop(.52,b.accent);gradient.addColorStop(1,'#00dcff')
 ctx.strokeStyle=gradient;ctx.globalAlpha=on?.44:.26;ctx.lineWidth=1.5
 for(let j=0;j<29;j++){
 ctx.beginPath()
 for(let n=0;n<=200;n++){
 const a=n*Math.PI/100,k=j/29,r=209+20*Math.sin(a*4+t*.001+k*4)+13*Math.cos(a*7-t*.0007+k*3)+8*Math.sin(2*a+k*7+t*.001)
 ctx.lineTo(300+r*Math.cos(a),300+r*Math.sin(a))
 }ctx.stroke()
 }}
 frame(0);return()=>cancelAnimationFrame(id)
 },[on])
 return <div className="wave"><canvas width="600" height="600" ref={ref}/><button className="power" onClick={toggle} aria-label="Power"><Power/></button></div>
}
function Chart({values}){
 const max=Math.max(...values,1)*1.15,min=Math.min(...values,0)
 const pts=values.map((p,i)=>[i*300/Math.max(1,values.length-1),66-60*(p-min)/(max-min)])
 let d='M0 66'
 if(pts.length){d='M'+pts[0].join(' ');pts.slice(1).forEach(([x,y],i)=>{let [a,h]=pts[i],m=(a+x)/2;d+=' C'+[m,h,m,y,x,y].join(' ')})}
 return <svg viewBox="0 0 300 70" preserveAspectRatio="none" className="chart"><defs><linearGradient id="fade" x2="0" y2="1"><stop stopColor="#10dcaa" stopOpacity=".36"/><stop offset="1" stopColor="#10dcaa" stopOpacity="0"/></linearGradient></defs><path d={d+' L300 70 H0Z'} fill="url(#fade)"/><path d={d} stroke="#15d9a1" strokeWidth="2.2" fill="none"/></svg>
}
function App(){
 const [,draw]=useState(0),[tab,setTab]=useState('home'),[visible,show]=useState(false)
 const s=state,p=s.prefs,a=s.account||{},q=quota(a),en=p.en,L=text
 page=setTab;redraw=()=>draw(n=>n+1)
 const theme=p.theme||'dark',light=theme==='light'||theme==='auto'&&matchMedia('(prefers-color-scheme:light)').matches
 function option(k,v){p[k]=v;save('options',p);redraw()}
 async function check(manual){
 try{const tag=await api('update');if(tag.replace(/^v/,'').localeCompare('3.0.1','en',{numeric:true})>0){s.version=tag;notice(L('نسخه جدید منتشر شد','Update available'),true)}else if(manual)notice(L('نسخه به‌روز است','Up to date'))}catch{if(manual)notice(L('بررسی ناموفق بود','Check failed'))}
 }
 useEffect(()=>{
 if(preview&&location.search.includes('light'))option('theme','light')
 if(!native)return
 const clock=setInterval(redraw,1000),poll=setInterval(monitor,3500),updates=setInterval(()=>check(false),43200000)
 const unlisten=listen('toggle',toggle)
 check(false)
 if(store.saved&&p.auto)connect()
 api('network','').then(v=>{s.list=v.names||[];if(mobile&&v.active)connect()}).catch(()=>{})
 return()=>{clearInterval(clock);clearInterval(poll);clearInterval(updates);unlisten.then(f=>f())}
 },[])
 const copy=async v=>{try{await navigator.clipboard.writeText(v);notice(L('کپی شد','Copied'))}catch{notice(v)}}
 const link=k=>native?api(k):window.open(b[k],'_blank','noopener')
 const status=s.on?L('متصل هستید','Connected'):s.busy?L('در حال اتصال','Connecting'):s.wanted?L('تلاش مجدد','Reconnecting'):L('اتصال قطع است','Disconnected')
 return <main className={light?'light':''} style={{'--blue':b.accent}} dir={en?'ltr':'rtl'}>
 <header dir="ltr" data-tauri-drag-region><img src={logo}/><strong>{b.name}</strong><small>3.0.1</small><span className="grow" data-tauri-drag-region/>
 <button onClick={()=>option('en',!en)}>{en?'FA':'EN'}</button><i/><button onClick={()=>option('theme',light?'dark':'light')}>{light?<Moon/>:<Sun/>}</button>
 <button className="phone" onClick={()=>page('settings')}><UserRound/></button>
 <button className="desktop" onClick={()=>native&&getCurrentWindow().hide()}><Minus/></button><button className="desktop" onClick={()=>native&&getCurrentWindow().close()}><X/></button></header>
 {tab==='home'?<section>
 <div className="hero"><Wave on={s.on}/><div className="status">
 <button className="user" onClick={()=>page(store.saved||preview?'settings':'login')}><UserRound/>{a.name||L(store.saved?'حساب من':'ورود به حساب',store.saved?'Account':'Sign in')}</button>
 <h1><em className={s.on?'online':''}/>{status}</h1>
 <div className="time">{s.on?timer((Date.now()-s.since)/1000):'00:00:00'}</div>
 {s.error&&<small>{s.error}</small>}
 </div><div className="addresses" dir="ltr"><button onClick={()=>copy(b.dns)}><Copy/> DNS <b>{b.dns}</b></button>{a.ip&&<button onClick={()=>copy(a.ip)}><Copy/> IP <b>{a.ip}</b></button>}</div></div>
 <div className="card"><div className="ping"><div className="row"><span><Activity/>{L('پینگ زنده','Live ping')}</span><b dir="ltr">{s.pings.at(-1)?.toFixed(0)||'—'} ms</b></div><Chart values={s.pings}/></div>
 <div className="quota"><div className="row"><span><Layers/>{L('حجم باقی‌مانده','Data left')}</span><b dir="ltr">{s.account?q.left+' / '+q.total:'—'}</b></div><div className="bar"><div style={{width:(q.pct??0)+'%'}}/></div><div className="row small"><span>{L('مصرف','Used')} {q.used}</span>{q.pct!=null?q.pct+'%':'—'}</div><div className="row"><span><CalendarDays/>{L('انقضای اشتراک','Expires')}</span>{!s.account?'—':<bdi>{expiryLabel(a.expires_at,en)}</bdi>}</div></div></div>
 </section>:<article><button onClick={()=>page('home')}><ArrowLeft/>{L('خانه','Home')}</button>
 {tab==='login'?<form onSubmit={async e=>{e.preventDefault();const f=new FormData(e.target);await connect(Object.fromEntries(f));if(s.on)page('home')}}>
 <h2>{L('ورود به حساب','Sign in')}</h2><input name="token" dir="ltr" required placeholder={L('لینک اشتراک یا توکن','Token or subscription URL')}/><div className="field"><input name="secret" dir="ltr" required type={visible?'text':'password'} placeholder={L('رمز ثبت','Registration secret')}/><button type="button" onClick={()=>show(!visible)}>{visible?<EyeOff/>:<Eye/>}</button></div><small>{L('اطلاعات ورود به‌صورت رمزگذاری‌شده روی دستگاه ذخیره می‌شود.','Credentials are encrypted on this device.')}</small><button className="primary" disabled={s.busy}>{L('ورود و اتصال','Sign in and connect')}</button>{s.error}</form>:tab==='history'?<><h2>{L('تاریخچه هفت روز اخیر','Last seven days')}</h2><div className="row">{L('تاریخ','Date')}<span>{L('زمان استفاده','Duration')}</span>{L('میانگین پینگ','Average ping')}</div>{Object.entries(s.log).sort().reverse().map(([day,r])=><div key={day} className="row">{day}<b>{timer(r.seconds)}</b>{Math.round(r.sum/r.count)} ms</div>)}</>:<>
 <h2>{L('تنظیمات','Settings')}</h2>
 <div className="row">{L('ظاهر','Theme')}<select value={theme} onChange={e=>option('theme',e.target.value)}><option value="dark">{L('تیره','Dark')}</option><option value="light">{L('روشن','Light')}</option><option value="auto">{L('سیستم','System')}</option></select></div>
 {!mobile&&<div className="row">{L('شبکه','Network')}<select disabled={s.wanted} value={p.adapter||''} onChange={e=>option('adapter',e.target.value)}><option value="">{L('خودکار','Automatic')}</option>{s.list.map(v=><option key={v}>{v}</option>)}</select></div>}
 {[['retry',L('اتصال مجدد خودکار','Reconnect'),true],['auto',L('اتصال هنگام اجرا','Connect on launch'),false],['notify',L('اعلان‌ها','Notifications'),true]].map(([k,label,d])=><label className="row" key={k}>{label}<input type="checkbox" checked={p[k]??d} onChange={e=>option(k,e.target.checked)}/></label>)}
 <div className="row"><button onClick={()=>s.version?api('release').catch(()=>notice(L('خطای دریافت','Update failed'))):check(true)}><RefreshCw/>{s.version||L('بررسی به‌روزرسانی','Check updates')}</button><button onClick={()=>link('telegram')}><Send/>Telegram</button><button onClick={()=>link('site')}>{new URL(b.site).hostname}</button></div>
 <div className="row"><button onClick={()=>copy(b.backup)}><Copy/>{b.backup}</button>{store.saved?<button disabled={s.busy} onClick={async()=>{await stop();await api('forget');delete store.saved;delete store.history;s.log={};s.account=null;page('home')}}><LogOut/>{L('خروج از حساب','Sign out')}</button>:<button onClick={()=>page('login')}>{L('ورود','Sign in')}</button>}</div>
 </>}</article>}
 <footer dir="ltr"><button className="desktop" onClick={()=>link('site')}>{new URL(b.site).hostname}<ArrowUpRight/></button><button className="desktop" onClick={()=>link('telegram')}><Send/></button><span className="grow desktop"/>
 {['settings','history','home'].map((k,i)=><button key={k} className={(i===2?'phone ':'')+(tab===k?'active':'')} onClick={()=>page(k)}>{[<Settings/>,<History/>,<House/>][i]}{[L('تنظیمات','Settings'),L('تاریخچه','History'),L('خانه','Home')][i]}</button>)}</footer>
 {s.message&&<aside>{s.message}</aside>}</main>
}
createRoot(document.getElementById('root')).render(<App/>)

