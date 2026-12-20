import {validate} from './validate.mjs'
export const repository='mahdinosrati/FeloDns-app'
export const home='https://github.com/'+repository
export function checkPublic(b){
 validate(b,{custom:true})
 if(b.id.startsWith('ir.felodns.'))throw Error('id')
 if(/^(windows|microsoft|windowsapps|commonfiles|system32|internetexplorer|dotnet|nodejs|felodnsresolver)$/i.test(b.name))throw Error('name')
 if(b.repo!=='')throw Error('repo')
 if(!b.logo)throw Error('logo')
 return b
}
export async function makeRequest(brand,request){
 checkPublic(brand)
 const bytes=new TextEncoder().encode(JSON.stringify({request,brand}))
 const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))
 const compressed=new Uint8Array(await new Response(stream).arrayBuffer())
 if(compressed.length>4900)return null
 const data=btoa(String.fromCharCode(...compressed)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
 const title='FeloDns Studio · '+brand.name+' · '+request
 const body=['Public build for '+brand.name+' ('+brand.id+').','Submit without editing. Download links will appear below.','','```','FDS1.'+data,'```'].join('\n')
 const url=home+'/issues/new?'+new URLSearchParams({title,body})
 if(url.length>7200)return null
 return {url,title,body}
}
