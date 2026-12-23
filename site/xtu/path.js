// Navigation uses X/Z in drawing units, north is negative Z.
export function network({w,h,runs,ox=512,oz=840}){
 const cells=new Uint8Array(w*h)
 let end=0
 for(const run of runs){cells.fill(run&3,end,end+(run>>2));end+=run>>2}
 if(end!==cells.length)throw Error('Invalid walk grid')
 const id=(x,z)=>(Math.round(z)+oz)*w+Math.round(x)+ox
 const xy=i=>[i%w-ox,Math.floor(i/w)-oz]
 const open=(x,z)=>!!cells[id(x,z)]
 function nearest(x,z){
   for(let r=0;r<100;r++){
    let best=Infinity,node=-1
    for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
      if(Math.max(Math.abs(i),Math.abs(j))!==r)continue
      const n=id(x+i,z+j)
      if(cells[n]&&i*i+j*j<best){best=i*i+j*j;node=n}
    }
    if(node>=0)return node
   }
   throw Error('Destination outside campus')
 }
 const cost=new Int32Array(w*h),parent=new Int32Array(w*h)
 // Integer A* with an octile lower bound. Never cut through occupied corners.
 function route(start,goal){
   const [tx,tz]=xy(goal)
   const buckets=[]
   let first=Infinity
   function push(i,d,from){
     cost[i]=d;parent[i]=from
     const a=Math.abs(i%w-ox-tx),b=Math.abs(Math.floor(i/w)-oz-tz)
     const f=d+10*Math.max(a,b)+4*Math.min(a,b)
     ;(buckets[f]??=[]).push(i)
     first=Math.min(first,f)
   }
   cost.fill(2147483647)
   push(start,0,-1)
   while(first<buckets.length){
     if(!buckets[first]?.length){first++;continue}
     const i=buckets[first].pop()
     if(cost[i]<0)continue
     if(i===goal){
       const path=[]
       for(let j=i;j!==-1;j=parent[j])path.push(xy(j))
       return path.reverse()
     }
     const d=cost[i]
     cost[i]=-1
     for(let a=-1;a<=1;a++)for(let b=-w;b<=w;b+=w){
       const j=i+a+b
       if(!cells[j]||cost[j]<0||!cells[i+a]||!cells[i+b])continue
       const next=d+(a&&b?14:10)*(cells[j]===3?1:cells[j]===2?1.4:3)
       if(next<cost[j])push(j,Math.round(next),i)
     }
   }
   throw Error('No connected route')
 }
 return {w,h,cells,id,xy,open,nearest,route}
}

// Spatial bins keep each height query local. Include the actual raised paving and deck.
export function groundSampler(ground,streets,plants){
 const bins=new Map()
 const bin=v=>Math.floor(v/10)
 function add(a,b,c){
   const [x,y,z]=a,ux=b[0]-x,uz=b[2]-z,vx=c[0]-x,vz=c[2]-z
   const det=ux*vz-uz*vx
   if(Math.abs(det)<1e-7)return
   const face=[x,y,z,vz/det,-vx/det,-uz/det,ux/det,b[1]-y,c[1]-y]
   for(let i=bin(Math.min(x,b[0],c[0]));i<=bin(Math.max(x,b[0],c[0]));i++)
   for(let j=bin(Math.min(z,b[2],c[2]));j<=bin(Math.max(z,b[2],c[2]));j++){
     const k=i*256+j
     if(!bins.has(k))bins.set(k,[])
     bins.get(k).push(face)
   }
 }
 const p=ground.attributes.position,idx=ground.index.array
 const vertex=i=>[p.getX(i),p.getY(i),p.getZ(i)]
 for(let i=0;i<idx.length;i+=3)add(vertex(idx[i]),vertex(idx[i+1]),vertex(idx[i+2]))
 for(const spec of [streets,plants])for(const [key,x,y,z,s,a] of spec.items){
   const m=spec.models[key]
   if(m.group!=='paving'&&m.group!=='bridge'&&key!=='琴湖游道')continue
   const v=m.v.map(([u,t,h])=>[x+s*(u*Math.cos(a)-t*Math.sin(a)),z+s*h,-y-s*(u*Math.sin(a)+t*Math.cos(a))])
   for(const [mat,...face] of m.faces){
     if(m.group==='bridge'&&mat!=='wood')continue
     for(let i=2;i<face.length;i++)add(v[face[0]],v[face[i-1]],v[face[i]])
   }
 }
 return (x,z)=>{
   let top=-Infinity
   for(const [a,h,b,c,d,e,f,u,v] of bins.get(bin(x)*256+bin(z))||[]){
     const i=(x-a)*c+(z-b)*d,j=(x-a)*e+(z-b)*f
     if(i>=-1e-5&&j>=-1e-5&&i+j<=1.00001)top=Math.max(top,h+u*i+v*j)
   }
   return top
 }
}
