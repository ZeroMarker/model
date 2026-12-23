import {local,world,interiorAt,allowed,insidePath,floorStep,foot} from './inside.js'
import {network,groundSampler} from './path.js'

const $=id=>document.getElementById(id)
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export function walker({plans=[],grid,features,terrain,streets,plants,camera,controls,canvas,enter,leave,changed}){
 const net=network(grid),scale=terrain.scale
 const keys=new Set()
 const tours=[
   ['教学区漫游','lib','teach1','office','gate'],
   ['湖畔之旅','pond','lib','qin'],
   ['中轴线','gate','office','teach1','lib']
 ]
 const ends={gate:[0,-5],lib:[-13,-241],office:[52,-87],teach1:[40,-163],teach2:[-200,-257],teach3:[-94,-534],qin:[277,-262],pond:[-110,-172]}
 const goals=features.map((f,i)=>({f,i,node:net.nearest(...(ends[f.id]||[f.x,f.z]))}))
 const choices=goals.filter(({f})=>!f.scenic||['pond','qin','mount'].includes(f.id))
 const select=$('destination')
 let level=0
 const indoors=new Map()
 for(const p of plans){
   const group=document.createElement('optgroup')
   group.label=p.name+' · 示意布局'
   const node=net.nearest(...world(p,0,-p.entry))
   function add(key,name,u,d,l){
     const value=p.id+'-'+key
     indoors.set(value,{p,node,dest:world(p,u,d,l),f:{name,x:p.x+u,z:p.z-d-3},key})
     group.append(new Option(p.name+' · '+name,value))
   }
   add('hall','一层大厅',0,1.5,0)
   add('upper','二层走廊',0,10.25,1)
   p.rooms.forEach((name,i)=>add(i,(i<2?'1F ':'2F ')+name,i%2?8:-8,5,i>>1))
   add('exit','室外入口',0,-p.entry,0)
   select.append(group)
 }
 for(const [i,[title]] of tours.entries())select.add(new Option('游线 · '+title,'tour'+i))
 for(const {i,f} of choices.sort((a,b)=>a.f.name.localeCompare(b.f.name,'zh-CN')))
   select.add(new Option(f.name,String(i)))
 select.value=String(features.findIndex(f=>f.id==='lib'))
 const map=$('radar'),ctx=map.getContext('2d')
 const atlas=document.createElement('canvas')
 atlas.width=net.w;atlas.height=net.h
 const ac=atlas.getContext('2d'),pixels=ac.createImageData(net.w,net.h)
 const colors=[[65,93,95,255],[168,199,162,255],[253,242,209,255],[252,252,237,255]]
 net.cells.forEach((c,i)=>pixels.data.set(colors[c],i*4))
 ac.putImageData(pixels,0,0)
 let active=false,auto=false,point,yaw,pitch,height,drag,job=0,last=0,steps=[],step=0,path=[],next=0,remaining=[],wait=0,blocked=false
 const aim=controls.target
 function radar(){
   const [x,z]=point
   ctx.fillStyle='#415d5f';ctx.fillRect(0,0,300,300)
   const building=interiorAt(plans,x,z)
   const inside=building&&z<building.z+.7
   const zoom=inside?12:3
   if(inside){
     const [u,d]=local(building,x,z)
     ctx.fillStyle='#f7eed7'
     ctx.fillRect(150+(-14-u)*zoom,150+(d-11.5)*zoom,28*zoom,11.5*zoom)
     ctx.fillStyle='#cd935c'
     ctx.fillRect(150+(-1.2-u)*zoom,150+(d-9.5)*zoom,2.4*zoom,5.75*zoom)
     ctx.fillStyle='#13584b'
     for(const [a,b,c,e] of building.solid[level])ctx.fillRect(150+(a-u)*zoom,150+(d-e)*zoom,(b-a)*zoom,(e-c)*zoom)
     for(const s of [-1,1]){
       ctx.fillRect(150+(s*3.75-u)*zoom,150+(d-11.5)*zoom,2,7.75*zoom)
       for(const [a,b] of [[3.75,7.1],[8.9,14]])ctx.fillRect(150+(s*a-u)*zoom,150+(d-3.75)*zoom,s*(b-a)*zoom,3)
     }
   }else ctx.drawImage(atlas,x+462,z+790,100,100,0,0,300,300)
   ctx.save();ctx.translate(150,150)
   if(path.length){
     ctx.beginPath();ctx.moveTo(0,0)
     for(let j=next;j<path.length;j++)ctx.lineTo(zoom*(path[j][0]-x),zoom*(path[j][1]-z))
     ctx.lineWidth=7;ctx.strokeStyle='#f47132';ctx.stroke()
   }
   ctx.rotate(yaw)
   ctx.fillStyle='#06493f';ctx.strokeStyle='white';ctx.lineWidth=4
   ctx.beginPath();ctx.moveTo(0,-24);ctx.lineTo(15,16);ctx.lineTo(0,10);ctx.lineTo(-15,16);ctx.closePath();ctx.stroke();ctx.fill()
   ctx.restore()
   ctx.font='bold 26px sans-serif';ctx.fillStyle='#153c36';ctx.fillText('N',140,32)
 }
 function refresh(){
   const [x,z]=point
   const p=interiorAt(plans,x,z)
   const h=p?foot(p,x,z,level,height):height(x,z)
   $('roomName').hidden=!p
   if(p){
     const [u,d]=local(p,x,z)
     const room=d<0?'入口':d>3.75&&Math.abs(u)>3.75?p.rooms[level*2+Number(u>0)]:Math.abs(u)<1.2&&d>3.7&&d<9.65?'楼梯':Math.abs(u)<3.75&&!level?'大厅':'走廊'
     $('roomName').textContent=p.name+' · '+(level+1)+'F '+room+' · 示意布局'
   }
   $('walkHUD').dataset.level=level+1
   camera.position.set(x,h+1.65/scale,z)
   aim.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(10).add(camera.position)
   camera.lookAt(aim)
   const goal=steps[step]
   let msg=blocked?'前方受阻，换个方向试试':'自由步行'
   if(goal&&path.length){
     const d=distance(point,path[next])+remaining[next]
     const q=path[Math.min(next+4,path.length-1)]
     const turn=delta(Math.atan2(q[0]-x,z-q[1]),yaw)
     const arrow=Math.abs(turn)>2.45?'掉头':Math.abs(turn)<.47?'直行':turn>0?'向右':'向左'
     msg=(blocked?'前方受阻 · ':'')+(steps.length>1?(step+1)+' / '+steps.length+' · ':'')+goal.f.name+' · '+Math.ceil(d*scale)+' 米 · '+arrow
   }else if(goal)msg='已到达 · '+goal.f.name
   $('guide').textContent=msg
   $('follow').textContent=auto?'暂停':path.length?'继续':'出发'
   $('where').textContent=(p?'楼面约 ':'地面约 ' )+(h*scale+terrain.datum_m).toFixed(1)+' m'
   $('walkHUD').dataset.yaw=yaw.toFixed(3)
   $('walkHUD').dataset.position=[x,h,z].map(v=>v.toFixed(3)).join(',')
   radar();changed()
 }
 function plan(){
   const goal=steps[step]
   const here=interiorAt(plans,...point)
   if(here&&here===goal.p)path=insidePath(here,[...point,level],goal.dest)
   else{
     let start=net.id(...point)
     path=[]
     if(here){
       const exit=world(here,0,-here.entry)
       path=insidePath(here,[...point,level],exit)
       start=net.nearest(...exit)
     }
     path.push(...net.route(start,goal.node))
     if(goal.p)path.push(...insidePath(goal.p,world(goal.p,0,-goal.p.entry),goal.dest))
   }
   next=0;wait=0
   remaining=Array(path.length).fill(0)
   for(let i=path.length-2;i>=0;i--)remaining[i]=remaining[i+1]+distance(path[i],path[i+1])
 }
 function stop(){
   keys.clear();drag=null;auto=false
   cancelAnimationFrame(job);job=0;last=0
   if(active)refresh()
 }
 function clear(){
   step=0;steps=[];path=[];wait=0;blocked=false
 }
 function move(a,b){
   const [x,z]=point
   const p=interiorAt(plans,a,b)
   if(p){
     const [u,d]=local(p,a,b)
     const l=floorStep(u,d,level)
     if(!allowed(p,u,d,l))return false
     level=l
   }else{
     if(level||!net.open(a,b)||!net.open(a,z)||!net.open(x,b)||!Number.isFinite(height(a,b)))return false
   }
   point=[a,b];return true
 }
 function tick(now){
   job=0
   if(!active)return
   const dt=Math.min(.12,last?(now-last)/1000:.016)
   last=now
   if(auto&&path.length){
     let travel=dt*1.55*Number($('pace').value)/scale
     while(travel>0&&next<path.length){
       const q=path[next],d=distance(point,q)
       if(d<.0001){next++;continue}
       const amount=Math.min(d,travel,.18)
       if(!move(point[0]+(q[0]-point[0])*amount/d,point[1]+(q[1]-point[1])*amount/d)){
         auto=false;blocked=true;break
       }
       travel-=amount
     }
     if(next===path.length){
       const {x,z}=steps[step].f
       if(Math.hypot(x-point[0],z-point[1])>1)yaw=Math.atan2(x-point[0],point[1]-z)
       const goal=steps[step]
       if(goal.dest)yaw=goal.key==='upper'||goal.key==='exit'?Math.PI:0
       pitch=goal.key==='upper'?-.18:goal.dest ? .035 : .13;path=[]
       if(step+1<steps.length)wait=now+2400
       else auto=false
     }else{
       const q=path[Math.min(next+4,path.length-1)]
       yaw+=delta(Math.atan2(q[0]-point[0],point[1]-q[1]),yaw)*Math.min(1,dt*5)
       pitch+=(.015-pitch)*dt*3
     }
   }else if(auto&&wait&&now>=wait){step++;plan()}
   else if(keys.size){
     const held=k=>Number(keys.has(k))
     yaw+=(held('ArrowRight')-held('ArrowLeft'))*dt*1.7
     const f=held('KeyW')-held('KeyS'),s=held('KeyD')-held('KeyA')
     let d=dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?4.6:1.55)/scale
     const len=Math.hypot(f,s)
     blocked=false
     while(len&&d>0){
       const t=Math.min(d,.15)/len
       const dx=t*(Math.sin(yaw)*f+Math.cos(yaw)*s),dz=t*(-Math.cos(yaw)*f+Math.sin(yaw)*s)
       if(!move(point[0]+dx,point[1]+dz)&&!(dx&&move(point[0]+dx,point[1]))&&!(dz&&move(point[0],point[1]+dz))){blocked=true;break}
       d-=.15
     }
     if(path.length&&len&&(interiorAt(plans,...point)||net.id(...point)!==net.id(...path[0])))plan()
   }
   refresh()
   if(auto||keys.size)job=requestAnimationFrame(tick)
   else last=0
 }
 function wake(){if(!job){last=0;job=requestAnimationFrame(tick)}}
 function toggle(){
   if(active){
     stop();active=false;controls.enabled=true
     document.body.classList.remove('walking')
     $('walk').textContent='步行';camera.fov=45
     leave();return
   }
   if(!height)return
   clear()
   level=0
   const selected=enter()
   if(selected>=0&&choices.some(g=>g.i===selected))select.value=String(selected)
   point=selected>=0?net.xy(goals[selected].node):grid.start.slice()
   const f=features[selected]
   yaw=f&&Math.hypot(f.x-point[0],f.z-point[1])>1?Math.atan2(f.x-point[0],point[1]-f.z):1.07
   pitch=.055
   active=true;controls.enabled=false
   camera.clearViewOffset();camera.fov=68
   document.body.classList.add('walking')
   $('walk').textContent='退出'
   refresh()
 }
 $('walk').hidden=false
 $('walk').onclick=toggle
 select.onchange=()=>{clear();stop();select.blur()}
 $('follow').onclick=()=>{
   if(auto){stop();return}
   blocked=false
   keys.clear()
   if(!path.length&&!wait){
     const v=select.value
     steps=v.startsWith('tour')?tours[+v.slice(4)].slice(1).map(k=>goals.find(g=>g.f.id===k)):[indoors.get(v)||goals[+v]]
     step=0
   }else if(wait)step++
   plan();auto=true;wake()
 }
 $('cancelWalk').onclick=()=>{clear();stop()}
 function press(k){
   if(auto)stop()
   if(!path.length&&steps.length)clear()
   keys.add(k);wake()
 }
 window.addEventListener('keydown',e=>{
   if(!active)return
   if(e.code==='Escape'){toggle();return}
   if(e.target.tagName==='SELECT'||!['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ArrowLeft','ArrowRight'].includes(e.code))return
   e.preventDefault()
   if(!e.repeat)press(e.code)
 })
 window.addEventListener('keyup',e=>keys.delete(e.code))
 window.addEventListener('blur',stop)
 for(const b of document.querySelectorAll('#pad button')){
   b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(b.dataset.move)}
   b.onlostpointercapture=()=>keys.delete(b.dataset.move)
 }
 canvas.addEventListener('pointerdown',e=>{
   if(!active)return
   if(auto)stop()
   drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(drag.id)
 })
 canvas.addEventListener('pointermove',e=>{
   if(!active||drag?.id!==e.pointerId)return
   yaw+=(e.clientX-drag.x)*.005
   pitch=Math.min(1.2,Math.max(-1.18,pitch-(e.clientY-drag.y)*.005))
   drag.x=e.clientX;drag.y=e.clientY
   refresh()
 })
 canvas.addEventListener('lostpointercapture',()=>{drag=null})
 return {get active(){return active},visit(id){
   if(!active)toggle()
   select.value=id+'-hall'
   $('pace').value='8'
   $('follow').click()
 },ready(g){
   height=groundSampler(g,streets,plants)
   $('walk').disabled=false
   if(location.hash==='#walk')toggle()
   return height
 }}
}
