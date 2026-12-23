import * as T from 'three'
import {allowed,foot,world,insidePath,floorStep} from './inside.js'
import {network} from './path.js'

// All transforms act on the original Y-up vertices, including interior furniture.
export function frame(s){
 const m=new T.Matrix4().makeRotationY(s.angle).scale(new T.Vector3(s.sx,s.sy,s.sz))
 m.setPosition(s.x,s.base,-s.y)
 return m.multiply(new T.Matrix4().makeTranslation(-s.origin[0],-s.origin[1],-s.origin[2]))
}
export function interiors(data){
 const f=data.fusion
 return f.plans.map(p=>{
  const s=f.sites.find(s=>s.key===p.id),matrix=frame(s),inv=matrix.clone().invert()
  function toMap(u,d,l=0){
   const v=new T.Vector3(p.x+u,p.base,p.z-d).applyMatrix4(matrix)
   return [v.x,v.z,l]
  }
  function local(x,z){
   const a=new T.Vector3(x,0,z).applyMatrix4(inv)
   return [a.x-p.x,p.z-a.z]
  }
  function height(u,d,l){
   return s.base+(foot(p,p.x+u,p.z-d,l,()=>p.ground)-p.ground)*s.sy
  }
  function route(from,to){
   return insidePath(p,world(p,...from),world(p,...to)).map(([x,z,l])=>toMap(x-p.x,p.z-z,l))
  }
  return {s,p,matrix,toMap,local,height,route}
 })
}
export function navigation(data){
 const rooms=interiors(data),net=network(data.fusion.grid)
 const bins=new Map()
 function mark(x,y,object){
  const k=x+256*y
  if(!bins.has(k))bins.set(k,[])
  bins.get(k).push(object)
 }
 const cell=v=>Math.floor(v/16)
 for(const p of data.fusion.walls){
  const xs=p.map(q=>q[0]),ys=p.map(q=>q[1])
  for(let x=cell(Math.min(...xs));x<=cell(Math.max(...xs));x++)
  for(let y=cell(Math.min(...ys));y<=cell(Math.max(...ys));y++)mark(x,y,p)
 }
 for(const [x,y] of [...data.fusion.lamps,...data.fusion.nature.items.filter(([k])=>data.fusion.nature.models[k].group==='trees').map(r=>r.slice(1,3))]){
  for(let a=cell(x-.45);a<=cell(x+.45);a++)
  for(let b=cell(y-.45);b<=cell(y+.45);b++)mark(a,b,{x,y})
 }
 function inside(p,x,y){
  let result=false
  for(let i=1;i<p.length;i++){
   const [a,b]=p[i-1],[c,d]=p[i]
   if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)result=!result
  }
  return result
 }
 const bridges=data.links.filter(l=>l[2])
 function outdoor(x,z){
  const y=-z
  if(!inside(data.boundary,x,y))return false
  for(const p of bins.get(cell(x)+256*cell(y))||[]){
   if(Array.isArray(p)?inside(p,x,y):Math.hypot(p.x-x,p.y-y)<.45)return false
  }
  if(!data.water.some(p=>inside(p,x,y)))return true
  return bridges.some(([line,w])=>line.slice(1).some(([a,b],i)=>{
   const [u,v]=line[i],t=T.MathUtils.clamp(((x-u)*(a-u)+(y-v)*(b-v))/((a-u)**2+(b-v)**2),0,1)
   return Math.hypot(u+t*(a-u)-x,v+t*(b-v)-y)<w/2-.15
  }))
 }
 function room(x,z){
  for(const r of rooms){
   const [u,d]=r.local(x,z)
   if(d>=-r.p.entry-.0001&&d<=11.6&&Math.abs(u)<(d<0?1.08:14))return {r,u,d}
  }
 }
 function step(x,z,l,previous){
  const q=room(x,z)
  if(!q)return l||previous?.d>=0?null:{level:0}
  const {r,u,d}=q
  if(!previous&&d>=0)return null
  const level=floorStep(u,d,l)
  if(!allowed(r.p,u,Math.max(-r.p.entry,d),level))return null
  return {...q,level,height:r.height(u,d,level)}
 }
 function path(x,z,l,destination){
  const [key,where]=destination.split('/')
  const end=rooms.find(r=>r.p.id===key),current=room(x,z)
  const entry=r=>[0,-r.p.entry,0]
  const pos=where==='exit'?entry(end):where==='hall'?[0,1.5,0]:[+where%2?8:-8,5,Number(+where>=2)]
  const arrive=from=>{
   const steps=end.route(from,pos)
   if(where==='exit')steps.push(end.toMap(0,-end.p.entry-1))
   return steps
  }
  if(end&&current?.r===end)return arrive([current.u,current.d,l])
  const result=[]
  if(current)result.push(...current.r.route([current.u,current.d,l],entry(current.r)))
  const a=result.at(-1)||[x,z],b=end?end.toMap(...entry(end)):key==='gate'?[data.gate[0],-data.gate[1]+6]:[459,91]
  result.push(...net.route(net.nearest(...a),net.nearest(...b)))
  if(end)result.push(...arrive(entry(end)))
  return result
 }
 return {rooms,room,step,path,net,outdoor}
}
// Build the circuit from connected vertices of the registered motor roads.
export function traffic(data){
 const roads=data.links.filter(l=>l[1]>=7)
 const near=(p,x,y)=>Math.hypot(p[0]-x,p[1]-y)<1
 const ring=[]
 for(const [x,y,u,v] of [[26,-119,207,-109],[207,-109,48,-418],[48,-418,26,-119]]){
  const [path]=roads.find(([p])=>p.some(a=>near(a,x,y))&&p.some(a=>near(a,u,v)))
  const i=path.findIndex(a=>near(a,x,y)),j=path.findIndex(a=>near(a,u,v))
  for(let k=i;k!==j;k+=Math.sign(j-i))ring.push([path[k][0],-path[k][1]])
 }
 function loop(offset){
  const pts=ring.map(([x,z],i)=>{
   const a=ring[(i+ring.length-1)%ring.length],b=ring[(i+1)%ring.length]
   const angle=Math.atan2(b[1]-a[1],b[0]-a[0])
   return [x-offset*Math.sin(angle),z+offset*Math.cos(angle)]
  })
  pts.push(pts[0])
  const dist=[0]
  for(let i=1;i<pts.length;i++)dist.push(dist.at(-1)+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]))
  const total=dist.at(-1)
  function at(d){
   d=(d%total+total)%total
   const i=dist.findIndex(n=>n>d),t=(d-dist[i-1])/(dist[i]-dist[i-1])
   return pts[i].map((n,j)=>n*t+pts[i-1][j]*(1-t))
  }
  return {total,at}
 }
 return {bus:loop(1.1),bike:loop(3),paths:data.fusion.paths.map(([a,b])=>({a,b,len:Math.hypot(b[0]-a[0],b[1]-a[1])}))}
}
