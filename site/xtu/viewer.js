import * as T from 'three'
import {roomsScene} from './inside.js'
import {realism} from './real.js'
import {life} from './life.js'
import {walker} from './walk.js'
import {lighting} from './lighting.js'
import {nature} from './nature.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const $=id=>document.getElementById(id)
const {manifest:{landmarks,textures,plans,dynamic,grid,lakes,streets,facade,features,tiles,terrain,raster,nature:plants},embedded}=JSON.parse($('data').textContent)
$('data').remove()
const zones={center:'中心教学区',north:'北区',east:'东区',west:'西区',south:'南区',plaza:'南门广场'}
const poses={
  grove:[[32,8.95,-242.5],[15,10,-248]],
  qin:[[433,136,-83],[264,1,-250]],pond:[[-177,64,-86],[-112,1,-173]],
  lotus:[[-118,3.9,-187],[-126,.47,-200]],mount:[[300,99,-403],[146,2,-523]],
  magnolia:[[8,6.3,-148],[15,2.85,-164]],
  lib:[[20,29,-180],[-13,13,-269]],office:[[82,31,-29],[51,12,-115]],
  teach1:[[50,46,-114],[40,9,-180]],teach2:[[-241,41,-199],[-200,9,-277]],
  teach3:[[-69,38,-447],[-94,11,-553]],gate:[[9,3,42],[0,8,0]],
  'square-south':[[86,140,193],[3,0,68]],reverse:[[-12,6,-6],[4,4,78]]
}
const entries={
 lib:[[-4,8,-239],[-13,10,-264]],office:[[60,5,-88],[53,5,-107]],
 teach1:[[26,7,-147],[40,6,-173]],teach2:[[-191,6,-244],[-200,5,-266]],
 teach3:[[-86,6,-523],[-94,6,-550]]
}
if(facade)Object.assign(poses,{
 lib:[[13,23,-182],[-13,14,-266]],office:[[75,17,-32],[51,12,-112]],
 teach1:[[29,16,-102],[40,9,-174]],teach2:[[-174,20,-196],[-200,10,-270]],
 teach3:[[-79,20,-461],[-94,11,-552]]
})
if(landmarks)Object.assign(poses,{
 teach1:[[18,14,-134],[40,9,-174]],
 office:[[70,21,-32],[56,11,-106]],
 gate:[[3,4,43],[0,8,0]]
})
const scene=new T.Scene(), camera=new T.PerspectiveCamera(45,1,.3,6500)
scene.background=new T.Color(0xe2ece7)
const renderer=new T.WebGLRenderer({antialias:true,alpha:false})
$('map').append(renderer.domElement)
const controls=new OrbitControls(camera,renderer.domElement)
controls.minDistance=8
controls.maxDistance=3700
controls.maxPolarAngle=Math.PI*.485
controls.screenSpacePanning=false
const sun=new T.DirectionalLight(0xfff4dc,2.1)
sun.position.set(60,85,35)
scene.add(sun,new T.HemisphereLight(0xeaf5ff,0xe7e1ce,1.56))
const loader=new GLTFLoader()
const streetLayer=streets?nature(streets,scene):null
let roadsOn=true
if(streets){
 for(const [id,view] of Object.entries(streets.views))poses[id]=view.map(([x,y,z])=>[x,z,-y])
 $('streetRow').hidden=false
 $('roads').onclick=()=>{
  if(reliefMode!=='model'){roadsOn=true;$('model').click()}
  else{roadsOn=!roadsOn;applyRelief()}
 }
}
const clock=dynamic?{value:0}:null
const garden=plants?nature(plants,scene,clock):null
let planting=true
const pins=new Map(), nav=document.querySelector('nav')
const cache=new Map(), pending=new Set(), errors=new Set()
let overview,selected=-1,mode='home',active='',wanted='',timer,labels=true,frame=0
const target=controls.target
const index=id=>features.findIndex(f=>f.id===id)
function button(parent,text,action){
 const b=document.createElement('button')
 b.textContent=text
 b.onclick=action
 parent.append(b)
 return b
}
for(const [key,text] of Object.entries({home:'全校',lib:'图书馆',office:'办公楼',teach1:'一教',teach2:'二教',teach3:'三教',gate:'拱门',reverse:'回望','square-south':'广场'})){
 const i=index(key==='reverse'?'square-south':key)
 const b=button(nav,text,()=>focusOn(i,key))
 b.dataset.key=key
}
for(const key of [...(garden?['qin','pond','mount']:[]),'lib','office','teach1','teach2','teach3','gate','gym','energy','foreign','info']){
 const i=index(key)
 if(i>=0)pins.set(i,button($('pins'),features[i].name,()=>focusOn(i)))
}
// Elevations in the original raster are in metres. Mesh positions use the
// original XTU drawing grid, with local Y-up after glTF conversion.
let factor=1, reliefMode='model', hiddenBuildings=false, lines=false
const saved=new WeakMap()
function rawOffset(x,z){
 const {georef:g,grid}=raster
 const [a,b,c,d]=g.transform
 const u=(g.origin[0]+(a*x+b*z+c)/g.meters_per_degree[0]-112)*3600-3000
 const v=(28-g.origin[1]-(b*x-a*z+d)/g.meters_per_degree[1])*3600-330
 const j=Math.floor(u),i=Math.floor(v)
 function row(k){return grid[k][j]*(1-u+j)+grid[k][j+1]*(u-j)}
 return (row(i)*(1-v+i)+row(i+1)*(v-i)-terrain.datum_m)/terrain.scale
}
const reliefShader=new T.ShaderMaterial({
 side:T.DoubleSide,vertexColors:true,
 uniforms:{waveTime:clock||{value:0},green:{value:0},shade:{value:garden?.texture??null},datum:{value:terrain?.datum_m??0},units:{value:terrain?.scale??1},contours:{value:0},graded:{value:0}},
 vertexShader:`
 varying float h;
 varying vec3 world;
 varying vec3 base;
 uniform float datum,units;
 void main(){
    h=position.y*units+datum;
    world=(modelMatrix*vec4(position,1.)).xyz;
    base=color.rgb;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`,
 fragmentShader:`
 varying float h;
 varying vec3 world;
 varying vec3 base;
 uniform float contours,graded,green,waveTime;
 uniform sampler2D shade;
 void main(){
    vec3 norm=normalize(cross(dFdx(world),dFdy(world)));
    if(norm.y<0.)norm=-norm;
    vec3 ramp=mix(vec3(.045,.22,.21),vec3(.25,.51,.31),smoothstep(45.,68.,h));
    ramp=mix(ramp,vec3(.85,.73,.35),smoothstep(66.,87.,h));
    ramp=mix(ramp,vec3(.55,.165,.068),smoothstep(86.,110.,h));
    bool water=base.b>base.g+.08;
    bool park=base.g>base.r+.1 && base.g>base.b+.09;
    vec3 c=graded>0.5 ? ramp : base;
    if(graded==1. && !park)c=water?vec3(.055,.39,.62):mix(base,ramp,.23);
    c*=.48+.72*max(0.,dot(norm,normalize(vec3(.65,.74,.42))));
    if(green>.5){
      vec2 uv=(world.xz+vec2(512.,840.))/vec2(1024.,1152.);
      float dapple=texture2D(shade,uv).r;
      if(water){
        float ripple=sin(world.z*6.+sin(world.x*2.3+world.z)+waveTime*1.7)*.008+sin(world.x*.53+world.z*2.7-waveTime*1.1)*.006;
        ripple*=1.-smoothstep(.08,.57,fwidth(world.z));
        ripple+=.007*sin(world.z*1.35+sin(world.x*.27)+world.x*.3);
        c=mix(vec3(.032,.205,.25),vec3(.1,.38,.39),.46+.21*sin(world.z*.05+world.x*.03))+vec3(ripple);
      }else if(park){
        float patchiness=sin(world.x*.071)*cos(world.z*.099)+.4*sin(world.x*.13-world.z*.19);
        c*=vec3(.88,.92,.66)*(.96+patchiness*.06);
        float meadow=sin(world.z*.31+world.x*.063)*cos(world.x*.28+sin(world.z*.15));
        c+=vec3(.036,.04,.011)*smoothstep(.13,.88,meadow);
      }
      c*=dapple;
    }
    if(contours>.5 && !(water&&graded<2.)){
      float dx=max(fwidth(h),.0001);
      float dist=abs(mod(h+2.5,5.)-2.5);
      float stroke=1.-smoothstep(dx*.25,dx*1.22,dist);
      if(dx>.0001)c=mix(c,vec3(.032,.085,.07),stroke*.72);
    }
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
 }`
})
const lights=lakes?lighting({scene,camera,renderer,sun,streets,lakes,reliefShader,invalidate,clock}):null
if(lights){
 $('tour').hidden=true
 $('mirror').hidden=false
 poses.mirror=[[286,7,-206],[267,4,-263]]
}
function deform(mesh){
 const g=mesh.geometry,p=g.attributes.position
 if(!saved.has(mesh)){
   const y=Float32Array.from({length:p.count},(_,i)=>p.getY(i))
   const offsets=new Float32Array(p.count)
   if(mesh.name==='ground'||mesh.name==='edge'){
     for(let i=0;i<p.count;i++)offsets[i]=rawOffset(p.getX(i),p.getZ(i))
   }else{
     let first=0
     for(const [end,id] of mesh.userData.ranges){
       const level=typeof id==='object'?id.height:features[id]?.base||0
       for(let k=first;k<end*3;k++)offsets[g.index.getX(k)]=level
       first=end*3
     }
   }
   saved.set(mesh,{y,offsets})
 }
 const {y,offsets}=saved.get(mesh)
 if(mesh.name==='ground'||mesh.name==='edge'){
   const bottom=(terrain.min_m-terrain.datum_m)/terrain.scale-1
   for(let i=0;i<p.count;i++)p.setY(i,reliefMode==='dsm'&&y[i]>bottom?offsets[i]:y[i])
   mesh.scale.y=factor
   if(mesh.name==='ground')mesh.material=reliefShader
 }else{
   for(let i=0;i<p.count;i++)p.setY(i,y[i]+(factor-1)*offsets[i])
 }
 p.needsUpdate=true
 g.computeBoundingSphere()
}
const rooms=plans?roomsScene(scene,plans):null
const real=textures?realism({textures,scene,camera,renderer,clock,plants,reliefShader,invalidate}):null
function applyRelief(){
 if(!terrain)return
 if(garden){
   const show=planting&&reliefMode==='model'&&!!overview
   garden.update(show,factor)
   if(streetLayer){
     streetLayer.update(roadsOn&&reliefMode==='model'&&!!overview,factor)
     $('roads').setAttribute('aria-pressed',roadsOn&&reliefMode==='model')
   }
   reliefShader.uniforms.green.value=show?1:0
   $('plants').setAttribute('aria-pressed',planting&&reliefMode==='model')
 }
 const bare=hiddenBuildings||reliefMode==='dsm'
 rooms?.(!bare&&active==='center',factor)
 $('hide').disabled=reliefMode==='dsm'
 $('hide').textContent=bare?'显示建筑':'隐藏建筑'
 $('readout').textContent=reliefMode==='dsm'?'含树冠与屋顶 · 点选地面读数':'点击地面查看估算高程'
 for(const key of ['model','grade','dsm'])$(key).setAttribute('aria-pressed',key===reliefMode)
 $('contours').setAttribute('aria-pressed',lines)
 reliefShader.uniforms.contours.value=lines?1:0
 reliefShader.uniforms.graded.value={model:0,grade:1,dsm:2}[reliefMode]
 if(!overview)return
 for(const root of [overview,...cache.values()])root.traverse(mesh=>{
   if(!mesh.isMesh)return
   deform(mesh)
   if(mesh.name!=='ground'&&mesh.name!=='edge')mesh.visible=!bare&&(root!==overview||mesh.name!==active)
 })
 invalidate()
}
if(terrain){
 if(location.hash==='#terrain'){
   factor=4
   $('factor').value='4'
   reliefMode='grade'
   hiddenBuildings=true
   labels=false
   $('labels').setAttribute('aria-pressed',false)
   lines=true
 }
 $('relief').hidden=$('credits').hidden=false
 document.title='湘潭大学 · 校园地形'
 for(const key of ['model','grade','dsm'])$(key).onclick=()=>{
   reliefMode=key
   if(key==='model'){hiddenBuildings=false;lines=false}
   if(key==='grade')lines=true
   applyRelief()
 }
 $('factor').onchange=()=>{
    const before=factor
    factor=Number($('factor').value)
    const delta=(features[selected]?.base||0)*(factor-before)
    target.y+=delta
    camera.position.y+=delta
    controls.update()
    applyRelief()
 }
 $('contours').onclick=()=>{lines=!lines;applyRelief()}
 $('hide').onclick=()=>{hiddenBuildings=!hiddenBuildings;applyRelief()}
 applyRelief()
}

