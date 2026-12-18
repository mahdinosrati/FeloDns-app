import {validate} from './validate.mjs'
const $=id=>document.getElementById(id),form=$('form'),out=form.querySelector('output')
const steps=[...form.querySelectorAll('fieldset')],tabs=[...document.querySelectorAll('nav button')]
let en=false,page=0,image='',busy=false
const t=(fa,eng)=>en?eng:fa
function show(i){
 page=i
 steps.forEach((s,j)=>{s.hidden=i!==j;tabs[j].classList.toggle('active',i===j)})
 $('next').hidden=i===2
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
 for(const k of ['site','panel','telegram','repo'])b[k]=b[k].replace(/\/+$/,'')
 b.repo=b.repo.replace(/^https:\/\/github\.com\//i,'').replace(/\.git$/,'')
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
 $('address').textContent=b.dns||'—'
 $('connect').textContent=b.language==='en'?'Connect':'اتصال'
 $('api').textContent=(b.panel||'https://panel.example.org')+(b.protocol==='session'?'/v1/session':'/ip/{token}  ·  /sub/{token}')
 $('warning').hidden=!/example\.org|192\.0\.2\.|^example\//.test([b.repo,b.panel,b.site,b.dns,b.backup].join(' '))
 const ok=/^[a-z0-9][a-z0-9-]*\/[a-z0-9_.-]+$/i.test(b.repo)
 $('actions').hidden=!ok
 if(ok)$('actions').href='https://github.com/'+b.repo+'/actions'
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
  dns:'IPv4',backup:'IPv4',repo:'your-account/your-fork',telegram:'@channel',
  logo:'PNG · 1:1 · ≤ 5 MB',JSON:'brand.json'
 }
 out.className='error'
 out.textContent=t('بررسی کن — ','Check — ')+(field?.parentElement.querySelector('span')?.textContent||'')+' '+(hints[key]||'brand.json')
}
function load(b){
 validate(b,{custom:true})
 form.reset()
 for(const k of Object.keys(b))if(k!=='logo')form.elements.namedItem(k).value=b[k]
 image=b.logo||''
 show(0);render()
}
$('demo').onclick=()=>load({name:'NovaDns',id:'org.example.novadns',theme:'light',language:'en',accent:'#379b93',protocol:'session',panel:'https://panel.example.org',site:'https://example.org',dns:'192.0.2.10',backup:'192.0.2.11',telegram:'',repo:'example/NovaDns'})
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
 try{validate(b,{custom:true})}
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
window.addEventListener('pagehide',()=>{$('access').value=''})
let job=null,timer
function message(e){
 const issues={
  401:t('توکن را بررسی کن.','Check your token.'),
  403:t('دسترسی نوشتن Actions و محدودیت حساب را بررسی کن.','Check Actions write access and account limits.'),
  404:t('آدرس فورک، مجوز توکن و فعال بودن Actions را بررسی کن.','Check the fork, token access and Actions.'),
  422:t('شاخهٔ main فورک را با نسخهٔ جدید همگام کن و تنظیمات را بررسی کن.','Sync main with upstream and check the profile.')
 }
 return issues[e.message]||t('ارتباط با گیت‌هاب کامل نشد. قبل از ساخت دوباره، Actions را بررسی کن.','GitHub did not respond as expected. Check Actions before rebuilding.')
}
async function request(repo,path,body){
 const res=await fetch('https://api.github.com/repos/'+repo+'/actions/'+path,{
  method:body?'POST':'GET',redirect:'error',cache:'no-store',credentials:'omit',
  signal:AbortSignal.timeout(25000),
  headers:{Authorization:'Bearer '+$('access').value.trim(),'X-GitHub-Api-Version':'2026-03-10',Accept:'application/vnd.github+json','Content-Type':'application/json'},
  body:body?JSON.stringify(body):undefined
 })
 if(!res.ok)throw Error(String(res.status))
 return res.json()
}
async function profile(b){
 // Keep the entire dispatch below GitHub's input limit, including JSON escaping.
 if(b.logo.length>58000){
  const img=new Image()
  img.src=b.logo
  await img.decode()
  const c=document.createElement('canvas')
  for(const size of [256,192,128,96]){
   c.width=c.height=size
   c.getContext('2d').drawImage(img,0,0,size,size)
   b.logo=c.toDataURL()
   if(b.logo.length<=58000)break
  }
 }
 return JSON.stringify(validate(b,{custom:true}))
}
async function start(b){
 if($('build').disabled)return
 if(!/^github_pat_[A-Za-z0-9_]+$/.test($('access').value.trim())){
  $('access').focus()
  out.textContent=t('توکن محدود GitHub را وارد کن.','Enter a fine-grained GitHub token.')
  return
 }
 clearTimeout(timer)
 $('build').disabled=true
 $('resume').hidden=true
 $('job').hidden=false
 $('run').hidden=true
 $('downloads').replaceChildren()
 $('progress').textContent=t('درخواست ساخت در حال ارسال است…','Submitting build…')
 try{
  const result=await request(b.repo,'workflows/v3.yml/dispatches',{ref:'main',inputs:{profile:await profile(b)}})
  if(!Number.isSafeInteger(result.workflow_run_id))throw Error()
  job={repo:b.repo,id:result.workflow_run_id,started:Date.now()}
  $('run').href='https://github.com/'+job.repo+'/actions/runs/'+job.id
  $('run').textContent=b.name+' · GitHub Actions #'+job.id+' ↗'
  $('run').hidden=false
  await poll()
 }catch(e){
  $('progress').textContent=message(e)
  $('build').disabled=false
 }
}
async function poll(){
 $('resume').hidden=true
 $('build').disabled=true
 const path='runs/'+job.id
 try{
  const r=await request(job.repo,path)
  const done=r.status==='completed'
  $('progress').textContent=done?(r.conclusion==='success'?t('ساخت کامل شد.','Build complete.'):t('ساخت کامل نشد. گزارش را باز کن.','Incomplete build. View the run log.')):
   r.status==='in_progress'?t('در حال ساخت… این تب را باز نگه دار.','Building… Keep this tab open.'):t('در صف ساخت…','Queued…')
  if(done||r.status==='in_progress'){
   const {artifacts}=await request(job.repo,path+'/artifacts')
   $('downloads').replaceChildren()
   for(const a of artifacts){
    if(a.expired||!['Windows-x64','Android-ARM64-unsigned'].includes(a.name)||!Number.isSafeInteger(a.id))continue
    const link=document.createElement('a')
    link.href=$('run').href+'/artifacts/'+a.id
    link.textContent='↓ '+a.name+' · ZIP'
    link.dir='ltr'
    link.target='_blank'
    link.rel='noopener'
    $('downloads').append(link)
   }
  }
  if(done){
   $('build').disabled=false
   $('resume').hidden=$('downloads').childElementCount===2
  }else if(Date.now()-job.started>3600000){
   $('resume').hidden=false
   $('build').disabled=false
  }else timer=setTimeout(poll,12000)
 }catch(e){
  $('progress').textContent=message(e)
  $('resume').hidden=false
  $('build').disabled=false
 }
}
$('resume').onclick=()=>{job.started=Date.now();poll()}
