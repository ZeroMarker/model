import * as T from 'three'
export function heightMap({ground}){
 return (x,y)=>{
  const u=Math.min(279.99,Math.max(0,(x+780)/6)),v=Math.min(329.99,Math.max(0,(y+1020)/6))
  const i=Math.floor(u),j=Math.floor(v),t=u-i
  return (ground[j][i]*(1-t)+ground[j][i+1]*t)*(1-v+j)+(ground[j+1][i]*(1-t)+ground[j+1][i+1]*t)*(v-j)-45
 }
}
export function createCampus(data){
 const root=new T.Group(),h=heightMap(data)
 let verts=[],colors=[],ranges=[]
 const cache=new Map()
 function vertex([x,y,z],c){
  verts.push(x,z,-y)
  if(!cache.has(c))cache.set(c,new T.Color(c).toArray())
  colors.push(...cache.get(c))
 }
 function tri(a,b,c,t){vertex(a,t);vertex(b,t);vertex(c,t)}
 function quad(a,b,c,d,t){tri(a,b,c,t);tri(a,c,d,t)}
 function finish(name){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.92}))
  mesh.name=name;mesh.userData.ranges=ranges
  root.add(mesh);verts=[];colors=[];ranges=[]
 }
 const names=['地表','湖岸','水面','运动场','步道','车道','球场草坪']
 data.layers.forEach((points,k)=>{
  const col=[0x96b995,0xd9cda9,0x4daab4,0xbc735b,0xe8decc,0x65747c,0x679855][k]
  const lift=[0,.13,.18,.21,.33,.42,.26][k]
  for(let i=0;i<points.length;i+=2){
   const x=points[i],y=points[i+1]
   vertex([x,y,h(x,y)+lift],col)
  }
  finish(names[k])
 })
 function strip(x,y,X,Y,bottom,top,color,offset=0){
  const len=Math.hypot(X-x,Y-y)
  if(len<.02)return
  const p=(Y-y)/len*offset,q=(x-X)/len*offset
  quad([x+p,y+q,bottom],[X+p,Y+q,bottom],[X+p,Y+q,top],[x+p,y+q,top],color)
 }
 for(const [line,width,bridge] of data.links){
  for(let j=1;j<line.length;j++){
   const [x,y]=line[j-1],[X,Y]=line[j],len=Math.hypot(X-x,Y-y)
   if(len<.1)continue
   const pt=(s,r,lift)=>{
     const a=x+(X-x)*s+(Y-y)*r/len,b=y+(Y-y)*s-(X-x)*r/len
     return [a,b,h(a,b)+lift]
   }
   if(width>=7)for(let v=0;v<len;v+=9){
    const a=v/len,b=Math.min(1,(v+4)/len)
    quad(pt(a,-.1,.49),pt(a,.1,.49),pt(b,.1,.49),pt(b,-.1,.49),0xffde97)
   }
   if(bridge)for(const s of [-width/2,width/2]){
    for(let v=0;v<len;v+=6){
     const a=v/len,b=Math.min(1,(v+6)/len)
     quad(pt(a,s,.33),pt(b,s,.33),pt(b,s,1.23),pt(a,s,1.23),0xfff6dc)
    }
   }
  }
 }
 finish('桥栏与标线')
 const replaced=new Set(data.fusion?.sites.map(s=>s.id))
 for(const [id,name,p,n,type] of data.blocks){
  if(replaced.has(id))continue
  const ground=p.map(([x,y])=>h(x,y)),base=Math.max(...ground),roof=base+3.5*n
  const main=[198114623,651524248,198114620].includes(id)
  const color=id===198114623?0xd7b08a:main?0xfff7de:type==='apartments'?0xdab693:0xe7dcbd
  const shape=p.slice(0,-1).map(([x,y])=>new T.Vector2(x,y))
  const sign=T.ShapeUtils.isClockWise(shape)?-1:1
  for(const face of T.ShapeUtils.triangulateShape(shape,[])){
   tri(...face.map(k=>[...p[k],roof]),main?0xf7ebcd:type==='apartments'?0x9c5c46:0x9fa9a5)
  }
  for(let j=1;j<p.length;j++){
   const [x,y]=p[j-1],[X,Y]=p[j],l=Math.hypot(X-x,Y-y)
   if(l<.02)continue
   strip(x,y,X,Y,Math.min(...ground)-1,roof,color)
   strip(x,y,X,Y,roof-.32,roof+.17,0xffffee,.09*sign)
   const bays=Math.max(1,Math.floor(l/4))
   if(l<2)continue
   for(let i=0;i<bays;i++){
    const a=(i+.16)/bays,b=(i+.84)/bays
    const u=x+a*(X-x),v=y+a*(Y-y),U=x+b*(X-x),V=y+b*(Y-y)
    for(let k=0;k<n;k++){
     const door=!k&&i===Math.floor(bays/2)&&l>12
     strip(u,v,U,V,base+k*3.5+(door?-.3:.94),base+k*3.5+2.79,door?0x243e45:(i+k)%4?0x486675:0x78939a,.075*sign)
    }
    if(main)strip(u,v,u+(X-x)*.22/l,v+(Y-y)*.22/l,base,roof,0xfff3d8,.18*sign)
   }
  }
  ranges.push([verts.length/9,id])
 }
 if(verts.length)finish('建筑')
 if(data.fusion)return root
 const [gx,gy]=data.gate,level=h(gx,gy)
 function beam(x,z,X,Z,width){
  const l=Math.hypot(X-x,Z-z),dx=(Z-z)*width/l/2,dz=(x-X)*width/l/2
  const p=[[x+dx,z+dz],[X+dx,Z+dz],[X-dx,Z-dz],[x-dx,z-dz]]
  const side=s=>p.map(([a,b])=>[gx+a,gy+a*.05+s,level+b])
  const a=side(1.6),b=side(-1.6)
  quad(...a,0xfff7de);quad(...b,0xfff7de)
  for(let i=0;i<4;i++)quad(a[i],a[(i+1)%4],b[(i+1)%4],b[i],0xd3caba)
 }
 for(const x of [-11,0,11])for(const s of [-1,1]){
  beam(x+s*4.1,-.4,x+s*3.15,15.7,1.22)
  beam(x+s*3.4,15.3,x+s*.08,17,1.16)
 }
 finish('三道拱门')
 data.trees.forEach(([x,y],i)=>{
  const z=h(x,y),r=1.8+i%6*.37
  strip(x-.23,y,x+.23,y,z-.2,z+4,0x805636)
  for(let k=0;k<6;k++){
   const point=j=>[x+r*Math.cos(j*Math.PI/3),y+r*Math.sin(j*Math.PI/3),z+4.3]
   const col=[0x377759,0x659346,0x528661,0x357c67,0x789545][i%5]
   tri(point(k),point(k+1),[x,y,z+4+r*1.44],col)
   tri(point(k+1),point(k),[x,y,z+1.9],col)
  }
 })
 finish('示意植被')
 return root
}
