import * as T from 'three'

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const local=(p,x,z)=>[x-p.x,p.z-z]
export const world=(p,u,d,l=0)=>[p.x+u,p.z-d,l]
export function interiorAt(plans,x,z){
 return plans.find(p=>{
   const [u,d]=local(p,x,z)
   return d>=-p.entry&&d<=11.55&&Math.abs(u)<(d<0?1.1:14)
 })
}
export function allowed(p,u,d,l){
 const a=Math.abs(u)
 if(d< -p.entry||a>13.68||d>11.08)return false
 if(d<.3&&(!l||d<.28))return !l&&a<1.08
 if(d>3.45&&d<4.04&&a>3.48&&Math.abs(a-8)>.65)return false
 if(d>3.46&&Math.abs(a-3.75)<.285)return false
 if(d>3.54&&d<9.76&&a>.885&&a<1.68)return false
 if(a<=.885&&d>=3.54&&d<9.76&&l!==Number(d>=7))return false
 if(!l&&a<1.68&&d>=9.76)return false
 if(p.solid[l].some(([x0,x1,d0,d1])=>u>x0&&u<x1&&d>d0&&d<d1))return false
 return true
}
export function floorStep(u,d,l){
 if(Math.abs(u)<=.885&&d>=6.75&&d<=7.25)return Number(d>=7)
 return l
}
export function foot(p,x,z,l,surface){
 const [u,d]=local(p,x,z)
 if(d<0){
   const [start,end,pad]=p.id==='lib'?[-17.11,-6.4,.18]:p.id==='office'?[-3.9,-2.4,.27]:[-2.25,-.75,.05]
   const base=p.base-(p.id==='lib'?4.64:.56)
   const blend=clamp((d+p.entry)/2,0,1)
   const h=surface(x,z)
   return Math.max(h,h*(1-blend)+(base+pad)*blend,p.base-(p.base-base-pad)*(1-clamp((d-start)/(end-start),0,1))-(1-blend)*2)
 }
 return p.base+p.rise*(Math.abs(u)<1&&d>=3.54&&d<9.76?clamp((d-3.75)/5.75,0,1):l)
}
// Two layers of 0.25 drawing unit navigation cells, joined only on the flight.
export function insidePath(p,from,to){
 const width=113,rows=151,n=width*rows
 const id=(i,j,l)=>l*n+(j+102)*width+i+56
 const decode=k=>[(k%width-56)/4,(Math.floor((k%n)/width)-102)/4,Math.floor(k/n)]
 function snap([x,z,l=0]){
   const [u,d]=local(p,x,z)
   let best=Infinity,key=-1
   for(let i=Math.round(u*4)-2;i<=Math.round(u*4)+2;i++)
   for(let j=Math.round(d*4)-2;j<=Math.round(d*4)+2;j++){
     const distance=Math.hypot(i/4-u,j/4-d)
     if(distance<best&&allowed(p,i/4,j/4,l)){best=distance;key=id(i,j,l)}
   }
   if(key<0)throw Error('Invalid indoor point '+[p.id,x,z,l])
   return key
 }
 const a=snap(from),b=snap(to)
 const prev=new Int32Array(n*2).fill(-1),queue=[a]
 prev[a]=a
 for(let i=0;i<queue.length&&prev[b]<0;i++){
   const k=queue[i],[u,d,l]=decode(k)
   for(const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0]]){
     const x=u+dx/4,z=d+dz/4,h=floorStep(x,z,l),q=id(x*4,z*4,h)
     if(prev[q]!==-1||!allowed(p,x,z,h))continue
     prev[q]=k;queue.push(q)
   }
 }
 if(prev[b]<0)throw Error('No indoor route '+[p.id,from,to])
 const result=[]
 for(let k=b;;k=prev[k]){
   result.push(world(p,...decode(k)))
   if(k===a)break
 }
 return result.reverse()
}
export function roomsScene(scene,plans){
 const groups=[]
 const cube=new T.BoxGeometry()
 const tint=new T.Color()
 const temp=new T.Object3D()
 for(const p of plans){
   const root=new T.Group()
   root.position.set(p.x,p.base,p.z)
   const material=new T.MeshLambertMaterial()
   material.onBeforeCompile=s=>{
     s.vertexShader='varying vec3 interiorPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
     interiorPos=(instanceMatrix*vec4(transformed,1.)).xyz;
     #include <project_vertex>`)
     s.fragmentShader='varying vec3 interiorPos;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float y=mod(interiorPos.y+.02,${p.rise.toFixed(3)});
      float bounce=.53+.13*smoothstep(.0,1.,y)+.075*cos(interiorPos.x*2.5)*cos(interiorPos.z*2.5);
      if(y>${(p.rise-.33).toFixed(3)}&&y<${(p.rise-.14).toFixed(3)}&&diffuseColor.r>.96)bounce=1.45;
      outgoingLight=.32*outgoingLight+diffuseColor.rgb*vec3(1.,.96,.89)*bounce;
      #include <opaque_fragment>`)
   }
   material.customProgramCacheKey=()=>p.id
   const m=new T.InstancedMesh(cube,material,p.blocks.length)
   p.blocks.forEach(([x,y,z,w,h,d,c,r],i)=>{
     temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.x=r;temp.updateMatrix()
     m.setMatrixAt(i,temp.matrix);m.setColorAt(i,tint.setHex(c))
   })
   m.name='室内饰面'
   m.receiveShadow=true
   m.raycast=()=>{}
   root.add(m)
   for(const [text,x,y,z,w,h,reverse] of p.signs){
     const canvas=document.createElement('canvas')
     canvas.width=768;canvas.height=Math.round(768*h/w)
     const ctx=canvas.getContext('2d')
     ctx.fillStyle='#'+p.accent.toString(16).padStart(6,'0')
     ctx.fillRect(0,0,768,canvas.height)
     ctx.fillStyle='#fff8df';ctx.textAlign='center';ctx.textBaseline='middle'
     ctx.font='600 '+Math.round(canvas.height*.55)+'px Microsoft YaHei, sans-serif'
     ctx.fillText(text,384,canvas.height*.51,710)
     const map=new T.CanvasTexture(canvas)
     map.colorSpace=T.SRGBColorSpace
     const obj=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
     obj.position.set(x,y,z);if(reverse)obj.rotation.y=Math.PI
     obj.raycast=()=>{};root.add(obj)
   }
   root.visible=false
   scene.add(root);groups.push(root)
 }
 return (visible,factor)=>groups.forEach((group,i)=>{
   group.visible=visible
   group.position.y=plans[i].base+(factor-1)*plans[i].ground
 })
}
