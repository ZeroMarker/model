import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {allowed,local,world,insidePath,foot,floorStep} from '../site/xtu/inside.js'
import {network} from '../site/xtu/path.js'

const match=process.argv.includes('--match')
const root=match?'output/xtu-match/':'output/xtu-indoor/'
const plans=JSON.parse(fs.readFileSync(root+'plans.json'))
const net=network(match?JSON.parse(fs.readFileSync(root+'web/manifest.json')).grid:JSON.parse(fs.readFileSync('output/xtu-walk/grid.json')))
for(const p of plans){
 const glb=fs.readFileSync(root+p.id+'.glb')
 const {scene}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),'')
 scene.updateMatrixWorld()
 const ray=new T.Raycaster(new T.Vector3(p.x,p.base+1,p.z+4),new T.Vector3(0,0,-1),0,5.3)
 assert.equal(ray.intersectObjects(scene.children,true).length,0,p.name+' doorway obstruction')
 const start=world(p,0,-p.entry)
 const dest=[start,world(p,0,1.5),world(p,0,10.25,1),...p.rooms.map((_,i)=>world(p,i%2?8:-8,5,i>>1))]
 assert(net.open(...start))
 let routes=0
 for(const from of dest)for(const to of dest){
   const path=insidePath(p,from,to)
   let [x,z,l]=from
   let h=foot(p,x,z,l,()=>p.ground)
   for(const [a,b,k] of path){
     for(let j=1;j<=5;j++){
       const xx=x+(a-x)*j/5,zz=z+(b-z)*j/5
       const [u,d]=local(p,xx,zz)
       l=floorStep(u,d,l)
       assert(allowed(p,u,d,l),[p.name,u,d,l].join())
       const y=foot(p,xx,zz,l,()=>p.ground)
       assert(Math.abs(y-h)<.12,[p.name,u,d,l,h,y].join())
       h=y
     }
     assert.equal(l,k)
     x=a;z=b
   }
   assert.deepEqual([x,z,l],to)
   routes++
 }
 console.log(p.name,routes,'routes OK')
}
