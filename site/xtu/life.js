import * as T from 'three'
import {network} from './path.js'
import {routes} from './routes.js'

const {sin,cos,PI,atan2,hypot}=Math
const shirts=[0xe85838,0xffc356,0x4375bc,0x267e72,0xf6eee0,0x9173b7,0xab404d]
const ink=0x182638,cream=0xfaf2df,teal=0x04796e,glass=0x193949,metal=0xa2b3b8
// Local axes: +X forward, +Y up, +Z right. One instanced draw per primitive.
export function life({scene,camera,grid,clock,invalidate,track,traffic,unit=1}){
 const {bus,bike,paths}=traffic||routes(network(grid))
 const root=new T.Group()
 root.name='校园流动场景'
 scene.add(root)
 const batches={}
 const material=new T.MeshLambertMaterial()
 function batch(key,geometry,n,mat=material){
   const m=new T.InstancedMesh(geometry,mat,n)
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   m.count=0;m.frustumCulled=false;m.castShadow=m.receiveShadow=true
   m.raycast=()=>{}
   root.add(m);batches[key]=m
 }
 const cube=new T.BoxGeometry()
 batch('box',cube,4400)
 batch('ball',new T.SphereGeometry(.5,8,6),1400)
 batch('ring',new T.TorusGeometry(.193,.016,6,20),56)
 batch('disc',new T.CylinderGeometry(.5,.5,1,16).rotateX(PI/2),64)
 batch('light',cube,72,new T.MeshBasicMaterial())
 const base=new T.Object3D(),part=new T.Object3D(),matrix=new T.Matrix4(),color=new T.Color()
 const axis=new T.Vector3(1,0,0),direction=new T.Vector3()
 function stamp(key,c){
   const m=batches[key]
   part.updateMatrix()
   m.setMatrixAt(m.count,matrix.multiplyMatrices(base.matrix,part.matrix))
   m.setColorAt(m.count++,color.setHex(c))
 }
 function shape(key,c,x,y,z,w,h,d,angle=0){
   part.position.set(x,y,z);part.scale.set(w,h,d);part.rotation.set(0,0,angle)
   stamp(key,c)
 }
 const box=(...args)=>shape('box',...args)
 const ball=(...args)=>shape('ball',...args)
 function bar(c,a,b,size){
   direction.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
   part.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)
   part.scale.set(direction.length()+.008,size,size)
   part.quaternion.setFromUnitVectors(axis,direction.normalize())
   stamp('box',c)
 }
 function shuttle(d){
   box(cream,0,.93,0,4.86,1.39,1.37)
   box(teal,0,.448,0,4.9,.48,1.4)
   box(glass,0,1.16,0,4.89,.73,1.39)
   box(teal,0,1.61,0,4.93,.125,1.425)
   box(0xc7d6d4,-.45,1.72,0,1.72,.15,1.02)
   for(const side of [-1,1]){
     const z=side*.708
     box(0xe5aa44,0,.728,z,4.86,.055,.023)
     for(let x=-2.36;x<2.44;x+=.79)box(cream,x,1.15,z,.064,.76,.028)
     for(const x of [-1.51,1.51]){
       shape('disc',ink,x,.28,z,.55,.55,.112)
       shape('disc',metal,x,.28,z*1.09,.31,.31,.021)
       box(ink,x,.28,z*1.11,.28,.038,.022,-d/.275)
     }
     box(ink,2.24,1.22,z*1.16,.12,.21,.09)
     box(ink,2.23,1.31,z*1.07,.06,.045,.19)
     for(const f of [-1,1]){
       shape('light',f>0?0xffedac:0xff3930,f*2.46,.46,side*.477,.042,.11,.226)
       box(ink,f*2.457,.296,0,.04,.085,1.32)
     }
   }
   for(const x of [.82,1.22,-1.11,-.71]){
     box(ink,x,.925,.739,.395,1.225,.046)
     box(0x416274,x,.951,.768,.316,.96,.023)
   }
   box(ink,2.454,1.395,0,.028,.195,1.01)
   for(let j=0;j<7;j++)shape('light',0xffc65c,2.474,1.4,(j-3)*.099,.01,.079,.069)
   box(cream,0,.451,-.709,1.54,.13,.03)
   box(0x122734,-2.461,1.15,0,.035,.695,1.2)
   box(0x375464,-2.485,1.125,0,.022,.55,1.125)
   box(ink,-2.489,.52,0,.035,.218,.62)
   for(let i=0;i<4;i++)box(0x52706e,-2.512,.45+i*.047,0,.022,.017,.545)
   box(0xf6c454,-2.486,.294,0,.025,.093,.284)
   shape('light',0xff342a,-2.482,1.516,0,.025,.032,.445)
   for(const s of [-1,1]){
     box(ink,-2.463,.503,.539*s,.034,.313,.164)
     shape('light',0xe63028,-2.49,.56,.539*s,.034,.147,.126)
     shape('light',0xffc14c,-2.49,.427,.539*s,.034,.055,.126)
   }
   box(cream,0,.451,.724,.68,.13,.03)
 }
 function person(i,phase,ride=false){
   const top=shirts[i%shirts.length],skin=i%3?0xd99568:0xf2bc92
   const hip=ride?.578:.524+.016*cos(phase*2)
   const lean=ride?.105:.01
   const hair=i%2?0x37282a:0x211d26
   ball(top,lean/2,hip+.145,0,.194,.36,.272,-lean*2.7)
   ball(skin,lean+.014,hip+.407,0,.156,.194,.154)
   ball(hair,lean-.006,hip+.46,0,.174,.134,.172)
   box(ink,lean/2-.109,hip+.152,0,.094,.232,.188,-lean*2.5)
   if(ride)ball(top,lean,hip+.5,0,.208,.106,.18)
   for(const side of [-1,1]){
     const t=phase+(side<0?PI:0),z=side*.063
     const foot=ride?[.052+.09*cos(t),.226-.09*sin(t),z]:[.184*cos(t),.049+.087*Math.max(0,-sin(t)),z]
     const dx=foot[0],dy=foot[1]-hip,l=hypot(dx,dy)
     const bend=Math.sqrt(Math.max(.0003,.254**2-l*l/4))/l
     const knee=[dx/2-dy*bend,hip+dy/2+dx*bend,z]
     bar(ink,[0,hip,z],knee,.089);bar(ink,knee,foot,.071)
     box(cream,foot[0]+.025,foot[1]-.016,z,.143,.061,.079)
     const shoulder=[lean,hip+.251,side*.126]
     const elbow=[ride?.208:-.112*cos(t),hip+.095,side*.149]
     const hand=ride?[.35,.618,side*.141]:[.046-.157*cos(t),hip-.043,side*.139]
     bar(top,shoulder,elbow,.074);bar(skin,elbow,hand,.053)
   }
 }
 function cycle(i,d){
   const paint=shirts[(i+3)%shirts.length]
   for(const x of [-.32,.32]){
     shape('ring',ink,x,.209,0,1,1,1)
     for(let j=0;j<4;j++)box(metal,x,.209,0,.392,.009,.012,j*PI/4-d/.209)
   }
   for(const [a,b] of [[[-.32,.209],[.052,.226]],[[.052,.226],[.278,.487]],[[.278,.487],[-.016,.482]],[[-.016,.482],[-.32,.209]],[[.052,.226],[-.024,.548]],[[.32,.209],[.278,.487]],[[.278,.487],[.35,.618]]]){
     bar(paint,[...a,0],[...b,0],.028)
   }
   box(ink,.35,.618,0,.036,.032,.32)
   box(ink,-.015,.545,0,.152,.035,.095)
   person(i,d/.52,true)
 }
 const people=[]
 for(const [i,path] of paths.entries()){
   const count=Math.max(1,Math.round(path.len/11))
   for(let j=0;j<count;j++)people.push({i:people.length,path,phase:((j+.28+.32*sin(17*i)**2)/count+(i%2))*.5,speed:.69+(i%5)*.045})
 }
 let height,enabled=!matchMedia('(prefers-reduced-motion: reduce)').matches,last=0
 const toggle=document.getElementById('animate')
 toggle.hidden=false
 function label(){
   toggle.textContent=enabled?'暂停动态':'播放动态'
   toggle.setAttribute('aria-pressed',String(enabled))
 }
 label()
 toggle.onclick=()=>{enabled=!enabled;last=0;label();invalidate()}
 document.addEventListener('visibilitychange',()=>{last=0;if(!document.hidden)invalidate()})
 function anchor(x,z,yaw,span,factor,scale=1){
   if(hypot(x-camera.position.x,z-camera.position.z)>360)return false
   span*=unit
   const a=cos(yaw)*span,b=sin(yaw)*span
   const behind=height(x-a,z-b),ahead=height(x+a,z+b)
   if(!Number.isFinite(ahead+behind))return false
   base.position.set(x,(ahead+behind)*.5*factor,z)
   base.rotation.set(0,-yaw,atan2((ahead-behind)*factor,span*2),'YXZ')
   base.scale.setScalar(scale*unit);base.updateMatrix()
   return true
 }
 function render(now,model,factor){
   root.visible=!!height&&model
   toggle.disabled=!model
   if(!root.visible||document.hidden){last=0;return false}
   if(enabled&&last)clock.value+=Math.min(.15,(now-last)/1000)
   last=now
   const time=clock.value
   for(const m of Object.values(batches))m.count=0
   // Six stops per revolution, with two seconds of acceleration and braking.
   const section=bus.total/6,speed=3.75,run=section/speed+2,period=run+5
   for(let i=0;i<3;i++){
     const t=time+11.8+i*period*2,r=t%period
     const meters=r<2?speed*r*r/4:r<run-2?speed*(r-1):section-speed*Math.max(0,run-r)**2/4
     const d=Math.floor(t/period)*section+meters
     const [x,z]=bus.at(d),[u,v]=bus.at(d+1.5),[p,q]=bus.at(d-1.5)
     if(i===0)track(x,height(x,z)*factor,z,atan2(v-q,u-p))
     if(anchor(x,z,atan2(v-q,u-p),1.51,factor))shuttle(d)
   }
   for(let i=0;i<24;i++){
     const d=i*bike.total/24+13+time*2.44
     const [x,z]=bike.at(d),[u,v]=bike.at(d+.42)
     if(anchor(x,z,atan2(v-z,u-x),.32,factor))cycle(i,d)
   }
   for(const {i,path,phase,speed} of people){
     const {a,b,len}=path
     const s=(phase+time*speed/(len*2))%1
     const f=1-Math.abs(2*s-1)
     const angle=atan2(b[1]-a[1],b[0]-a[0])
     const x=a[0]+f*(b[0]-a[0]),z=a[1]+f*(b[1]-a[1])
     const edge=Math.min(f,1-f)*len
     const turn=.5*Math.max(0,1-edge/.45)
     const yaw=angle+PI*(Number(s>.5)+turn*(s>.5?-1:1)*(f>.5?1:-1))
     if(anchor(x-.155*sin(yaw),z+.155*cos(yaw),yaw,.104,factor,.93+.02*(i%7)))person(i,time*speed*PI/.368+i)
   }
   for(const m of Object.values(batches)){
     m.instanceMatrix.needsUpdate=true
     if(m.instanceColor)m.instanceColor.needsUpdate=true
   }
   toggle.dataset.elapsed=time.toFixed(3)
   return enabled
 }
 return {render,ready(sample){height=sample;toggle.dataset.people=people.length}}
}
