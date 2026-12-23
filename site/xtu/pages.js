import {gunzipSync} from 'three/addons/libs/fflate.module.js'
const loading=document.querySelector('#loading')
const status=loading.querySelector('span')
const progress=loading.querySelector('progress')
progress.max=window.xtuFiles.reduce((sum,[,size])=>sum+size,0)
window.xtuError=error=>{
 console.error(error)
 status.textContent='加载失败，请检查网络或 WebGL 支持'
 progress.hidden=true
 loading.querySelector('button').hidden=false
}
async function unpack([path]){
 const response=await fetch(path)
 if(!response.ok)throw Error(path+' '+response.status)
 const reader=response.body.getReader()
 const chunks=[]
 while(true){
  const {value,done}=await reader.read()
  if(done)break
  chunks.push(value)
  progress.value+=value.length
  status.textContent='下载模型 '+Math.floor(progress.position*100)+'%'
 }
 const blob=new Blob(chunks)
 if(window.DecompressionStream)return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip')))
 return new Response(gunzipSync(new Uint8Array(await blob.arrayBuffer())))
}
async function start(){
 const [scene,shell]=await Promise.all(window.xtuFiles.map(unpack))
 status.textContent='正在构建三维场景'
 window.xtuData=await scene.json()
 window.xtuData.fusion.shell=new Uint8Array(await shell.arrayBuffer())
 await import('./register.js')
}
start().catch(window.xtuError)
