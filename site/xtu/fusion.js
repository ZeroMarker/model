import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {nature} from './nature.js'
import {life} from './life.js'
import {forest} from './forest.js'
import {ambient,surface} from './real.js'
import {roomsScene} from './inside.js'
import {navigation,traffic} from './fusion-space.js'
import {groundSampler} from './path.js'

export function fusion({data,scene,model,light,renderer,camera,h,invalidate}){
 const f=data.fusion,$=id=>document.getElementById(id)
 const nav=navigation(data),clock={value:0},night={value:0}
 for(const r of Object.values(f.audit||{})){
  if(!r.sign)continue
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=96
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#ffedc1';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='bold 72px Microsoft YaHei, sans-serif'
  ctx.fillText(r.name,384,48,724)
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace
  const [x,y,z]=r.sign.point,[a,b]=r.frontVector
  const sign=new T.Mesh(new T.PlaneGeometry(r.sign.width,.84),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}))
  sign.position.set(x,z,-y);sign.rotation.y=Math.atan2(a,-b)
  sign.raycast=()=>{};scene.add(sign)
 }
 const geometry=mergeGeometries(model.children.slice(0,7).map(o=>o.geometry))
 geometry.setIndex(Array.from({length:geometry.attributes.position.count},(_,i)=>i))
 const sample=groundSampler(geometry,{items:[]},{items:[]})
 const ground=(x,z)=>{const y=sample(x,z);return Number.isFinite(y)?y:h(x,-z)}
 const trafficLayer=life({scene,camera,clock,invalidate,traffic:traffic(data),unit:1.55,track(){}})
 trafficLayer.ready(ground)
 const layers=[f.nature,f.lights]
 for(const spec of layers){
  for(const r of spec.items)if(!['荷花','荷叶'].includes(r[0]))r[3]=ground(r[1],-r[2])
  nature(spec,scene,clock).update(true,1)
 }
 const loader=new T.TextureLoader()
 const texture=key=>{
  const t=loader.load(f.images[key],invalidate)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4
  return t
 }
 const leaf=texture('branches'),detail=texture('surfaces')
 leaf.colorSpace=T.SRGBColorSpace
 const trees=forest(scene,f.nature,leaf,clock,detail)
 const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)
 white.needsUpdate=true
 const uniforms={detailMap:{value:detail},finish:{value:1},contactMap:{value:white},night}
 function building(mat){
  const orig=mat.onBeforeCompile
  mat.onBeforeCompile=(shader,r)=>{
   orig.call(mat,shader,r)
   shader.fragmentShader='uniform float night;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   if(diffuseColor.b>diffuseColor.r*1.55 && diffuseColor.g>diffuseColor.r*1.35){
     vec3 block=floor(surfaceP/vec3(9.,4.7,9.));
     float lit=step(.38,fract(sin(dot(block,vec3(13.4,5.7,24.6)))*873.1));
     outgoingLight+=vec3(.8,.53,.24)*night*lit;
   }
   #include <opaque_fragment>`)
  }
  surface(mat,'wall',uniforms)
 }
 const remaining=model.getObjectByName('建筑')
 if(remaining)building(remaining.material)
 const grass=texture('grass')
 model.getObjectByName('地表').material.onBeforeCompile=s=>{
  s.uniforms.grass={value:grass}
  s.vertexShader='varying vec2 turf;\n'+s.vertexShader.replace('#include <begin_vertex>','turf=position.xz;\n#include <begin_vertex>')
  s.fragmentShader='varying vec2 turf;uniform sampler2D grass;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    outgoingLight*=.94+.79*(texture2D(grass,turf*.27).r-.5)+.38*(texture2D(grass,turf*.019).r-.5);
    #include <opaque_fragment>`)
 }
 for(const name of ['步道','车道'])surface(model.getObjectByName(name).material,'paving',uniforms)
 for(const r of nav.rooms){
  const group=new T.Group()
  group.matrixAutoUpdate=false;group.matrix.copy(r.matrix);scene.add(group)
  roomsScene(group,[r.p])(true,1)
  group.traverse(o=>{if(o.isInstancedMesh)surface(o.material,'interior',uniforms)})
 }
 let shell
 function loadShell(bytes){
 new GLTFLoader().parse(bytes.buffer,'',res=>{
  shell=res.scene
  const mats=new Set()
  shell.traverse(o=>{
   if(!o.isMesh||mats.has(o.material)||!o.material.vertexColors)return
   mats.add(o.material);building(o.material)
  })
  scene.add(shell);document.body.dataset.fused='true';invalidate()
 },e=>{document.body.dataset.fused='error';window.xtuError?.(e);console.error(e)})
 }
 const source=f.shell
 delete f.shell
 if(source instanceof Promise)source.then(loadShell).catch(window.xtuError)
 else loadShell(typeof source==='string'?Uint8Array.from(atob(source),c=>c.charCodeAt(0)):source)
 const water=model.getObjectByName('水面')
 water.material.onBeforeCompile=s=>{
  s.uniforms.tide=clock
  s.vertexShader='varying vec2 lake;\n'+s.vertexShader.replace('#include <begin_vertex>','lake=position.xz;\n#include <begin_vertex>')
  s.fragmentShader='varying vec2 lake;uniform float tide;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   float wave=sin(lake.x*.9+tide*1.31+sin(lake.y*1.71+tide))+sin(lake.y*3.1+tide*1.9+sin(lake.x*2.51));
   outgoingLight*=1.+.07*wave;
   outgoingLight+=vec3(.21,.29,.34)*smoothstep(1.73,2.,wave);
   #include <opaque_fragment>`)
 }
 const hemi=scene.children.find(o=>o.isHemisphereLight)
 const bulbs=new T.BufferGeometry()
 bulbs.setAttribute('position',new T.Float32BufferAttribute(f.lights.items.flatMap(([,x,y,z])=>[x,z+7.21,-y+1.5]),3))
 const dots=new T.Points(bulbs,new T.PointsMaterial({color:0xffdf8d,size:1.4,blending:T.AdditiveBlending,transparent:true}))
 dots.visible=false;scene.add(dots)
 const nearby=Array.from({length:5},()=>{const l=new T.PointLight(0xffd99a,0,18,1.6);scene.add(l);return l})
 $('day').onclick=()=>{
  night.value=1-night.value;dots.visible=!!night.value
  $('day').textContent=night.value?'日景':'夜景'
  hemi.intensity=night.value?.31:1.85;light.intensity=night.value?.18:1.68
  scene.background.set(night.value?0x101e34:0xd4e9ef)
  invalidate()
 }
 const ao=ambient(renderer)
 function update(t,cam,flat,walking=false){
  const active=trafficLayer.render(t,!flat,1)
  trees(cam,walking?'walk':window.xtuCompact||innerWidth<760?'auto':'high',1)
  for(const l of nearby)l.intensity=0
  if(night.value&&!flat){
   const dist=([,x,y])=>(x-cam.position.x)**2+(y+cam.position.z)**2
   f.lights.items.filter(r=>dist(r)<2500).sort((a,b)=>dist(a)-dist(b)).slice(0,5).forEach(([,x,y,z],i)=>{
    nearby[i].position.set(x,z+6.8,-y+1.5);nearby[i].intensity=48
   })
  }
  return active&&cam.position.y<600
 }
 function draw(cam){
  if(cam.isPerspectiveCamera&&cam.position.y<300&&$('quality').checked)ao(scene,cam,'auto')
  else renderer.render(scene,cam)
 }
 return {nav,ground,update,draw,pick:ray=>shell&&ray.intersectObject(shell,true)[0]}
}
