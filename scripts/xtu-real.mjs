import * as T from 'three'
import fs from 'node:fs'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {validateBytes} from 'gltf-validator'

// Older facade meshes include independent model trees. Recover their planting
// coordinates from the layout used in blender/xtu_buildings.py.
export function originalTrees(key){
 const list=[]
 for(const s of [-1,1]){
   if(key==='lib')for(let i=0;i<3;i++)list.push([s*(27+6*i),19,6+i%2*2])
   if(key==='office')for(let i=0;i<3;i++)list.push([s*(16+6*i),17,5+i])
   if(key==='teach1'||key==='teach2')for(const x of [22,31])list.push([s*x,12,key==='teach1'?7.5:6])
   if(key==='teach3')list.push([27*s,15,7])
 }
 return list
}
export function stripTrees(mesh,trees){
 const g=mesh.geometry.clone(),mat=mesh.material.name
 if(!trees.length||!['金属','冬青'].includes(mat))return g
 const pos=g.attributes.position,idx=g.index.array,kept=[]
 for(let i=0;i<idx.length;i+=3){
   const match=trees.some(([x,z,h])=>[0,1,2].every(k=>{
     const j=idx[i+k]
     return Math.hypot(pos.getX(j)-x,pos.getZ(j)-z)<(mat==='金属'?.3:h*.326)
   }))
   if(!match)kept.push(idx[i],idx[i+1],idx[i+2])
 }
 if(!kept.length)return null
 g.setIndex(kept)
 return g
}

function category(name){
 if(['陶砖','浅砖'].includes(name))return 'masonry'
 if(['瓷砖','暖灰','台基','铺石','栏板'].includes(name))return 'cladding'
 if(['玻璃','天光','立面 · 反光','立面 · 釉面'].includes(name))return 'glass'
 if(['金属','立面 · 铝框','立面 · 铜饰'].includes(name))return 'metal'
 return 'plain'
}
function project(g,key){
 const {position:p,normal:n}=g.attributes
 const uv=new Float32Array(2*p.count)
 const [width,height]=key==='masonry'?[4.84,4.26]:key==='oak'?[3,1]:[6.96,7.45]
 for(let i=0;i<p.count;i++){
   const top=Math.abs(n.getY(i))>.52
   uv[2*i]=(!top&&Math.abs(n.getX(i))>.65?p.getZ(i):p.getX(i))/width
   uv[2*i+1]=(top?-p.getZ(i):p.getY(i))/height
 }
 g.setAttribute('uv',new T.BufferAttribute(uv,2))
 if(key!=='oak'){
   g.computeTangents()
   // Clipping a panel at a door can leave coincident vertices with no UV gradient.
   const t=g.attributes.tangent,axis=new T.Vector3(),normal=new T.Vector3()
   for(let i=0;i<t.count;i++){
     if(Math.hypot(t.getX(i),t.getY(i),t.getZ(i))>.99)continue
     normal.fromBufferAttribute(n,i)
     if(Math.abs(normal.x)<.8)axis.set(1,0,0)
     else axis.set(0,0,1)
     axis.addScaledVector(normal,-normal.dot(axis)).normalize()
     t.setXYZW(i,axis.x,axis.y,axis.z,1)
   }
 }
 return g
}
export function pack(bytes,dir){
 const size=bytes.readUInt32LE(12)
 const json=JSON.parse(bytes.subarray(20,20+size))
 const parts=[bytes.subarray(28+size)]
 let length=parts[0].length
 json.images=[];json.textures=[]
 function attach(key,ext='jpg'){
   const image=fs.readFileSync(dir+'/'+key+'.'+ext)
   const view=json.bufferViews.push({buffer:0,byteOffset:length,byteLength:image.length})-1
   const pad=Buffer.alloc((4-image.length%4)%4)
   parts.push(image,pad);length+=image.length+pad.length
   const source=json.images.push({name:key,mimeType:ext==='png'?'image/png':'image/jpeg',bufferView:view})-1
   return {index:json.textures.push({source})-1}
 }
 for(const m of json.materials){
   if(m.name==='leaves'){
     m.pbrMetallicRoughness.baseColorTexture=attach('branches','png')
     m.alphaMode='MASK'
     m.alphaCutoff=.33
   }
   if(!['cladding','masonry','oak'].includes(m.name))continue
   m.pbrMetallicRoughness.baseColorTexture=attach(m.name)
   if(m.name!=='oak')m.normalTexture=attach(m.name+'-normal')
 }
 json.buffers[0].byteLength=length
 const data=Buffer.from(JSON.stringify(json))
 const text=Buffer.concat([data,Buffer.alloc((4-data.length%4)%4,32)])
 const header=Buffer.from(bytes.subarray(0,20))
 header.writeUInt32LE(28+text.length+length,8)
 header.writeUInt32LE(text.length,12)
 const chunk=Buffer.from(bytes.subarray(20+size,28+size))
 chunk.writeUInt32LE(length,0)
 return Buffer.concat([header,text,chunk,...parts])
}

