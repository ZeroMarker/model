import fs from 'node:fs'
import assert from 'node:assert/strict'
import {network} from '../site/xtu/path.js'
import {routes} from '../site/xtu/routes.js'
const net=network(JSON.parse(fs.readFileSync('output/xtu-walk/grid.json')))
const {bus,bike,paths}=routes(net)
for(const route of [bus,bike]){
 let hits=[0,0,0,0]
 for(let d=0;d<route.total;d+=.05)hits[net.cells[net.id(...route.at(d))]]++
 console.log('loop',route.total,hits)
 assert.equal(hits[0]+hits[1],0)
 assert(hits[2]/(hits[2]+hits[3])>.97)
 assert.deepEqual(route.at(0),route.at(route.total))
}
let blocked=0,people=0
for(const {a,b,len} of paths){
 people+=Math.max(1,Math.round(len/11))
 const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
 for(let i=0;i<len;i+=.05)for(const s of [-.155,.155]){
   if(!net.open(a[0]+i*u-s*v,a[1]+i*v+s*u))blocked++
 }
}
console.log({paths:paths.length,people,blocked})
assert.equal(blocked,0)
assert(paths.some(p=>p.a[0]>230&&p.b[0]>315))
