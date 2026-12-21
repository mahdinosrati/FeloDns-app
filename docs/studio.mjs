import {home,repository,makeRequest,checkPublic} from './request.mjs'
import {validate} from './validate.mjs'
const $=id=>document.getElementById(id),form=$('form'),out=form.querySelector('output')
const steps=[...form.querySelectorAll('fieldset')],tabs=[...document.querySelectorAll('nav button')]
let en=false,page=0,image='',busy=false
const t=(fa,eng)=>en?eng:fa
function show(i){
 page=i
 steps.forEach((s,j)=>{s.hidden=i!==j;tabs[j].classList.toggle('active',i===j)})
 $('next').hidden=i===2
 if(i===2)render()
 $('back').hidden=i===0
 out.textContent=''
}
tabs.forEach((el,i)=>el.onclick=()=>show(i))
$('back').onclick=()=>show(page-1)
$('next').onclick=()=>generate('next')
$('lang').onclick=()=>{
 en=!en
 document.documentElement.lang=en?'en':'fa'
 document.documentElement.dir=en?'ltr':'rtl'
 $('lang').textContent=t('English','فارسی')
 document.querySelectorAll('[data-en]').forEach(el=>{
  el.dataset.fa??=el.textContent
  el.textContent=t(el.dataset.fa,el.dataset.en)
 })
 out.textContent=''
}
$('device').onclick=()=>$('device').textContent=$('screen').classList.toggle('phone')?'Windows':'Android'
function initial(b){
 const c=document.createElement('canvas')
 c.width=c.height=256
 const ctx=c.getContext('2d')
 ctx.fillStyle=b.accent
 ctx.fillRect(0,0,256,256)
 ctx.font='bold 164px Arial'
 ctx.textAlign='center'
 ctx.fillStyle='#fff'
 ctx.fillText((b.name[0]||'N').toUpperCase(),128,186)
 return c.toDataURL()
}
function values(){
 const b=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]))
 for(const k of ['site','panel','telegram'])b[k]=b[k].replace(/\/+$/,'')
 b.repo=''
 b.telegram=b.telegram.replace(/^@/,'https://t.me/')
 b.logo=image||initial(b)
 return b
}
function render(){
 const b=values()
 $('brand').textContent=b.name||'NovaDns'
 $('screen').style.setProperty('--accent',b.accent)
 $('screen').classList.toggle('light',b.theme==='light'||b.theme==='auto'&&matchMedia('(prefers-color-scheme:light)').matches)
 $('icon').src=b.logo
 $('pingTitle').textContent=b.language==='en'?'Live ping':'پینگ زنده'
 $('balanceTitle').textContent=b.language==='en'?'Data left':'حجم باقی‌مانده'
 $('address').textContent=b.dns||'—'
 $('connect').textContent=b.language==='en'?'Connect':'اتصال'
 $('api').textContent=(b.panel||'https://panel.example.org')+(b.protocol==='session'?'/v1/session':'/ip/{token}  ·  /sub/{token}')
 $('warning').hidden=!/example\.org|192\.0\.2\.|^example\//.test([b.repo,b.panel,b.site,b.dns,b.backup].join(' '))
 $('summaryName').textContent=b.name
 $('summaryId').textContent=b.id
 $('summaryPanel').textContent=(b.protocol==='session'?'REST':'HyperDNS')+' · '+b.panel
 $('summaryDns').textContent=b.dns+'  /  '+b.backup
 out.textContent=''
}
form.oninput=render
$('resetLogo').onclick=()=>{image='';$('logo').value='';render()}
function error(key){
 const field=form.elements.namedItem(key)
 if(field){
  show(steps.indexOf(field.closest('fieldset')))
  field.focus()
 }
 const hints={
  name:t('۳ تا ۳۱ حرف و رقم لاتین با حرف آغازین، غیر از FeloDns','3–31 letters and digits, start with a letter, excluding FeloDns'),
  id:'com.yourbrand.dns',panel:'https://panel.example.org',site:'https://example.org',
  dns:'IPv4',backup:'IPv4',telegram:'@channel',
  logo:'PNG · 1:1 · ≤ 5 MB',JSON:'brand.json'
 }
 out.className='error'
 out.textContent=t('بررسی کن — ','Check — ')+(field?.parentElement.querySelector('span')?.textContent||'')+' '+(hints[key]||'brand.json')
}
function load(b){
 validate(b,{custom:true})
 form.reset()
 for(const k of Object.keys(b))if(k!=='logo'&&k!=='repo')form.elements.namedItem(k).value=b[k]
 image=b.logo||''
 show(0);render()
}
$('demo').onclick=()=>load({name:'NovaDns',id:'org.example.novadns',theme:'light',language:'en',accent:'#379b93',protocol:'session',panel:'https://panel.example.org',site:'https://example.org',dns:'192.0.2.10',backup:'192.0.2.11',telegram:'',repo:''})
$('load').onclick=()=>$('file').click()
for(const key of ['file','logo'])$(key).onchange=async e=>{
 const f=e.target.files[0]
 if(!f||busy)return
 busy=true
 try{
  if(key==='file'){
   if(f.size>400000)throw Error('JSON')
   const b=validate(JSON.parse(await f.text()),{custom:true})
   if(b.logo){const img=new Image();img.src=b.logo;await img.decode()}
   load(b)
  }else{
   if(f.type!=='image/png'||f.size>5000000)throw Error('logo')
   const i=await createImageBitmap(f)
   if(i.width!==i.height)throw Error('logo')
   const c=document.createElement('canvas')
   c.width=c.height=256
   c.getContext('2d').drawImage(i,0,0,256,256)
   i.close()
   image=c.toDataURL()
   render()
  }
 }catch(err){
  if(key==='logo')image=''
  render()
  error(key==='logo'?'logo':err instanceof SyntaxError?'JSON':err.message)
 }finally{busy=false;e.target.value=''}
}
async function generate(mode){
 if(busy)return
 const b=values()
 try{checkPublic(b)}
 catch(e){
  const field=form.elements.namedItem(e.message)
  if(mode==='next'&&field&&steps.indexOf(field.closest('fieldset'))>page)return show(page+1)
  return error(e.message)
 }
 if(mode==='next')return show(page+1)
 const data=JSON.stringify(b,null,2)
 out.className=''
 if(mode==='build')return start(b)
 if(mode==='copy'){
  try{await navigator.clipboard.writeText(data);out.textContent=t('کپی شد ✓','Copied ✓')}
  catch{out.textContent=t('کپی مجاز نیست. فایل را دانلود کن.','Clipboard blocked. Download the file.')}
 }else{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}))
  a.download='brand.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  out.textContent='brand.json ✓'
 }
}
$('copy').onclick=()=>generate('copy')
form.onsubmit=e=>{e.preventDefault();generate(page===2?'build':'next')}
show(0);render()

