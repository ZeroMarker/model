import fs from 'node:fs'
import assert from 'node:assert/strict'
import {navigation,traffic} from '../site/xtu/fusion-space.js'
const data=JSON.parse(fs.readFileSync(process.argv.includes('--detail')?'output/xtu-detail/scene.json':'output/xtu-fusion/scene.json'))
const nav=navigation(data),{bus,bike}=traffic(data)
const points=[]
for(const r of nav.rooms){
 const {p}=r
 for(const [u,d,l] of [[0,-p.entry,0],[0,1.5,0],[-8,5,0],[8,5,0],[-8,5,1],[8,5,1]]){
  const [x,z]=r.toMap(u,d)
  const [a,b]=r.local(x,z)
  assert(Math.hypot(a-u,b-d)<1e-8)
  points.push([x,z,l,p.id,d<0?'entry':u===0?'hall':String((u>0?1:0)+l*2)])
 }
}
let count=0,errors=0
for(const [x,z,l,id,loc] of points){
 for(const [u,v,d,to,target] of points){
  if(to!==id&&loc!=='hall')continue
  const route=nav.path(x,z,l,to+'/'+(target==='entry'?'exit':target))
  let a=x,b=z,level=l,prev=nav.room(a,b),failure
  for(const [cx,cz] of route){
   const n=Math.ceil(Math.hypot(cx-a,cz-b)/.075)
   for(let i=1;i<=n;i++){
    const X=a+(cx-a)*i/n,Z=b+(cz-b)*i/n
    const s=nav.step(X,Z,level,prev)
    if(!s||(!s.r&&!nav.outdoor(X,Z))){failure=[X,Z,level];break}
    prev=s.r?s:null;level=s.level
   }
   if(failure)break
   a=cx;b=cz
  }
  const [goalX,goalZ]=target==='entry'?route.at(-1):[u,v]
  if(failure||level!==d||Math.hypot(a-goalX,b-goalZ)>.01){
   if(errors++<10)console.log(id,loc,to,target,failure,a,b,level)
  }else count++
 }
}
console.log('Passed',count,'failed',errors)
for(const loop of [bus,bike]){
 let blocked=0
 for(let t=0;t<loop.total;t+=.5)if(!nav.outdoor(...loop.at(t)))blocked++
 console.log('Blocked loop samples',blocked)
 assert.equal(blocked,0)
}
assert.equal(errors,0)
