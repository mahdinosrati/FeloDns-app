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
 $('links').hidden=true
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
 const base='https://github.com/'+b.repo
 $('edit').href=base+'/edit/main/brand.json'
 $('actions').href=base+'/actions'
 $('links').hidden=false
 out.className=''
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
form.onsubmit=e=>{e.preventDefault();generate(page===2?'download':'next')}
show(0);render()
