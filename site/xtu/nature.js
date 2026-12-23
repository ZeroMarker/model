import * as T from 'three'

// Reuse the same prototypes and planting coordinates as the Blender scene.
export function nature(spec,scene,clock){
 const root=new T.Group()
 root.name='校园自然景观'
 scene.add(root)
 const palette=Object.fromEntries(Object.entries(spec.materials).map(([k,v])=>[k,new T.Color(v)]))
 const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
 const items=new Map()
 for(const [key,...placement] of spec.items){
   if(!items.has(key))items.set(key,[])
   items.get(key).push(placement)
 }
 const layers=[]
 const stamp=document.createElement('canvas')
 stamp.width=2048
 stamp.height=2304
 const ctx=stamp.getContext('2d')
 ctx.scale(2,2)
 ctx.translate(512,840)
 ctx.fillStyle='white'
 ctx.fillRect(-512,-840,1024,1152)
 const shade=ctx.createRadialGradient(0,0,.1,0,0,1)
 shade.addColorStop(0,'rgba(0,0,0,.52)')
 shade.addColorStop(.62,'rgba(0,0,0,.35)')
 shade.addColorStop(1,'rgba(0,0,0,0)')
 for(const [key,instances] of items){
   const {v,faces,group}=spec.models[key]
   const xyz=[],colors=[]
   for(const [color,...indices] of faces){
     for(let k=2;k<indices.length;k++){
       for(const i of [indices[0],indices[k-1],indices[k]]){
         const [x,y,z]=v[i]
         xyz.push(x,z,-y)
         colors.push(...palette[color].toArray())
       }
     }
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   geo.computeVertexNormals()
   const mesh=new T.InstancedMesh(geo,material,instances.length)
   if(clock&&group==='trees'){
     const wind=shader=>{
       shader.uniforms.windTime=clock
       shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
         #include <begin_vertex>
         float phase=instanceMatrix[3].x*.24+instanceMatrix[3].z*.105;
         float sway=.021*sin(phase+windTime*1.72)+.009*sin(windTime*3.1+phase*2.3+position.y*4.);
         vec2 drift=vec2(sway,.44*sway)*smoothstep(.22,1.1,position.y);
         transformed.xz+=transpose(mat2(instanceMatrix[0].xz,instanceMatrix[2].xz))*drift/max(length(instanceMatrix[0].xyz),.001);
       `)
     }
     mesh.material=material.clone()
     mesh.material.onBeforeCompile=wind
     mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
     mesh.customDepthMaterial.onBeforeCompile=wind
   }
   mesh.name=key
   mesh.raycast=()=>{} // Keep terrain elevation sampling and building picking unobstructed.
   root.add(mesh)
   const matrix=new T.Matrix4()
   const tint=new T.Color()
   instances.forEach(([x,y,z,s,yaw],i)=>{
     if(['trees','shrubs','rocks'].includes(group)){
       ctx.save()
       const tree=group==='trees'
       ctx.translate(x-(tree?.42:.17)*s,-y-(tree?.28:.1)*s)
       ctx.rotate(.61)
       ctx.scale(s*(tree?.7:.77),s*(tree?.43:.58))
       ctx.fillStyle=shade
       ctx.fillRect(-1,-1,2,2)
       ctx.restore()
       mesh.setColorAt(i,tint.setScalar(.84+.23*(.5+.5*Math.cos(x*11+y))))
     }
   })
   layers.push(factor=>{
     instances.forEach(([x,y,z,s,yaw],i)=>{
       matrix.makeRotationY(yaw)
       const sy=group==='paving'||group==='shore'||group==='bridge'?s*factor:s
       matrix.scale(new T.Vector3(s,sy,s))
       matrix.setPosition(x,z*factor,-y)
       mesh.setMatrixAt(i,matrix)
     })
     mesh.instanceMatrix.needsUpdate=true
     mesh.computeBoundingSphere()
   })
 }
 const texture=new T.CanvasTexture(stamp)
 texture.flipY=false
 let last
 return {texture,update(enabled,factor){
   root.visible=enabled
   if(!enabled||factor===last)return
   for(const fn of layers)fn(factor)
   last=factor
 }}
}