export async function buildingGLB(dir,detail,features,plans,box){
 const scene=new T.Scene()
 const mats=new Map()
 for(const [zone,bucket] of Object.entries(detail)){
   if(zone==='plaza')continue
   const buildings=new Map()
   for(const {id,geometry} of bucket){
     if(!buildings.has(id))buildings.set(id,new Map())
     const key=category(geometry.userData.source)
     const byMaterial=buildings.get(id)
     if(!byMaterial.has(key))byMaterial.set(key,[])
     byMaterial.get(key).push(geometry)
   }
   for(const [id,byMaterial] of buildings){
     const f=features[id],root=new T.Group()
     root.name=f.name
     scene.add(root)
     const plan=plans.find(p=>p.id===f.id)
     if(plan)for(const [x,y,z,w,h,d,c,r,level] of plan.blocks){
       const key=[0xb47948,0xd9ac76].includes(c)?'oak':'plain'
       const tag=key+':'+level
       if(!byMaterial.has(tag))byMaterial.set(tag,[])
       byMaterial.get(tag).push(box(0,0,0,w,h,d,c).rotateX(r).translate(x+plan.x,y+plan.base,z+plan.z))
     }
     for(const [tag,pieces] of byMaterial){
       const [key,level]=tag.split(':')
       if(!mats.has(key))mats.set(key,new T.MeshStandardMaterial({name:key,vertexColors:true,side:T.DoubleSide,
         roughness:key==='glass'?.17:key==='metal'?.37:.79,metalness:key==='metal'?.6:key==='glass'?.22:0}))
       const g=mergeGeometries(pieces)
       if(['masonry','cladding','oak'].includes(key))project(g,key)
       const m=new T.Mesh(g,mats.get(key))
       m.name=(level===undefined?'外立面':['首层','二层','顶板'][level])+' · '+key
       root.add(m)
     }
   }
 }
 const raw=await new GLTFExporter().parseAsync(scene,{binary:true})
 const bytes=pack(Buffer.from(raw),dir)
 const report=await validateBytes(bytes)
 console.log('PBR',scene.children.length,bytes.length,report.issues.numErrors,report.issues.numWarnings)
 if(report.issues.numErrors||report.issues.numWarnings)throw Error(JSON.stringify(report.issues.messages.filter(m=>m.severity<2).slice(0,2)))
 fs.writeFileSync(dir+'/buildings.glb',bytes)
}

export async function forestGLB(dir,spec){
 const {treeGeometry}=await import('../site/xtu/forest.js')
 const wood=new T.MeshStandardMaterial({name:'bark',roughness:.9,vertexColors:true,side:T.DoubleSide})
 const leaf=new T.MeshStandardMaterial({name:'leaves',roughness:.85,vertexColors:true,side:T.DoubleSide})
 const models=new Map(),scene=new T.Scene()
 for(const [key,x,y,z,s,yaw] of spec.items){
   if(spec.models[key].group!=='trees')continue
   if(!models.has(key)){
     const [stem,crown]=treeGeometry(key,true)
     const rgb=crown.attributes.color.array
     for(let i=0;i<rgb.length;i++)rgb[i]=Math.min(1,rgb[i])
     const uv=crown.attributes.uv
     for(let k=0;k<uv.count;k++)uv.setY(k,1-uv.getY(k))
     const tree=new T.Group()
     tree.add(new T.Mesh(stem,wood),new T.Mesh(crown,leaf))
     models.set(key,tree)
   }
   const tree=models.get(key).clone()
   tree.name=key+'-'+scene.children.length
   tree.position.set(x,z,-y)
   tree.rotation.y=yaw
   tree.scale.setScalar(s)
   scene.add(tree)
 }
 const raw=await new GLTFExporter().parseAsync(scene,{binary:true})
 const bytes=pack(Buffer.from(raw),dir)
 const report=await validateBytes(bytes)
 console.log('Forest',scene.children.length,models.size,bytes.length,report.issues.numErrors,report.issues.numWarnings)
 if(report.issues.numErrors||report.issues.numWarnings)throw Error(JSON.stringify(report.issues.messages.filter(m=>m.severity<2).slice(0,2)))
 fs.writeFileSync(dir+'/forest.glb',bytes)
 return scene
}
