import {gunzipSync} from 'three/addons/libs/fflate.module.js'
const loading=document.querySelector('#loading')
const status=loading.querySelector('span')
const progress=loading.querySelector('progress')
progress.max=window.xtuFiles.reduce((sum,[,size])=>sum+size,0)
window.xtuError=error=>{
 loading.classList.remove('preview')
 loading.dataset.error='true'
 console.error(error)
 status.textContent='加载失败，请检查网络或 WebGL 支持'
 progress.hidden=true
 loading.querySelector('button').hidden=false
}
async function unpack([path]){
 const response=await fetch(path,{cache:'force-cache'})
 if(!response.ok)throw Error(path+' '+response.status)
 const stream=response.body.pipeThrough(new TransformStream({
  transform(value,controller){
   progress.value+=value.length
   if(!loading.dataset.error)status.textContent='下载模型 '+Math.floor(progress.position*100)+'%'
   controller.enqueue(value)
  }
 }))
 if(window.DecompressionStream)return new Response(stream.pipeThrough(new DecompressionStream('gzip')))
 return new Response(gunzipSync(new Uint8Array(await new Response(stream).arrayBuffer())))
}
async function start(){
 const [base,detail]=window.xtuFiles
 const scene=unpack(base).then(r=>r.json())
 const shell=unpack(detail).then(r=>r.arrayBuffer()).then(b=>new Uint8Array(b))
 shell.catch(window.xtuError)
 window.xtuData=await scene
 window.xtuData.fusion.shell=window.xtuCompact?shell:await shell
 await import('./register.js')
}
start().catch(window.xtuError)
