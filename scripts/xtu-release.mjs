// Build the web tiles and the self-contained offline viewer from the same GLBs.
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { validateBytes } from 'gltf-validator'

const match=process.argv.includes("--match")?await import("./xtu-match.mjs"):null
const real=!!match||process.argv.includes('--real')
const indoor=real||process.argv.includes('--indoor')
const realism=real?await import('./xtu-real.mjs'):null
const extraTrees=[]
const plans=[]
const interiors=indoor?await import('./xtu-interiors.mjs'):null
const life=indoor||process.argv.includes('--life')
const walk=life||process.argv.includes('--walk')
const lighting=walk||process.argv.includes('--lighting')
const streets=lighting||process.argv.includes('--streets')
const facade=streets||process.argv.includes("--facade")
const landscape=facade||process.argv.includes('--landscape')
const terrain=landscape||process.argv.includes('--terrain')
const baseTerrain='output/xtu-terrain'
const dir=match?'output/xtu-match':real?'output/xtu-real':indoor?'output/xtu-indoor':life?'output/xtu-life':walk?'output/xtu-walk':lighting?'output/xtu-lighting':streets?'output/xtu-streets':facade?"output/xtu-facade":landscape?'output/xtu-landscape':terrain?baseTerrain:'output/xtu-release', web=dir+'/web', input='output/xtu-buildings/'
fs.mkdirSync(web,{recursive:true})
const read=p=>fs.readFileSync(p,'utf8')
const csv=p=>read(p).trim().split(/\r?\n/).slice(1).map(row=>row.split(','))
const titles=new Map(csv('docs/xtu/points.csv').map(([k,n])=>[k,n]))
const rows=new Map(csv(input+'buildings.csv').map(([name,id,x,y])=>[name,{id,x:+x,z:-y}]))
const hash=data=>createHash('sha256').update(data).digest('hex')
const load=async name=>{
  const bytes=fs.readFileSync((name==="buildings"?"output/xtu-facade/" :terrain&&name==='campus'?baseTerrain+'/':input)+name+'.glb')
  return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
}
const source=await load('campus')
const replacements=new Map()
if(facade){
  const refined=await load('buildings')
  refined.scene.updateMatrixWorld(true)
  const doc=refined.parser.json
  doc.scenes[doc.scene].nodes.forEach((node,i)=>{
    const obj=refined.scene.children[i]
    const {name,translation}=doc.nodes[node]
    if(obj.position.distanceTo(new T.Vector3(...translation))>.001)throw Error('Position mismatch '+name)
    replacements.set(name,obj)
  })
  for(const name of rows.keys())if(!replacements.has(name))throw Error('Missing facade '+name)
}
const plaza=new Set((await load('plaza')).parser.json.nodes.map(n=>n.name))
const features=[], coarse={}, detail={}, ground=[], edges=[], fixtures=[]
const tint = new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78})
function colored(g,color){
  const a=new Uint8Array(g.attributes.position.count*4)
  for(let i=0;i<a.length;i+=4){
    a[i]=Math.round(color.r*255)
    a[i+1]=Math.round(color.g*255)
    a[i+2]=Math.round(color.b*255)
    a[i+3]=255
  }
  g.setAttribute('color',new T.BufferAttribute(a,4,true))
  g.deleteAttribute('uv')
  return g
}
function box(x,y,z,w,h,d,color){
  return colored(new T.BoxGeometry(w,h,d).translate(x,y,z),new T.Color(color))
}
function add(bucket,geometry,id){
  bucket.push({geometry,id})
}
function merged(bucket,name){
  const geo=mergeGeometries(bucket.map(p=>p.geometry))
  const obj=new T.Mesh(geo,tint)
  obj.name=name
  let end=0
  obj.userData.ranges=bucket.map(({geometry,id})=>[end+=geometry.index.count/3,id])
  return obj
}
const zones=['center','north','east','west','south','plaza']
for(const key of zones){coarse[key]=[];detail[key]=[]}
features.push({name:'三道拱门',id:'gate',zone:'plaza',x:0,z:0,h:18,w:31})
features.push({name:'铜像广场',id:'square-south',zone:'plaza',x:4,z:80,h:12,w:38})
for(const [x,y,z,w,h,d,c,id] of [
 [4,.22,72,38,.44,166,0xd6cab6,1],[2,.6,40,25,.4,43,0x90ad64,1],
 [6,.6,113,25,.4,47,0x90ad64,1],[4,4,80,4,8,4,0x92402d,1]
]) add(coarse.plaza,box(x,y,z,w,h,d,c),id)
for(const x of [-10,0,10]){
 for(const dx of [-4,4]) add(coarse.plaza,box(x+dx,8,0,1,16,2,0xfff9ed),0)
 add(coarse.plaza,box(x,16,0,9,1,2,0xfff9ed),0)
}
source.scene.updateMatrixWorld(true)
const srcDoc=source.parser.json
for(const [i,original] of source.scene.children.entries()){
  const name=srcDoc.nodes[srcDoc.scenes[srcDoc.scene].nodes[i]].name
  const obj=replacements.get(name)||original
  if(landscape&&['琴湖','画眉潭','西湖一','西湖二','西湖三','field-west','field-mid','field4'].includes(name))continue
  const row=rows.get(name)
  if(facade&&row&&obj.matrixWorld.elements.some((v,j)=>Math.abs(v-original.matrixWorld.elements[j])>1e-5))throw Error("Transform mismatch "+name)
  const bounds=new T.Box3().setFromObject(obj)
  const center=bounds.getCenter(new T.Vector3()), size=bounds.getSize(new T.Vector3())
  let zone,plan,id=-1
  const oldTrees=real&&row?realism.originalTrees(row.id):[]
  if(real&&plaza.has(name)&&/^(行道树|树干)(\.|$)/.test(name)){
    if(name.startsWith('树干'))extraTrees.push([center.x,-center.z,bounds.min.y,9.65])
    continue
  }
  for(const [x,z,h] of oldTrees){
    const pos=new T.Vector3(x,0,match&&row.id==='office'&&x>0?28:z).applyMatrix4(obj.matrixWorld)
    extraTrees.push([pos.x,-pos.z,pos.y,h])
  }
  if(plaza.has(name)){
    zone='plaza'
    id=center.z<22?0:1
  }else if(row){
    const {x,z}=row
    zone=x< -145?'west':x>140?'east':z< -395?'north':z> -75?'south':'center'
    id=features.length
    const label=titles.get(row.id)??row.id
    const suffix=name.split('.')[1]
    features.push({...row,name:label+(suffix?' · '+(+suffix+1):''),zone,base:obj.position.y,h:size.y,w:size.x})
    if(indoor&&['lib','office','teach1'].includes(row.id)){
      plan=interiors.floorPlan(features[id])
      plans.push(plan)
    }
    // Use the principal wall footprint, excluding canopies and garden beds.
    let wall
    obj.traverse(m=>{
      if(!m.isMesh)return
      const pos=m.geometry.attributes.position
      const idx=m.geometry.index
      for(let i=0;i<idx.count;i+=3){
        const v=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(pos,idx.getX(i+j)))
        if(v.some(p=>p.y!==0)) continue
        const b=new T.Box3().setFromPoints(v), s=b.getSize(new T.Vector3())
        if(!wall || s.x*s.z>wall.area)wall={area:s.x*s.z,w:s.x,d:s.z}
      }
    })
    const hero=['office','lib','teach1','teach2','teach3'].includes(row.id)
    const w=hero?size.x:wall.w,d=hero?Math.min(20,size.z):wall.d
    add(coarse[zone],box(0,size.y/2,0,w,size.y,d,hero?0xf8ebd0:0xe4ddcf)
      .applyMatrix4(obj.matrixWorld),id)
  }
  obj.traverse(m=>{
    if(!m.isMesh)return
    const target=zone?detail[zone]:!terrain||name==='Terrain'?ground:name==='Edge'?edges:fixtures
    const marker=target===fixtures?{height:obj.position.y}:id
    let geo=oldTrees.length?realism.stripTrees(m,oldTrees):m.geometry.clone()
    if(!geo)return
    geo.applyMatrix4(m.matrixWorld)
    if(plan)geo=interiors.openShell(geo,plan)
    if(real&&geo)geo.userData.source=m.material.name
    if(geo)add(target,colored(geo,m.material.color),marker)
  })
}
if(features.length!==rows.size+2)throw Error('Missing building IDs')
// The exporter uses a browser FileReader for its final binary blob.
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
const manifest={facade,features,tiles:{}},embedded={}
if(terrain){
  manifest.terrain=JSON.parse(read(baseTerrain+'/terrain.json'))
  manifest.raster=JSON.parse(read(baseTerrain+'/raster.json'))
}
if(landscape){
  manifest.nature=JSON.parse(read('output/xtu-landscape/landscape.json'))
  const levels=JSON.parse(read(baseTerrain+'/surface.json')).offsets
  for(const [id,name,x,z,base,zone] of [
    ['qin','琴湖栈桥',267,-250,levels['琴湖'],'east'],
    ['pond','画眉潭',-112,-173,levels['画眉潭'],'west'],
    ['lotus','荷花近景',-126,-200,levels['画眉潭'],'west'],
    ['mount','秀山',146,-523,20,'north'],
    ['magnolia','一教玉兰',40,-177,levels['第一教学楼'],'center']
  ])features.push({id,name,x,z,base,zone,h:6,w:36,scenic:true})
}
if(streets){
  const spec=manifest.streets=JSON.parse(read('output/xtu-streets/streets.json'))
  const removed=new Set(spec.remove)
  manifest.nature.items=manifest.nature.items.filter((_,i)=>!removed.has(i))
  for(const [id,name,zone] of [['street','图书馆路口','center'],['lane','林荫道','center'],['parking','路侧停车区','south']]){
    const [x,y]=spec.views[id][1]
    features.push({id,name,zone,x,z:-y,base:0,h:4,w:20,scenic:true})
  }
}
if(real){
 features.push({id:'grove',name:'图书馆东侧林荫道',zone:'center',x:20,z:-248,base:0,h:6,w:10,scenic:true})
 console.log('Migrated trees',extraTrees.length)
 extraTrees.forEach(([x,y,z,h],i)=>manifest.nature.items.push(['乔木'+(i%4),x,y,z,h,i*2.399]))
}
if(walk)manifest.grid=JSON.parse(read('output/xtu-walk/grid.json'))
if(match){
 manifest.landmarks=match.landmarks({features,detail,box,colored,add})
 match.updateWalk(manifest.grid)
 for(const file of 'surfaces.jpg grass.jpg contact.png branches.png branches.webp masonry.jpg masonry-normal.jpg oak.jpg cladding.jpg cladding-normal.jpg'.split(' ')){
   if(!fs.existsSync(dir+'/'+file))fs.copyFileSync('output/xtu-real/'+file,dir+'/'+file)
 }
}
if(life)manifest.dynamic=true
if(indoor){
 manifest.plans=plans
 fs.writeFileSync(dir+'/plans.json',JSON.stringify(plans))
}
if(lighting){
  const {vertices,layers}=JSON.parse(read(baseTerrain+'/surface.json'))
  const water=new Map()
  for(const face of layers.Lake){
    const level=vertices[face[0]][2]
    if(!water.has(level))water.set(level,[])
    for(const i of face){
      const [x,y,z]=vertices[i]
      if(Math.abs(z-level)>.001)throw Error('Non-planar water')
      water.get(level).push(x,y,0)
    }
  }
  manifest.lakes=Array.from(water,([level,points])=>({level,points}))
  if(manifest.lakes.length!==5)throw Error('Unexpected water levels')
  features.push({id:'mirror',name:'琴湖倒影',zone:'east',x:267,z:-263,base:0,h:5,w:25,scenic:true})
}
// Independent Y-up building exports retain campus coordinates and floor groups.
if(indoor)for(const p of plans){
 const id=features.findIndex(f=>f.id===p.id)
 const shell=merged(detail.center.filter(item=>item.id===id),p.name+' · 外立面')
 const floors=[shell]
 for(let k=0;k<=2;k++){
   const parts=[]
   for(const [x,y,z,w,h,d,c,r,level] of p.blocks){
     if(k!==level)continue
     add(parts,box(0,0,0,w,h,d,c).rotateX(r).translate(p.x+x,p.base+y,p.z+z),id)
   }
   floors.push(merged(parts,['首层与楼梯','二层','顶板'][k]))
 }
 const bytes=Buffer.from(await new GLTFExporter().parseAsync(floors,{binary:true}))
 const report=await validateBytes(bytes)
 if(report.issues.numErrors||report.issues.numWarnings)throw Error(JSON.stringify(report.issues.messages.slice(0,3)))
 fs.writeFileSync(dir+'/'+p.id+'.glb',bytes)
 console.log(p.name,bytes.length,report.info.totalTriangleCount)
}
async function emit(key,meshes){
  const bytes=Buffer.from(await new GLTFExporter().parseAsync(meshes,{binary:true}))
  const report=await validateBytes(bytes)
  if(report.issues.numErrors||report.issues.numWarnings)throw Error(JSON.stringify(report.issues.messages.slice(0,3)))
  const sha256=hash(bytes),file=key+'-'+sha256.slice(0,10)+'.glb'
  fs.writeFileSync(web+'/'+file,bytes)
  manifest.tiles[key]={file,bytes:bytes.length,sha256,triangles:report.info.totalTriangleCount}
  embedded[key]=bytes.toString('base64')
  console.log(key,bytes.length,report.info.totalTriangleCount)
}
await emit('overview',[merged(ground,'ground'),...(terrain?[merged(edges,'edge'),merged(fixtures,'fixtures')]:[]),...zones.map(k=>merged(coarse[k],k))])
for(const key of zones) await emit(key,[merged(detail[key],key)])
if(real)await realism.forestGLB(dir,manifest.nature)
if(real)await realism.buildingGLB(dir,detail,features,plans,box)
const images={}
if(real){
  manifest.textures={}
  for(const file of ['grass.jpg','surfaces.jpg','contact.png','branches.webp']){
    const [key,format]=file.split('.')
    const bytes=fs.readFileSync(dir+'/'+file)
    const name=key+'-'+hash(bytes).slice(0,10)+'.'+format
    fs.writeFileSync(web+'/'+name,bytes)
    manifest.textures[key]=name
    images[key]='data:image/'+(format==='jpg'?'jpeg':format)+';base64,'+bytes.toString('base64')
  }
}
const js=(await build({entryPoints:['site/xtu/viewer.js'],bundle:true,write:false,minify:true,format:'iife'})).outputFiles[0].text
const template=read('site/xtu/index.html')
const html=offline=>template.replace('/*STYLE*/',read('site/xtu/style.css'))
 .replace('/*DATA*/',()=>JSON.stringify({manifest:offline&&real?{...manifest,textures:images}:manifest,embedded:offline?embedded:null}))
 .replace('/*APP*/',()=>js).replace('LICENSE_TEXT',read('node_modules/three/LICENSE'))
fs.writeFileSync(web+'/index.html',html(false))
fs.writeFileSync(dir+'/index.html',html(true))
fs.writeFileSync(web+'/manifest.json',JSON.stringify(manifest,null,2))
const stage=match?'site/public/xtu-match':real?'site/public/xtu-real':indoor?'site/public/xtu-indoor':life?'site/public/xtu-life':walk?'site/public/xtu-walk':lighting?'site/public/xtu-lighting':streets?'site/public/xtu-streets':facade?"site/public/xtu-facade":landscape?'site/public/xtu-landscape':terrain?'site/public/xtu-terrain':'site/public/xtu'
fs.mkdirSync(stage,{recursive:true})
for(const file of ['index.html','manifest.json',...Object.values(manifest.textures||{}),...Object.values(manifest.tiles).map(t=>t.file)]){
 fs.copyFileSync(web+'/'+file,stage+'/'+file)
}
