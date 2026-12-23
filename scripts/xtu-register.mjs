import fs from 'node:fs'
import {build} from 'esbuild'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {validateBytes} from 'gltf-validator'
import {createCampus} from '../site/xtu/registered.js'
const dir='output/xtu-register/',read=p=>fs.readFileSync(p,'utf8')
const data=read(dir+'scene.json')
const js=(await build({entryPoints:['site/xtu/register.js'],bundle:true,write:false,minify:true,format:'iife'})).outputFiles[0].text
const html=read('site/xtu/register.html').replace('/*DATA*/',()=>data.replaceAll('<','\\u003c')).replace('/*APP*/',()=>js)+'<!--'+read('node_modules/three/LICENSE')+'-->'
fs.writeFileSync(dir+'index.html',html)
globalThis.FileReader=class{async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}}
const scene=createCampus(JSON.parse(data))
scene.userData={origin:[112.857,27.887,45],axes:'X east, Y up, Z south, metres. Horizontal WGS84, vertical approximate EGM2008 display only.',copyright:'© OpenStreetMap contributors ODbL; Copernicus DEM GLO-30'}
const bytes=Buffer.from(await new GLTFExporter().parseAsync(scene,{binary:true}))
const report=await validateBytes(bytes)
console.log(bytes.length,report.issues.numErrors,report.issues.numWarnings,report.issues.messages.slice(0,2))
if(report.issues.numErrors||report.issues.numWarnings)throw Error('Invalid model')
fs.writeFileSync(dir+'campus.glb',bytes)
for(const path of ['site/public/xtu-register/','output/xtu-release/web/register/']){
 fs.mkdirSync(path,{recursive:true})
 fs.writeFileSync(path+'index.html',path.startsWith('site/')?html.replaceAll('../match/','../xtu-match/'):html)
}
