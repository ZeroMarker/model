import * as T from 'three'
import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {validateBytes} from 'gltf-validator'
import {build} from 'esbuild'
import {frame,traffic} from '../site/xtu/fusion-space.js'
import {createCampus,heightMap} from '../site/xtu/registered.js'
import {forestGLB,pack} from './xtu-real.mjs'
const enhanced=process.argv.includes('--detail')
const dir=enhanced?'output/xtu-detail/':'output/xtu-fusion/',old='output/xtu-match/',read=p=>fs.readFileSync(p,'utf8')
const data=JSON.parse(read('output/xtu-fusion/layout.json')),f=data.fusion,h=heightMap(data)
const m=JSON.parse(read(old+'web/manifest.json'))
globalThis.FileReader=class {async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}}
const sources=[]
for(const key of ['center','west','east','north','south','plaza']){
 const bytes=fs.readFileSync(old+'web/'+m.tiles[key].file)
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
 const mesh=scene.children[0],g=mesh.geometry
 let first=0
 for(const [end,id] of mesh.userData.ranges){
  const s=sources[id]??={...m.features[id],parts:[]}
  const start=first;first=end*3
  const indices=g.index.array.subarray(start,first)
  let lo=Infinity,hi=0
  for(const j of indices){lo=Math.min(lo,j);hi=Math.max(hi,j)}
  const part=new T.BufferGeometry()
  for(const [k,a] of Object.entries(g.attributes))part.setAttribute(k,new T.BufferAttribute(a.array.slice(lo*a.itemSize,(hi+1)*a.itemSize),a.itemSize,a.normalized))
  part.setIndex(Array.from(indices,i=>i-lo));s.parts.push(part)
 }
}
const legacyRows=read('output/xtu-buildings/buildings.csv').split(/\r?\n/).slice(1).map(line=>line.split(','))
for(const s of sources){
 s.g=mergeGeometries(s.parts)
 if(s.base===undefined)continue
 const row=legacyRows.find(([,key,x,y])=>key===s.id&&+x===s.x&&-y===s.z)
 if(!row)throw Error('Missing orientation '+s.name)
 // Reverse the drawing rotation before applying the registered long axis.
 s.g.translate(-s.x,0,-s.z).rotateY(Number(row[4])*Math.PI/180).translate(s.x,0,s.z)
 const pos=s.g.attributes.position,idx=s.g.index
 let area=0
 for(let i=0;i<idx.count;i+=3){
  const v=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(pos,idx.getX(i+k)))
  if(v.some(t=>Math.abs(t.y-s.base)>.002))continue
  const {x,z}=new T.Box3().setFromPoints(v).getSize(new T.Vector3())
  if(x*z>area){area=x*z;s.width=x;s.depth=z}
 }
}
const prototypes=sources.filter(s=>s.base!==undefined&&!['lib','office','teach1','teach2','teach3'].includes(s.id)&&s.width>14&&s.depth>6)
const shell=new T.Group(),mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.79})
function mesh(g,id,matrix){
 const o=new T.Mesh(g,mat)
 o.name='site_'+id;o.userData.mapId=id
 o.applyMatrix4(matrix);shell.add(o)
}
const foundations=[]
for(const s of f.sites){
 let source=sources.find(o=>o.id===s.key)
 if(s.key==='prototype'){
  function cost(o){return Math.abs(Math.log(s.L/s.W*o.depth/o.width))+Math.abs(o.h-s.n*3.5)*.025+Math.abs(o.width-s.L/1.5)*.005}
  const known={652375914:'gym',198118465:'network',651718130:'hall',198118460:'mechanical',198114621:'hospital',652375921:'compute'}
  source=prototypes.find(p=>p.id===known[s.id])||prototypes.reduce((a,b)=>cost(a)<cost(b)?a:b)
  s.sx=s.L/source.width;s.sz=s.W/source.depth;s.sy=s.n*3.5/source.h
  const footing=new T.BoxGeometry(s.L,13,s.W).rotateY(s.angle).translate(s.x,s.base-6.48,-s.y)
  foundations.push(footing)
 }
 s.source=source.name;s.origin=[source.x,source.base,source.z]
 mesh(source.g,s.id,frame(s))
}
const [gx,gy]=data.gate
for(const i of [0,1])mesh(sources[i].g,'gate'+i,new T.Matrix4().makeTranslation(gx,f.gateBase+.09,-gy).scale(new T.Vector3(1.025,1,1.025)))
shell.add(new T.Mesh(mergeGeometries(foundations),new T.MeshStandardMaterial({color:0xb7aa94})))
async function exportFile(name,obj){
 const raw=Buffer.from(await new GLTFExporter().parseAsync(obj,{binary:true}))
 const bytes=name==='campus'?pack(raw,dir):raw
 const report=await validateBytes(bytes)
 if(report.issues.numErrors||report.issues.numWarnings)throw Error(JSON.stringify(report.issues.messages.slice(0,3)))
 fs.writeFileSync(dir+name+'.glb',bytes);console.log(name,bytes.length,report.info.totalTriangleCount)
 return bytes
}
if(enhanced){
 const {rebuild}=await import('./xtu-detail.mjs')
 const records=f.audit=JSON.parse(read(dir+'survey.json'))
 const subset=new T.Group()
 for(const block of data.blocks){
  const id=block[0],r=records[id]
  if(!r)continue
  const g=rebuild(block,r,h)
  mesh(g,id,new T.Matrix4())
  const obj=shell.children.at(-1)
  obj.name=r.name+'_'+id;obj.userData.source=r.basis
  subset.add(obj.clone())
  block[3]=r.levels
  f.sites.push({id,key:'survey',source:r.name,base:r.base,origin:[0,0,0],x:0,y:0,angle:0,sx:1,sy:1,sz:1})
 }
 if(subset.children.length!==107||new Set(f.sites.map(s=>s.id)).size!==321)throw Error('Incomplete campus')
 await exportFile('detail107',subset)
 fs.writeFileSync(dir+'records.json',JSON.stringify(records,null,2))
}
const shellBytes=await exportFile('shells',shell)
const campus=createCampus(data)
campus.add(shell)
campus.userData={origin:[112.857,27.887,45],units:'metres X east Y up Z south',copyright:'© OpenStreetMap contributors ODbL; Copernicus DEM GLO-30'}
for(const p of f.plans){
 const site=f.sites.find(s=>s.key===p.id),pieces=[]
 for(const [x,y,z,w,l,d,c,r] of p.blocks){
  const g=new T.BoxGeometry(w,l,d).rotateX(r).translate(p.x+x,p.base+y,p.z+z)
  const rgb=new T.Color(c),colors=[]
  for(let i=0;i<24;i++)colors.push(...rgb.toArray())
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));pieces.push(g)
 }
 const obj=new T.Mesh(mergeGeometries(pieces),mat);obj.name=p.name+'室内';obj.applyMatrix4(frame(site));campus.add(obj)
}
const names=new Set(f.plants.map(p=>p[0]))
f.nature={materials:m.nature.materials,models:Object.fromEntries(Object.entries(m.nature.models).filter(([k])=>names.has(k))),items:f.plants.map(([key,x,y,size,yaw])=>[key,x,y,h(x,y)+(['荷叶','荷花'].includes(key)?.21:0),size,yaw])}
delete f.plants
f.lights={materials:m.streets.materials,models:{庭院路灯:m.streets.models.庭院路灯},items:f.lamps.map(([x,y])=>['庭院路灯',x,y,h(x,y),1.5,0])}
fs.copyFileSync(old+'branches.png',dir+'branches.png')
const grove=await forestGLB(dir,f.nature)
const planting=new T.Group()
planting.name='校园植被与路灯'
planting.add(...grove.children.slice())
for(const spec of [f.nature,f.lights]){
 const cache=new Map()
 for(const [key,x,y,z,size,angle] of spec.items){
  const {v,faces,group}=spec.models[key]
  if(group==='trees')continue
  if(!cache.has(key)){
   const pos=[],colors=[]
   for(const [color,...indices] of faces){
    const tint=new T.Color(spec.materials[color]).toArray()
    for(let i=2;i<indices.length;i++)for(const j of [indices[0],indices[i-1],indices[i]]){
     const [a,b,c]=v[j];pos.push(a,c,-b);colors.push(...tint)
    }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   g.computeVertexNormals();cache.set(key,g)
  }
  const obj=new T.Mesh(cache.get(key),mat)
  obj.name=key;obj.scale.setScalar(size);obj.rotation.y=angle;obj.position.set(x,z,-y)
  planting.add(obj)
 }
}
campus.add(planting)
await exportFile('campus',campus)
console.log('loop',traffic(data).bus.total)
fs.writeFileSync(dir+'scene.json',JSON.stringify(data))
fs.writeFileSync(dir+'placement.json',JSON.stringify(f.sites,null,2))
f.shell=shellBytes.toString('base64')
f.images={}
for(const name of ['branches.webp','surfaces.jpg','grass.jpg']){
 const [k,ext]=name.split('.')
 f.images[k]='data:image/'+(ext==='jpg'?'jpeg':ext)+';base64,'+fs.readFileSync(old+name).toString('base64')
}
const controls=`<div id="actions"><button id="animate">播放动态</button><button id="day">夜景</button><label><input type="checkbox" id="quality" checked>光遮蔽</label></div>
<select id="destination" aria-label="导航目的地"></select><button id="go">自动导航</button><span id="trip"></span>`
const js=(await build({entryPoints:['site/xtu/register.js'],bundle:true,write:false,minify:true,format:'iife'})).outputFiles[0].text
const html=read('site/xtu/register.html').replaceAll('地理配准',enhanced?'建筑实景参考':'融合校园')
 .replace(/<a id="legacy".*?<\/a>/,controls)
 .replace('平面依据地图，楼高与立面为示意。橙线从旧位置指向新位置。','图书馆、一教与办公楼可步行进入。室内为示意布局。')
 .replace('</style>',`#actions{display:flex;align-items:center;gap:5px;margin-top:10px}#actions button,#go{font-size:12px;padding:5px 7px}#actions label,#trip{font-size:11px}#trip{display:block;color:#92602b}#go{margin:7px 0;background:#11675c;color:white}#destination{font-size:13px}#actions label{white-space:nowrap}
 @media(max-width:760px){#actions{gap:2px}#actions button{padding:4px}#destination{margin-top:6px}#actions label{font-size:10px}}
 </style>`)
 .replace('/*DATA*/',()=>JSON.stringify(data).replaceAll('<','\\u003c')).replace('/*APP*/',()=>js)+'<!--'+read('node_modules/three/LICENSE')+'-->'
for(const path of enhanced?[dir,'site/public/xtu-detail/','output/xtu-release/web/detail/']:[dir,'site/public/xtu-fusion/','output/xtu-release/web/fusion/']){
 fs.mkdirSync(path,{recursive:true});fs.writeFileSync(path+'index.html',html)
}
