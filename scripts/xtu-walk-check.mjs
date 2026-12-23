import {network,groundSampler} from '../site/xtu/path.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute} from 'three'
const json=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const {grid,features,streets,nature}=json('output/xtu-walk/web/manifest.json')
const {vertices,layers}=json('output/xtu-terrain/surface.json')
const g=new BufferGeometry()
g.setAttribute('position',new Float32BufferAttribute(vertices.flatMap(([x,y,h])=>[x,h,-y]),3))
g.setIndex(Object.values(layers).flat(2))
const height=groundSampler(g,streets,nature)
const net=network(grid)
assert(!net.open(-13,-273))
assert(!net.open(4,80))
assert(net.open(277,-262))
assert(height(277,-262)>1)
assert(height(-33,-236)>6)
const ends={gate:[0,-5],lib:[-13,-241],office:[52,-87],teach1:[40,-163],teach2:[-200,-257],teach3:[-94,-534],qin:[277,-262],pond:[-110,-172]}
const goal=f=>net.nearest(...(ends[f.id]||[f.x,f.z]))
let total=0,maxDistance=0
function verify(start,end){
 const path=net.route(start,end)
 for(let i=0;i<path.length;i++){
   const [x,z]=path[i]
   assert(net.open(x,z)&&Number.isFinite(height(x,z)),String([x,z]))
   if(i){
     const [a,b]=path[i-1]
     assert(net.open(a,z)&&net.open(x,b)&&Math.hypot(x-a,z-b)<1.42)
   }
 }
 total+=path.length
}
const buildings=features.filter(f=>!f.scenic).slice(2)
assert.equal(buildings.length,139)
for(const f of buildings){
 const end=goal(f),[x,z]=net.xy(end)
 maxDistance=Math.max(maxDistance,Math.hypot(x-f.x,z-f.z))
 verify(net.id(...grid.start),end)
}
for(const ids of [['lib','teach1','office','gate'],['pond','lib','qin'],['gate','office','teach1','lib']]){
 let from=net.id(...grid.start)
 for(const id of ids){
   const end=goal(features.find(f=>f.id===id))
   verify(from,end)
   from=end
 }
}
console.log({buildings:buildings.length,total,maxDistance})