$('save').onclick=()=>generate('download')
let job=null,timer
const cacheKey='felodns.studio.pending.v1'
function saveTracking(){
 try{
  if(job)sessionStorage.setItem(cacheKey,JSON.stringify(job))
  else sessionStorage.removeItem(cacheKey)
 }catch{}
}
async function prepare(b){
 const request=crypto.randomUUID().replaceAll('-','').slice(0,24)
 const data=await makeRequest(b,request)
 if(data)return data
 const img=new Image()
 img.src=b.logo
 await img.decode()
 const c=document.createElement('canvas')
 for(const size of [256,192,128,96,72,64,48,40,32]){
  c.width=c.height=size
  const ctx=c.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(img,0,0,size,size)
  const small=await makeRequest({...b,logo:c.toDataURL()},request)
  if(small)return {...small,size}
 }
 throw Error('logo')
}
function tracking(){
 $('job').hidden=false
 $('jobTitle').textContent=job.title.split(' · ')[1]
 $('run').hidden=!job.id
 if(job.id)$('run').href=home+'/actions/runs/'+job.id
 $('submitLink').hidden=!!job.id
 if(!job.id)$('submitLink').href=job.url
 $('build').disabled=true
 $('resume').hidden=false
}
async function start(b){
 if($('build').disabled||job)return
 $('build').disabled=true
 const popup=window.open('about:blank','_blank')
 if(popup)popup.opener=null
 try{
  const {title,url,size}=await prepare(b)
  job={title,url,size,started:Date.now()}
  saveTracking()
  tracking()
  $('downloads').replaceChildren()
  $('progress').textContent=t('منتظر تأیید درخواست در گیت‌هاب…','Waiting for GitHub submission…')+
    (size?t(' لوگو متناسب با محدودیت لینک کوچک شد.',' Logo resized to fit the link.'):'')
  if(popup)popup.location.replace(url)
  $('job').scrollIntoView({block:'nearest',behavior:'smooth'})
  timer=setTimeout(poll,20000)
 }catch(e){
  popup?.close()
  job=null;saveTracking()
  $('job').hidden=true
  $('build').disabled=false
  if(e.message==='logo')return error('logo')
  out.textContent=t('ساخت درخواست ممکن نشد. مرورگر را به‌روز کن.','Cannot create the request. Use a current browser.')
 }
}
const actions='https://api.github.com/repos/'+repository+'/actions/'
async function get(path){
 const r=await fetch(actions+path,{credentials:'omit',signal:AbortSignal.timeout(20000),cache:'no-store'})
 if(!r.ok)throw Error(String(r.status))
 return r.json()
}
async function poll(){
 if(!job||$('resume').disabled)return
 const current=job
 clearTimeout(timer)
 $('resume').disabled=true
 let done=false
 try{
  const result=await get(current.id?'runs/'+current.id:'workflows/studio.yml/runs?event=issues&per_page=50')
  if(current!==job)return
  const run=current.id?result:result.workflow_runs.find(r=>r.display_title===current.title)
  if(!run){
   $('progress').textContent=t('هنوز درخواست ثبت نشده یا در صف گیت‌هاب است.','Submit the request on GitHub or wait for the queue.')
   return
  }
  if(!Number.isSafeInteger(run.id)||run.display_title!==current.title)throw Error()
  current.id=run.id
  saveTracking()
  tracking()
  if(run.status!=='completed'){
   $('progress').textContent=run.status==='in_progress'?t('در حال ساخت و بررسی بسته‌ها…','Building and checking packages…'):t('در صف ساخت…','Queued…')
   return
  }
  const {artifacts}=await get('runs/'+run.id+'/artifacts')
  if(current!==job)return
  $('downloads').replaceChildren()
  for(const [name,label] of [['Windows-x64','Windows · EXE + MSI'],['Android-ARM64-signed','Android · ARM64'],['Android-x86-signed','Android · x86 (32-bit)'],['Android-x86_64-signed','Android · x86_64 (64-bit)']]){
   const artifact=artifacts.find(a=>!a.expired&&a.name===name)
   if(!Number.isSafeInteger(artifact?.id))continue
   const a=document.createElement('a')
   a.href=home+'/actions/runs/'+run.id+'/artifacts/'+artifact.id
   a.textContent='↓ '+label+' · ZIP'
   a.dir='ltr';a.target='_blank';a.rel='noopener noreferrer'
   $('downloads').append(a)
  }
  done=true
  $('progress').textContent=run.conclusion==='success'&&$('downloads').childElementCount>0?t('آمادهٔ دانلود با حساب گیت‌هاب','Ready to download while signed in to GitHub'):
   run.conclusion==='success'?t('مهلت دانلود پایان یافته است.','Download period expired.'):t('ساخت کامل نشد. گزارش را بررسی کن.','Incomplete build. Open the build log.')
  $('build').disabled=false
  $('resume').hidden=true
  job=null;saveTracking()
 }catch(e){
  if(current!==job)return
  $('progress').textContent=t('وضعیت فعلاً در دسترس نیست. لینک‌ها در همان درخواست گیت‌هاب هم قرار می‌گیرند.','Status unavailable. Check your GitHub issue for the links.')
 }finally{
  $('resume').disabled=false
  if(!done&&current===job&&Date.now()-job.started<2400000)timer=setTimeout(poll,45000)
 }
}
$('dismiss').onclick=()=>{
 clearTimeout(timer)
 job=null;saveTracking()
 $('job').hidden=true
 $('build').disabled=false
}
$('resume').onclick=()=>{
 if(!job&&$('run').href){window.open($('run').href,'_blank','noopener');return}
 poll()
}
try{
 const stored=JSON.parse(sessionStorage.getItem(cacheKey))
 if(stored?.url?.startsWith(home+'/issues/new?')&&(!stored.id||Number.isSafeInteger(stored.id))&&Date.now()-stored.started<604800000){
  job=stored;tracking();poll()
 }
}catch{}
