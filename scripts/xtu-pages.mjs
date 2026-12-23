import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'

const dir=process.argv[2]||'output/mobile'
fs.mkdirSync(dir,{recursive:true})
const src=process.argv[2]||'output/xtu-detail'
const read=file=>fs.readFileSync(file,'utf8')
const html=read(src+'/index.html')
const start=html.indexOf('<script id="data"')
if(start<0)throw Error('Missing embedded campus data')
const data=JSON.parse(html.slice(html.indexOf('>',start)+1,html.indexOf('</script>',start)))
const shell=Buffer.from(data.fusion.shell,'base64')
delete data.fusion.shell
function asset(bytes,ext){
 const file=createHash('sha256').update(bytes).digest('hex').slice(0,16)+ext
 fs.writeFileSync(dir+'/'+file,bytes)
 return file
}
function compress(value){
 const bytes=gzipSync(value)
 return [asset(bytes,'.bin'),bytes.length]
}
const files=[compress(JSON.stringify(data)),compress(shell)]
for(const [name,url] of Object.entries(data.fusion.images)){
 const bytes=execFileSync('python',['-c',`
import sys,io
from PIL import Image
image=Image.open(io.BytesIO(sys.stdin.buffer.read()))
image.thumbnail((int(sys.argv[1]),)*2,Image.Resampling.LANCZOS)
image.save(sys.stdout.buffer,format="WEBP",quality=80)
`,name==='surfaces'?'1536':'768'],{input:Buffer.from(url.split(',')[1],'base64'),maxBuffer:8<<20})
 data.fusion.images[name]='data:image/webp;base64,'+bytes.toString('base64')
}
const compact=[compress(JSON.stringify(data)),files[1]]
const bundle=await build({entryPoints:['site/xtu/pages.js'],bundle:true,minify:true,write:false})
const app=asset(bundle.outputFiles[0].contents,'.js')
const prefix=html.slice(0,start).replace('initial-scale=1','initial-scale=1,viewport-fit=cover')
 .replace('<header>','<style>'+read('site/xtu/mobile.css')+'</style><header>')
fs.writeFileSync(dir+'/index.html',prefix+`
<button id="mobileTitle" aria-controls="card">湘潭大学</button>
<div id="loading" role="status"><b>湘潭大学 · 校园漫游</b><progress></progress><span>正在载入校园</span>
<button hidden onclick="location.reload()">重新加载</button></div>
<script>window.xtuCompact=matchMedia('(max-width:760px), (max-height:540px) and (pointer:coarse)').matches
window.xtuFiles=window.xtuCompact?${JSON.stringify(compact)}:${JSON.stringify(files)}
for(const [href] of window.xtuFiles){
 const link=document.createElement('link')
 Object.assign(link,{rel:'preload',as:'fetch',href,crossOrigin:'anonymous'})
 document.head.append(link)
}</script>
<script src="${app}" onerror="document.querySelector('#loading span').textContent='程序加载失败';document.querySelector('#loading button').hidden=false"></script></html>`)
const review=read(src+'/review.html')
const labels=[...review.matchAll(/<th>(.*?)<\/th>/g)].map((m,i)=>'td:nth-child('+(i+1)+')::before{content:"'+m[1]+'"}')
fs.writeFileSync(dir+'/review.html',review.replace('</style>',`
@media(max-width:760px){
body{margin:12px;padding:0}h1{font-size:20px}input,select{font-size:16px;box-sizing:border-box;max-width:100%;min-height:44px}
section{max-height:none}table,tbody,td{display:block;min-width:0;width:auto;white-space:normal}
thead{display:none}tbody tr:not([hidden]){display:block;margin:12px 0;border:1px solid #cadbd2}
td{padding:6px 10px;overflow-wrap:anywhere}td::before{display:block;color:#526b62;font-size:12px}
${labels.join('\n')}
}</style>`))
if(src!==dir)fs.copyFileSync(src+'/review.csv',dir+'/review.csv')
console.log(files,compact)