if(garden){
 document.body.classList.add('landscape')
 document.title=lakes?'湘潭大学 · 光影校园':streets?'湘潭大学 · 校园街景':facade?'湘潭大学 · 建筑立面':'湘潭大学 · 山水校园'
 $('scenery').hidden=false
 $('plants').onclick=()=>{
   if(reliefMode!=='model'){planting=true;$('model').click()}
   else{planting=!planting;applyRelief()}
 }
 for(const b of document.querySelectorAll('[data-place]'))b.onclick=()=>focusOn(index(b.dataset.place))
}
function markers(){
 const rects=[]
 const list=[...pins.entries()].sort(([a],[b])=>Number(b===selected)-Number(a===selected))
 for(const [i,b] of list){
   const f=features[i]
   const p=new T.Vector3(f.x,f.h+2+(f.base||0)*factor,f.z).project(camera)
   const x=(p.x+1)*innerWidth/2,y=(1-p.y)*innerHeight/2
   const w=f.name.length*6+14
   const skip=(f.scenic&&(reliefMode!=='model'||selected===i))||(selected!==-1&&selected!==i&&camera.position.distanceTo(target)<340)||!labels||!overview||Math.abs(p.z)>1||x<w||x>innerWidth-w||
     y<(innerWidth<=760?(garden?373:terrain?310:210):42)||y>innerHeight-105||
     (innerWidth>760&&x-w<326&&y<(garden?616:terrain?530:390))||
     rects.some(([a,c,r])=>Math.abs(a-x)<r+w&&Math.abs(c-y)<36)
   b.hidden=skip
   if(skip)continue
   rects.push([x,y,w])
   b.style.left=x+'px'
   b.style.top=y+'px'
   b.setAttribute('aria-pressed',i===selected)
 }
}
let following=false
function follow(value){
 if(following===value)return
 following=value
 $('busCam').setAttribute('aria-pressed',String(value))
 $('busCam').textContent=value?'停止跟随':'跟随校园巴士'
}
const activity=dynamic?life({scene,camera,grid,clock,invalidate,track(x,y,z,angle){
 if(!following)return
 const c=Math.cos(angle),s=Math.sin(angle)
 const portrait=camera.aspect<.85
 const back=portrait?11:8,side=portrait?1.55:3
 camera.position.set(x-back*c-side*s,y+(portrait?4.2:3.45),z-back*s+side*c)
 target.set(x+c,y+1,z+s)
 camera.lookAt(target)
 updateZone()
}}):null
if(activity){
 document.body.classList.add('live')
 $('busCam').hidden=false
 $('busCam').onclick=()=>{
   if(following){follow(false);return}
   focusOn(index('street'))
   selected=-1
   follow(true)
   $('title').textContent='校园巴士'
   $('description').textContent='教学区环线演示 · 拖动画面即可停止跟随。'
   invalidate()
 }
 for(const event of ['pointerdown','wheel'])renderer.domElement.addEventListener(event,()=>follow(false),true)
}
let beforeWalk
const walk=grid?walker({plans,grid,features,terrain,streets,plants,camera,controls,canvas:renderer.domElement,
 enter(){
   if(activity)follow(false)
   beforeWalk=[selected,selected<0?'home':mode]
   selected=-1
   planting=roadsOn=true
   factor=1;$('factor').value='1'
   $('model').click()
   return beforeWalk[0]
 },
 leave(){resize();focusOn(...beforeWalk)},
 changed(){updateZone();invalidate()}
}):null
if(walk){document.body.classList.add('canWalk');document.title=dynamic?'湘潭大学 · 动态校园':'湘潭大学 · 校园漫游'}
function draw(now){
 frame=0
 if(following&&reliefMode!=='model')follow(false)
 const running=activity?.render(now,reliefMode==='model',factor)
 camera.near=walk?.active ? .055 : Math.max(.35,camera.position.distanceTo(target)*.026)
 camera.updateProjectionMatrix()
 lights?.update(target,factor,reliefMode==='model',roadsOn)
 if(real)real.render(reliefMode==='model',factor)
 else renderer.render(scene,camera)
 if(!walk?.active)markers()
 if(running)invalidate()
}
function invalidate(){if(!frame)frame=requestAnimationFrame(draw)}
async function load(key){
 const tile=tiles[key]
 let bytes
 if(embedded){
   bytes=Uint8Array.from(atob(embedded[key]),v=>v.charCodeAt(0)).buffer
 }else{
   const response=await fetch(tile.file,{signal:AbortSignal.timeout(15000)})
   if(!response.ok)throw Error('HTTP '+response.status)
   bytes=await response.arrayBuffer()
 }
 if(bytes.byteLength!==tile.bytes) throw Error('Incomplete model')
 if(crypto.subtle){
   const digest=await crypto.subtle.digest('SHA-256',bytes)
   const hex=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
   if(hex!==tile.sha256)throw Error('Model checksum mismatch')
 }
 const group=(await loader.parseAsync(bytes,'')).scene
 lights?.prepare(group,key)
 real?.prepare(group,key)
 return group
}
function status(){
 const failed=errors.has(overview?wanted:'overview')
 $('retry').hidden=!failed
 $('status').textContent=!overview?(failed?'全校模型加载失败':'正在载入校园…'):
 failed?'分区加载失败，已保留简模':!wanted?'全校简模 · 靠近建筑载入细节':
 active===wanted?zones[active]+' · 细节已载入':'正在载入'+zones[wanted]+'…'
 document.body.dataset.state=failed?'error':!overview?'loading':active===wanted?(active||'overview'):'loading'
}
function swap(key){
 if(active===key)return
 if(active){
   overview.getObjectByName(active).visible=!hiddenBuildings&&reliefMode!=='dsm'
   scene.remove(cache.get(active))
 }
 active=key
 rooms?.(key==='center'&&!hiddenBuildings&&reliefMode==='model',factor)
 if(key){
   overview.getObjectByName(key).visible=false
   scene.add(cache.get(key))
   applyRelief()
 }
 invalidate()
}
async function fetchZone(key){
 if(!key||cache.has(key)||pending.has(key)||errors.has(key))return
 pending.add(key)
 try{
   const group=await load(key)
   cache.set(key,group)
   if(wanted===key)swap(key)
 }catch(e){errors.add(key);console.warn(key,e.message)}
 finally{pending.delete(key);status()}
}
function updateZone(){
 if(!overview)return
 const dist=camera.position.distanceTo(target)
 let key=''
 if(dist<Math.max(335,innerWidth<760?620:0)||(features[selected]?.scenic&&dist<1050)){
   let best=170
   for(const f of features){
     const d=Math.hypot(f.x-target.x,f.z-target.z)
     if(d<best){key=f.zone;best=d}
   }
   const chosen=features[selected]
   if(chosen&&Math.hypot(chosen.x-target.x,chosen.z-target.z)<24)key=chosen.zone
 }
 if(plans&&walk?.active&&plans.some(p=>Math.abs(camera.position.x-p.x)<16&&Math.abs(camera.position.z-p.z)<30))key='center'
 if(key===wanted)return
 wanted=key
 clearTimeout(timer)
 swap(cache.has(key)?key:'')
 status()
 if(key)timer=setTimeout(()=>fetchZone(key),110)
}
controls.addEventListener('change',()=>{updateZone();invalidate()})
function focusOn(i,key=features[i]?.id||'home',close=false){
 if(activity)follow(false)
 if(facade){
   $('entry').hidden=!entries[key]
   $('entry').textContent=close?'查看全楼':'门厅近景'
   $('entry').onclick=()=>focusOn(i,key,!close)
   if(entries[key]&&(hiddenBuildings||reliefMode!=='model'))$('model').click()
 }
 selected=i
 mode=key
 const f=features[i]
 if(f?.scenic){
   if(streets?.views[key])roadsOn=true
   planting=true
   if(reliefMode!=='model')$('model').click()
   if(factor!==1){$('factor').value='1';$('factor').onchange()}
   applyRelief()
 }
 const mobile=innerWidth<=760
 const {x=0,z=0,h=0,w=0}=f||{}
 const r=Math.max(w*1.28,h*2,35)
 const [eye,aim]=(close?entries[key]:poses[key])||(f?[[x+r*.33,h+r*.52,z+r],[x,h*.48,z]]:
   [mobile?[24,1510,225]:[305,1310,765],[-7,0,-258]])
 target.fromArray(aim)
 camera.position.fromArray(eye).sub(target)
 const distanceFactor=key==='grove'||key==='mirror'||streets?.views[key]?1:close&&mobile?1.35:key==='magnolia'&&mobile?1.54:f?Math.max(1,1.18/camera.aspect):mobile?.89/camera.aspect:Math.max(.88,1.08/(camera.aspect-240/innerHeight))
 camera.position.multiplyScalar(distanceFactor).add(target)
 const lift=(f?.base||0)*factor
 camera.position.y+=lift
 target.y+=lift
 if(mobile&&!f)camera.position.y=Math.min(camera.position.y,3130)
 if(mobile&&key!=='grove'&&key!=='mirror'&&!streets?.views[key]&&!close&&f&&f.zone!=='plaza'&&key!=='lotus'&&key!=='magnolia')camera.position.y+=40
 if(mobile&&key==='lotus')camera.position.y+=8
 if(mobile&&key==='magnolia')camera.position.y+=1.5
 controls.update()
 $('zone').textContent=f?zones[f.zone]:'全校概览'
 $('title').textContent=key==='reverse'?'广场回望':f?.name||'校园全景'
 $('description').textContent=!f?'点选建筑查看近景，拖动旋转，滚轮或双指缩放。':
 landmarks?.[key]?.note?landmarks[key].note:f.scenic?({grove:'近看枝叶、墙面和步道，可切换画质及环境光遮蔽。',mirror:'平面倒影随视角变化，近岸可见水纹。',street:'道路与铺装随地形起伏，斑马线为方案示意。',lane:'路灯、座椅及步行导向牌按道路条件布置。',parking:'示意停车位与车辆，未核实实际停车规则。',qin:'跨湖栈桥与沿岸游道按航拍和地图示意布置。',pond:'沿岸可见垂柳、芦苇、砾石与荷叶。',lotus:'荷花与荷叶采用盛花期示意造型。',mount:'乔木与林下灌丛随坡面分布。',magnolia:'一教前的玉兰采用春季花色。'}[key]):
 f.zone==='plaza'?'校名用楷体代排，铜像为轮廓示意。':key==='teach2'?'楼体按平面图排布，立面和层数为推定。':
 poses[key]?'外观参考校方照片，尺寸与背面为估算。':'按底图和楼群规律生成，编号仅用于模型定位。'
 for(const b of document.querySelectorAll('[data-place]'))b.setAttribute('aria-pressed',b.dataset.place===key)
 for(const b of nav.children)b.setAttribute('aria-pressed',b.dataset.key===mode)
 $('search').value=''
 $('results').hidden=true
 $('search').blur()
 updateZone()
 invalidate()
}
function resize(){
 renderer.setSize(innerWidth,innerHeight,false)
 renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<=760?1.5:2))
 camera.aspect=innerWidth/innerHeight
 if(!walk?.active)camera.setViewOffset(innerWidth,innerHeight,innerWidth>760?-122:0,innerWidth<=760?(garden?-90:terrain?-58:-36):0,innerWidth,innerHeight)
 camera.updateProjectionMatrix()
 invalidate()
}
window.addEventListener('resize',resize)
$('home').onclick=()=>focusOn(-1)
for(const [key,factor] of [['plus',.74],['minus',1.35]]){
 $(key).onclick=()=>{
  camera.position.sub(target).multiplyScalar(factor).add(target)
  controls.update()
 }
}
$('labels').onclick=()=>{
 labels=!labels
 $('labels').setAttribute('aria-pressed',labels)
 markers()
 invalidate()
}
let portrait=innerWidth<=760
window.addEventListener('resize',()=>{
 if(portrait!==(innerWidth<=760)){portrait=!portrait;if(!walk?.active)focusOn(selected,mode)}
})
const ray=new T.Raycaster()
let start
renderer.domElement.addEventListener('pointerdown',e=>{start=e.isPrimary?[e.clientX,e.clientY]:null})
renderer.domElement.addEventListener('pointerup',e=>{
 if(walk?.active||!overview||!start||e.button!==0||Math.hypot(e.clientX-start[0],e.clientY-start[1])>6)return
 start=null
 ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera)
 const hit=ray.intersectObjects(scene.children,true).find(h=>h.object.visible)
 const id=hit?.object.userData.ranges?.find(([end])=>hit.faceIndex<end)?.[1]
 if(typeof id==='number'&&id>=0)focusOn(id)
 if(terrain&&hit?.object.name==='ground'){
   const height=hit.point.y/factor*terrain.scale+terrain.datum_m
   $('readout').textContent=(reliefMode==='dsm'?'地表插值':'展示高程')+' ≈ '+height.toFixed(1)+' m'
 }
})
function search(){
 const value=$('search').value.trim()
 const results=$('results')
 results.replaceChildren()
 results.hidden=!value
 if(!value)return
 features.forEach((f,i)=>{
  if((f.name+f.id).toLowerCase().includes(value.toLowerCase()))
    button(results,f.name+' · '+zones[f.zone],()=>focusOn(i))
 })
 if(!results.childElementCount)results.textContent='没有匹配的建筑'
}
$('search').oninput=search
$('search').onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing)$('results').firstElementChild?.click()
 if(e.key==='Escape'){$('search').value='';search()}
}
async function boot(){
 errors.delete('overview')
 status()
 try{
  overview=await load('overview')
  scene.add(overview)
  applyRelief()
  const sample=walk?.ready(overview.getObjectByName('ground').geometry)
  activity?.ready(sample)
  if(plans){
    $('insideLinks').hidden=false
    document.title=real?'湘潭大学 · 风景校园':'湘潭大学 · 室内外漫游'
    for(const button of document.querySelectorAll('[data-inside]')){
      button.onclick=()=>{
        const id=button.dataset.inside
        focusOn(index(id))
        walk.visit(id)
      }
      if(location.hash==='#inside-'+button.dataset.inside)button.click()
    }
  }
  if(activity&&location.hash==='#bus')$('busCam').click()
  updateZone()
  invalidate()
 }catch(e){errors.add('overview');console.warn(e.message)}
 status()
}
$('retry').onclick=()=>{
 if(!overview)return boot()
 errors.delete(wanted)
 status()
 fetchZone(wanted)
}
resize()
focusOn(landmarks&&Object.hasOwn(landmarks,location.hash.slice(1))?index(location.hash.slice(1)):real&&location.hash==='#grove'?index('grove'):lights&&location.hash==='#night'?index('street'):lights&&['#mirror','#lake-night'].includes(location.hash)?index('mirror'):streets?.views[location.hash.slice(1)]?index(location.hash.slice(1)):facade&&entries[location.hash.slice(1)]?index(location.hash.slice(1)):garden&&location.hash==='#qin'?index('qin'):-1)
boot()
