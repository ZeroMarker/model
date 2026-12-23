import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {createCampus,heightMap} from './registered.js'
import {fusion} from './fusion.js'
const $=id=>document.getElementById(id),data=window.xtuData||JSON.parse($('data').textContent)
$('data')?.remove()
const compact=matchMedia('(max-width:760px), (max-height:540px) and (pointer:coarse)')
const mobile=()=>!!$('mobileTitle')&&compact.matches
const renderer=new T.WebGLRenderer({antialias:!mobile(),preserveDrawingBuffer:false})
function resolution(walk){
 const ratio=Math.min(mobile()?(walk?1:1.25):1.6,devicePixelRatio)
 if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio)
}
resolution(false)
if(mobile())$('quality').checked=false
document.body.append(renderer.domElement)
const scene=new T.Scene(),model=createCampus(data),h=heightMap(data),canvas=renderer.domElement
scene.background=new T.Color(0xe2ebe6)
const light=new T.DirectionalLight(0xfff5df,1.68)
light.position.set(-.6,1,.5)
scene.add(model,new T.HemisphereLight(0xfffef8,0xe9ebf5,1.85),light)
const perspective=new T.PerspectiveCamera(44,1,.18,12000),ortho=new T.OrthographicCamera(-1,1,1,-1,1,12000)
let cam=perspective,controls,flat=false,walking=false,show=false,key='home',selected,dirty=true
const fused=data.fusion?fusion({data,scene,model,renderer,light,camera:perspective,h,invalidate:()=>dirty=true}):null
let level=0,route=[],place,tripState=''
const blocks=new Map(data.blocks.map(b=>[b[0],b]))
const legacy=location.protocol==='file:'?'../xtu-match/index.html':'../match/'
const home=[55,-40,2850],spots={home,gate:[...data.gate,125],lib:[21,1,295],office:[160,-257,220],teach1:[100,-143,255],qin:[534,-59,435],pond:[-137,-167,325],west:[-490,-82,540],gym:[792,-405,250]}
const ids={lib:651524248,teach1:198114623,office:198114620,gym:652375914}
const names={home:'全校',gate:'三道拱门',lib:'图书馆',teach1:'一教',office:'办公楼',qin:'琴湖',pond:'画眉潭',west:'西湖',gym:'体育馆'}
const audit=data.fusion?.audit
const inspected=Object.keys(audit||{}).sort((a,b)=>audit[a].index-audit[b].index)
if(audit){
 const row=document.createElement('div')
 row.id='inspect'
 row.innerHTML='<button id="prev" aria-label="上一栋">‹</button><span id="number"></span><button id="next" aria-label="下一栋">›</button>'
 $('select').before(row)
 for(const direction of [-1,1])$(direction<0?'prev':'next').onclick=()=>{
  const i=inspected.indexOf(String(key))
  focus(inspected[(i<0?(direction>0?0:106):i+direction+107)%107])
 }
 const style=document.createElement('style')
 style.textContent='#inspect{display:flex;align-items:center;justify-content:space-between;margin-top:9px;font-size:12px;font-weight:600;color:#11675c}#inspect button{padding:0 12px;font-size:18px}#card{max-height:calc(100dvh - 200px);overflow:auto}#nav button[data-new]{background:#e6f2ec}#nav button[data-new][aria-pressed=true]{background:#11675c}@media(max-width:760px){#card{max-height:42dvh}}'
 document.head.append(style)
 for(const id of [198118724,659070801,651524290,1157857563,1274464601]){
  const b=document.createElement('button')
  b.dataset.key=id;b.dataset.new='1';b.textContent=audit[id].name
  b.onclick=()=>focus(String(id));$('nav').append(b)
 }
}
const pins=[]
function pin(x,y,t,warn=false){
 const e=document.createElement('span')
 e.textContent=t;e.classList.toggle('warn',warn);$('labels').append(e)
 pins.push({p:new T.Vector3(x,h(x,y)+(warn?41:32),-y),e,warn})
}
for(const k in names){
 const b=document.createElement('button');b.textContent=names[k];b.dataset.key=k
 b.onclick=()=>focus(k);$('nav').append(b)
 if(k!=='home')pin(...spots[k].slice(0,2),names[k])
}
for(const [id,name] of [...data.blocks].sort((a,b)=>(a[1]||'龥').localeCompare(b[1]||'龥','zh-CN'))){
 $('select').add(new Option((name||'建筑')+' · '+id,id))
}
const lines=new T.Group()
scene.add(lines)
for(const [k,id,lon,lat,x,y,u,v,d] of data.changes){
 const from=new T.Vector3(x,46,-y),dir=new T.Vector3(u-x,0,y-v).normalize()
 lines.add(new T.ArrowHelper(dir,from,d,0xe55721,Math.min(5,d*.4),Math.min(4,d*.36)))
 pin(u,v,d+' m',true)
}
lines.visible=false
function geo(x,y){
 return (data.origin[0]+x/data.scale[0]).toFixed(6)+'° E　'+(data.origin[1]+y/data.scale[1]).toFixed(6)+'° N'
}
function aspect(){return innerWidth/innerHeight}
function frameDetail(){
 if(!audit)return
 perspective.clearViewOffset()
 if(!walking&&audit[key]&&!$('card').hidden){
  const small=innerWidth<=760
  perspective.setViewOffset(innerWidth,innerHeight,small?0:-125,small?-innerHeight*.115:innerHeight*.041,innerWidth,innerHeight)
 }
 dirty=true
}
function resize(){
 if(mobile()&&controls&&!walking){
  const ratio=perspective.aspect
  if(flat)ortho.zoom*=Math.min(innerWidth,innerHeight)/Math.min(ortho.right*2,ortho.top*2)
  else cam.position.sub(controls.target).multiplyScalar(Math.max(1,.94/aspect())/Math.max(1,.94/ratio)).add(controls.target)
 }
 resolution(walking)
 renderer.setSize(innerWidth,innerHeight)
 perspective.aspect=aspect();perspective.updateProjectionMatrix()
 frameDetail()
 ortho.left=-innerWidth/2;ortho.right=innerWidth/2;ortho.top=innerHeight/2;ortho.bottom=-innerHeight/2;ortho.updateProjectionMatrix()
 dirty=true
}
resize();addEventListener('resize',resize)
function activate(){
 controls?.dispose()
 cam=flat?ortho:perspective
 controls=new OrbitControls(cam,canvas)
 controls.maxPolarAngle=Math.PI*.488;controls.minDistance=5;controls.maxDistance=6100
 controls.enableRotate=!flat;controls.screenSpacePanning=flat
 if(flat)controls.mouseButtons.LEFT=T.MOUSE.PAN
 controls.addEventListener('change',()=>dirty=true)
}
function focus(k){
 if(mobile())sheet(false)
 level=0;route=[];place=null;tripState=''
 if(fused){$('trip').textContent='';$('go').textContent='自动导航'}
 resolution(false)
 walking=false;$('help').hidden=true;$('walk').setAttribute('aria-pressed','false')
 key=k;activate()
 frameDetail()
 const b=blocks.get(ids[k]||+k)
 const rec=audit?.[k]
 const [x,y,r]=spots[k]||(rec?[...rec.center,Math.max(45,b[5]*1.43,rec.height*2.6)]:[...b[2].slice(0,-1).reduce(([x,y],[u,v])=>[x+u/(b[2].length-1),y+v/(b[2].length-1)],[0,0]),Math.max(90,b[5]*2.2)])
 const distance=r*Math.max(1,.94/aspect())*(rec&&innerWidth>760?1.16:1)
 controls.target.set(x,h(x,y)+5,-y)
 if(flat){
  cam.zoom=Math.min(innerWidth,innerHeight)/(.8*r)
  cam.position.set(x,2600,-y+.001)
  cam.updateProjectionMatrix()
 }else if(rec){
  const [a,b]=rec.frontVector||[.25,-.97]
  controls.target.y=rec.base+rec.height*.45
  cam.position.copy(controls.target).add(new T.Vector3(a*.85-b*.33,rec.profile==='union'?.39:.55,-b*.85-a*.33).multiplyScalar(distance))
 }else if(fused&&['lib','teach1','office'].includes(k)){
   controls.target.y+=8
   cam.position.copy(controls.target).add(new T.Vector3(.13,.17,.46).multiplyScalar(distance))
 }else cam.position.copy(controls.target).add((k==='gate'?new T.Vector3(.08,.15,.65):new T.Vector3(.16,.81,.56)).multiplyScalar(distance))
 controls.update()
 const s=data.stats,row=data.changes.find(a=>a[0]===k||+a[1]===b?.[0])
 $('title').textContent=b?.[1]||names[k]||'建筑 '+k
 if($('mobileTitle'))$('mobileTitle').textContent=$('title').textContent
 $('select').value=b?.[0]||''
 $('facts').textContent=k==='home'?[s.area_km2+' km² · '+s.buildings+' 个建筑轮廓',s.segments+' 段道路 · '+s.length_km+' km',s.lakes+' 个水面 · 岸线 '+s.shore_km+' km','影像六点 RMSE  '+s.rmse.map(n=>n.toFixed(2)).join(' → ')+' m'].join('\n'):
 [b?'长 '+b[5]+' m · 宽 '+b[6]+' m':'地图参考位置',b?'长轴方位 '+b[7]+'°（自北顺时针）':'',row?'位置平移 '+row[8]+' m':'',row?.[12]!==''&&row?'影像点偏差 '+row[12]+' m':''].filter(Boolean).join('\n')
 if(audit){
  $('number').textContent=rec?'逐栋查看　'+rec.index+' / 107':'查看新增 107 个对象'
  if(rec){
   const visibility={A:'较清晰',B:'局部可辨',C:'辨识受限'}
   $('facts').textContent=[rec.profile==='cover'?'开放顶棚 · 估高 '+rec.height+' m':rec.levels+' 层 · '+rec.basis+'\n估算层高 '+rec.pitch+' m · 总高约 '+rec.height+' m','屋顶影像'+visibility[rec.quality],rec.finish+'（示意）',rec.reference].filter(Boolean).join('\n')
  }
 }
 if(!fused)$('legacy').href=legacy+(['lib','office','teach1','gate'].includes(k)?'#'+k:'')
 else if(fused.nav.rooms.some(r=>r.p.id===k))$('destination').value=k+'/hall'
 for(const e of $('nav').children)e.setAttribute('aria-pressed',e.dataset.key===k)
 if(selected){scene.remove(selected);selected.geometry.dispose();selected.material.dispose();selected=null}
 if(b&&!fused){
  const z=Math.max(...b[2].map(p=>h(...p)))+b[3]*3.5+.29
  selected=new T.Line(new T.BufferGeometry().setFromPoints(b[2].map(([u,v])=>new T.Vector3(u,z,-v))),new T.LineBasicMaterial({color:0xf25416}))
  scene.add(selected)
 }
 dirty=true
}
$('select').onchange=e=>focus(e.target.value||'home')
$('home').onclick=()=>focus('home')
$('flat').onclick=()=>{flat=!flat;$('flat').setAttribute('aria-pressed',flat);focus(key)}
$('delta').onclick=()=>{
 show=!show;lines.visible=show;$('delta').setAttribute('aria-pressed',show)
 if(show&&!flat)$('flat').click()
 dirty=true
}
function sheet(open){
 $('card').hidden=!open
 $('panel').textContent=open?'收起':mobile()?'工具':'展开'
 $('panel').setAttribute('aria-expanded',open)
 frameDetail()
}
$('panel').onclick=()=>sheet($('card').hidden)
compact.addEventListener('change',()=>sheet(!mobile()))
if($('mobileTitle'))$('mobileTitle').onclick=$('panel').onclick
function inside(p,x,y){
 let c=false
 for(let j=1;j<p.length;j++){
  const [a,b]=p[j-1],[u,v]=p[j]
  if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)c=!c
 }
 return c
}
const barriers=[...(data.fusion?.walls||data.blocks.map(b=>b[2])),...data.water]
const bridges=data.links.filter(l=>l[2])
function free(x,y){
 if(fused)return fused.nav.outdoor(x,-y)
 if(!inside(data.boundary,x,y))return false
 const [gx,gy]=data.gate
 if(Math.abs(y-gy-.05*(x-gx))<1.9&&[-11,0,11].some(u=>Math.abs(Math.abs(x-gx-u)-4.1)<.85))return false
 if(!barriers.some(p=>inside(p,x,y)))return true
 return data.water.some(p=>inside(p,x,y))&&bridges.some(([p,w])=>p.slice(1).some(([a,b],i)=>{
  const [u,v]=p[i],t=T.MathUtils.clamp(((x-u)*(a-u)+(y-v)*(b-v))/((a-u)**2+(b-v)**2),0,1)
  return Math.hypot(u+t*(a-u)-x,v+t*(b-v)-y)<w/2
 }))
}
let yaw=0,pitch=0,last=0,down
const keys=new Set()
if(fused){
 $('quality').onchange=()=>dirty=true
 for(const {p} of fused.nav.rooms){
  const opt=document.createElement('optgroup')
  opt.label=p.name
  opt.append(new Option(p.name+' · 大厅',p.id+'/hall'))
  opt.append(new Option(p.name+' · 出口',p.id+'/exit'))
  p.rooms.forEach((name,i)=>opt.append(new Option((i<2?'一':'二')+'层 · '+name,p.id+'/'+i)))
  $('destination').append(opt)
 }
 $('destination').add(new Option('三道拱门','gate'))
 $('destination').add(new Option('琴湖岸边','lake'))
 $('go').onclick=()=>{
  dirty=true
  if(mobile())sheet(false)
  tripState=''
  if(route.length){route=[];$('go').textContent='自动导航';return}
  if(!walking)$('walk').click()
  try{
   route=fused.nav.path(cam.position.x,cam.position.z,level,$('destination').value)
   $('go').textContent='停止导航';$('trip').textContent='导航中'
  }catch(e){tripState=' · 请移动后重试'}
 }
}
for(const [code,t] of [['KeyA','左'],['KeyW','前'],['KeyS','后'],['KeyD','右']]){
 const button=document.createElement('button')
 button.textContent=t;button.style.touchAction='none'
 button.onpointerdown=e=>{button.setPointerCapture(e.pointerId);keys.add(code)}
 button.onlostpointercapture=()=>keys.delete(code)
 $('help').append(button)
}
$('walk').onclick=()=>{
 if(walking){focus(key);return}
 const {x,z}=controls.target
 let best=Infinity,at
 for(const [line] of data.links)for(const [a,b] of line){
  const d=Math.hypot(x-a,z+b)
 if(d<best&&free(a,b)&&[1,2,3,4].every(t=>free(a+(x-a)*t/Math.max(4,d),b+(-z-b)*t/Math.max(4,d)))){best=d;at=[a,b]}
 }
 const r=fused?.nav.rooms.find(r=>r.p.id===key)
 if(r){
  const [u,v]=r.toMap(0,-r.p.entry-1)
  at=[u,-v]
 }
 if(!at)return
 controls.enabled=false;walking=true;cam=perspective
 resolution(true);dirty=true
 if(mobile())sheet(false)
 frameDetail()
 yaw=Math.atan2(at[0]-x,-at[1]-z);pitch=.04
 if(r)yaw=r.s.angle
 cam.position.set(at[0],fused?fused.ground(at[0],-at[1])+1.63:h(...at)+2.1,-at[1])
 $('help').hidden=false;$('walk').setAttribute('aria-pressed','true')
}
addEventListener('keydown',e=>{if(e.code==='Escape'&&walking)focus(key);keys.add(e.code)})
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear())
const touches=new Set()
canvas.onpointerdown=e=>{
 if(mobile()&&!$('card').hidden){sheet(false);down=null;return}
 touches.add(e.pointerId)
 if(touches.size>1){down=null;return}
 down=[e.clientX,e.clientY]
 if(walking)canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
 if(walking&&down&&e.buttons){
  yaw-=(e.clientX-down[0])*.004
  pitch=T.MathUtils.clamp(pitch-(e.clientY-down[1])*.004,-1.22,1.22)
  down=[e.clientX,e.clientY]
 }
}
canvas.onpointercancel=e=>{touches.delete(e.pointerId);down=null}
canvas.onpointerup=e=>{
 touches.delete(e.pointerId)
 if(walking||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return
 const ray=new T.Raycaster()
 ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},cam)
 const mesh=model.getObjectByName('建筑'),hit=mesh&&ray.intersectObject(mesh)[0]
 const detail=fused?.pick(ray)
 if(detail&&(!hit||detail.distance<hit.distance)){
   const id=detail.object.userData.mapId
   if(id)focus(typeof id==='string'?'gate':Object.keys(ids).find(k=>ids[k]===id)||String(id))
   return
 }
 if(hit){const id=mesh.userData.ranges.find(r=>r[0]>hit.faceIndex)[1];focus(Object.keys(ids).find(k=>ids[k]===id)||String(id))}
}
function advance(x,z){
 const next=fused.nav.step(x,z,level,place)
 if(!next||(!next.r&&!free(x,-z)))return false
 place=next.r?next:null;level=next.level
 cam.position.set(x,(next.height??fused.ground(x,z))+1.63,z)
 return true
}
function travel(dt,f,s){
 if(f||s){route=[];tripState='';$('go').textContent='自动导航'}
 let distance=dt*(route.length&&!place?9:3.3)
 while(distance>0&&(route.length||f||s)){
  const pos=cam.position
  let dx=s*Math.cos(yaw)-f*Math.sin(yaw),dz=-f*Math.cos(yaw)-s*Math.sin(yaw)
  if(route.length){
   dx=route[0][0]-pos.x;dz=route[0][1]-pos.z
   if(Math.hypot(dx,dz)<.005){
    route.shift()
    if(!route.length){
     $('go').textContent='自动导航';tripState=' · 已到达'
     if(place){yaw=place.r.s.angle+(place.d>3?.21:0);pitch=-.08}
    }
    continue
   }
   yaw=Math.atan2(-dx,-dz)
  }
  const len=Math.hypot(dx,dz),amount=Math.min(distance,len,.09)
  distance-=amount
  if(!advance(pos.x+dx*amount/len,pos.z+dz*amount/len)){
   route=[];$('go').textContent='自动导航';tripState=' · 前方受阻';break
  }
 }
 const loc=place?place.r.p.name+(place.d<0?' · 入口':level?' · 二层':' · 一层'):'校园道路'
 $('trip').textContent=loc+(route.length?' · 导航中':tripState)
 document.body.dataset.location=loc
 document.body.dataset.route=String(route.length)
}
let lastTraffic=0
function render(t){
 requestAnimationFrame(render)
 if(document.hidden)return
 const dt=Math.min(.06,(t-last)/1000);last=t
 if(walking){
  const f=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),s=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
  const x=cam.position.x+dt*5*(s*Math.cos(yaw)-f*Math.sin(yaw)),y=-cam.position.z+dt*5*(f*Math.cos(yaw)+s*Math.sin(yaw))
  if(route.length)dirty=true
  if(fused){
   if(dirty||f||s)travel(dt,f,s)
  }
  else if((f||s)&&free(x,y))cam.position.set(x,h(x,y)+2.1,-y)
  if(f||s||route.length||cam.rotation.x!==pitch||cam.rotation.y!==yaw)dirty=true
  cam.rotation.set(pitch,yaw,0,'YXZ')
 }
 if(!mobile()||dirty||t-lastTraffic>=33){
  lastTraffic=t
  if(fused?.update(t,cam,cam===ortho,walking&&mobile()))dirty=true
 }
 if(!dirty)return
 if(fused)fused.draw(cam)
 else renderer.render(scene,cam)
 dirty=false
 const target=walking?cam.position:controls.target
 $('where').textContent='WGS 84　'+geo(target.x,-target.z)
 const used=[]
 $('labels').hidden=walking
 if(!walking)for(const {p,e,warn} of pins){
  const v=p.clone().project(cam),x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2
  e.hidden=walking||warn!==show||v.z>1||v.z< -1||used.some(([a,b])=>Math.abs(a-x)<75&&Math.abs(b-y)<25)
  if(!e.hidden){used.push([x,y]);e.style.left=x+'px';e.style.top=y+'px'}
 }
 document.body.dataset.view=walking?'walk':flat?'map':'model'
 const loading=$('loading')
 if(window.xtuCompact&&loading&&!loading.dataset.error)loading.classList.add('preview')
 if($('mobileTitle')&&walking&&$('mobileTitle').textContent!==$('trip').textContent)$('mobileTitle').textContent=$('trip').textContent
 if(document.body.dataset.fused==='true')$('loading')?.remove()
}
const initial=location.hash.slice(1)
focus(Object.hasOwn(spots,initial)||audit&&Object.hasOwn(audit,initial)?initial:'home')
requestAnimationFrame(render)
