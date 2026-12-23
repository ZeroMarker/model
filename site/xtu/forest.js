import * as T from 'three'

// Build connected tapered limbs and oriented sprays in local tree coordinates.
export function treeGeometry(name,near,remote=false){
 const willow=name==='垂柳',pine=name==='杉树',flower=name==='乔木5'
 let seed=41+name.charCodeAt(name.length-1)
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const V=(...a)=>new T.Vector3(...a)
 const leaves=[],uv=[],tone=[],wood=[],bark=[]
 const colors={'乔木0':0x638744,'乔木1':0x42784b,'乔木2':0x7c963e,'乔木3':0x376747,'乔木5':0xf3ded0,'杉树':0x2f6347,'垂柳':0x7ca740}
 const green=new T.Color(colors[name]||0x508346)
 function branch(a,b,r,t){
   const axis=b.clone().sub(a).normalize()
   const side=axis.clone().cross(V(.1,0,1)).normalize(),up=side.clone().cross(axis)
   const sides=near?6:4
   function vertex(end,i){
     const angle=i*Math.PI*2/sides
     const vec=side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up,Math.sin(angle))
     const p=vec.multiplyScalar(end?t:r).add(end?b:a)
     wood.push(...p.toArray())
     bark.push(...new T.Color(0x74553b).multiplyScalar(.67+.28*Math.cos(2*angle)+rand()*.19).toArray())
   }
   for(let j=0;j<sides;j++){
     vertex(0,j);vertex(1,j);vertex(1,j+1)
     vertex(0,j);vertex(1,j+1);vertex(0,j+1)
   }
 }
 function spray(p,angle,w,h,droop=false){
   const sideways=V(Math.cos(angle),0,Math.sin(angle))
   const tilt=droop?.07:rand()*2.6-1.3
   const rise=V(-Math.sin(angle)*tilt,1,Math.cos(angle)*tilt).normalize()
   if(!droop)sideways.applyAxisAngle(rise.clone().cross(sideways).normalize(),(rand()-.5)*1.6)
   const tile=droop?3:Math.floor(rand()*3)
   const tint=green.clone().multiplyScalar(.83+rand()*.57)
   if(flower&&rand()<.28)tint.setHex(0x658039)
   for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      const q=p.clone().addScaledVector(sideways,(u-.5)*w).addScaledVector(rise,(v-(droop?.95:.27))*h)
      leaves.push(...q.toArray())
      uv.push(((tile%2)+.008+u*.984)/2,(1-Math.floor(tile/2)+.008+v*.984)/2)
      tone.push(...tint.clone().multiplyScalar(.57+q.y*.68+v*.16).toArray())
   }
 }
 const trunk=V(.012,.38,0),tip=V(0,.96,0)
 branch(V(0,-.027,0),trunk,.027,.018)
 branch(trunk,tip,.018,.0035)
 const count=remote?5:near?23:12
 for(let i=0;i<count;i++){
   const v=i/count,a=i*2.399+rand()*.42
   const rad=(pine?.239*(1-v):.241*Math.sqrt(1-v*v))*(.73+.31*rand())
   const leaf=V(rad*Math.cos(a),.40+.48*v+rand()*.07,rad*Math.sin(a))
   const foot=trunk.clone().lerp(tip,v*.86)
   foot.y-=.095
   const joint=foot.clone().lerp(leaf,.53)
   joint.y-=.036
   if(near){
     branch(foot,joint,.0095,.006);branch(joint,leaf,.006,.0025)
     const fork=joint.clone().add(V(-.07*Math.sin(a),.092,.07*Math.cos(a)))
     branch(joint,fork,.005,.002)
     spray(fork,a,.23,.226)
   }else if(!remote)branch(foot,leaf,.009,.003)
   const size=(pine?.275*(1-v*.53):.32)*(remote?1.57:near?1:1.36)
   for(let j=0;j<(remote?2:near?5:3);j++){
     const yaw=a+j*1.273
     const center=leaf.clone().add(V(.045*Math.sin(yaw),rand()*.074-.037,.045*Math.cos(yaw)))
     const width=size*(.81+.33*rand())
     spray(center,yaw,width,width*(.58+.44*rand()))
   }
   if(willow)spray(leaf,a+1.57,.245,.32+rand()*.24,true)
 }
 function geometry(xyz,c,tex){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   g.setAttribute('color',new T.Float32BufferAttribute(c,3))
   if(tex)g.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
   g.computeVertexNormals()
   return g
 }
 return [geometry(wood,bark),geometry(leaves,tone,uv)]
}

export function forest(scene,plants,atlas,clock,detail){
 const groups=[]
 const wood=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 wood.onBeforeCompile=shader=>{
   shader.uniforms.barkMap=detail
   shader.vertexShader='varying vec3 barkP;\n'+shader.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position; barkP=position;')
   shader.fragmentShader='varying vec3 barkP; uniform sampler2D barkMap;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float grain=texture2D(barkMap,vec2(barkP.y*.76,(barkP.x+barkP.z)*5.3)).b;
      float fissure=texture2D(barkMap,vec2((barkP.x-barkP.z)*7.,barkP.y*.67)).r;
      diffuseColor.rgb*=vec3(.87,.94,1.03)*(.98+1.66*(grain-.5)+1.09*(fissure-.5))*smoothstep(-.19,.16,barkP.y);
   `)
 }
 const crown=new T.MeshLambertMaterial({map:atlas,alphaTest:.33,vertexColors:true,side:T.DoubleSide})
 const depth=new T.MeshDepthMaterial({map:atlas,alphaTest:.33,depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 const wind=shader=>{
   shader.uniforms.elapsed=clock
   shader.vertexShader='uniform float elapsed;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float gust=elapsed*1.52+dot(instanceMatrix[3].xz,vec2(.193,.071));
    float ripple=.012*sin(gust)+.005*sin(gust*2.61+position.y*11.)+.0025*cos(elapsed*5.3+position.x*21.);
    transformed.xz+=vec2(ripple,ripple*.46)*smoothstep(.19,.91,position.y);
   `)
 }
 crown.onBeforeCompile=shader=>{
    wind(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*reflectedLight.indirectDiffuse*.34;
      #include <opaque_fragment>
    `)
 }
 depth.onBeforeCompile=wind
 scene.traverse(o=>{
   if(o.isInstancedMesh&&plants.models[o.name]?.group==='trees')groups.push({far:o})
 })
 for(const group of groups){
   const far=group.far
   group.sources=plants.items.filter(row=>row[0]===far.name)
   group.bands=[true,false,false].map((near,k)=>treeGeometry(far.name,near,k===2).map((g,i)=>{
     const mesh=new T.InstancedMesh(g,i?crown:wood,group.sources.length)
     if(i)mesh.customDepthMaterial=depth
     mesh.castShadow=mesh.receiveShadow=true
     mesh.count=0;mesh.frustumCulled=false
     mesh.raycast=()=>{}
     far.parent.add(mesh)
     return mesh
   }))
 }
 let previous=new T.Vector3(Infinity,0,0),oldMode='',oldFactor=0
 const mat=new T.Matrix4(),tint=new T.Color()
 return (camera,mode,factor)=>{
   if(oldFactor===factor&&oldMode===mode&&previous.distanceToSquared(camera.position)<2.25)return
   oldFactor=factor;oldMode=mode;previous.copy(camera.position)
   const range=mode==='high'?[67,215]:mode==='walk'?[24,85]:mode==='auto'?[36,142]:[0,0]
   const total=[0,0,0]
   for(const {sources,far,bands} of groups){
     const levels=mode==='low'?[[],[],[far]]:bands
     for(const m of [far,...bands.flat()])m.visible=false
     for(const m of levels.flat())m.count=0
     for(const [,x,y,z,s,yaw] of sources){
       const d=Math.hypot(camera.position.x-x,camera.position.z+y,camera.position.y-z*factor-s*.58)
       if(mode==='walk'&&d>340)continue
       const shift=9*Math.sin(x*5.54+y*9.5)
       const k=d<range[0]?0:d<range[1]+(mode==='low'?0:shift)?1:2
       total[k]++
       mat.makeRotationY(yaw);mat.scale(new T.Vector3(s,s,s));mat.setPosition(x,z*factor,-y)
       tint.setScalar(.86+.25*(.5+.5*Math.cos(x*11+y)))
       for(const m of levels[k]){
         m.setMatrixAt(m.count,mat);m.setColorAt(m.count++,tint)
       }
     }
     for(const m of levels.flat()){
       m.visible=m.count>0
       m.instanceMatrix.needsUpdate=true
       if(m.instanceColor)m.instanceColor.needsUpdate=true
       if(m===far&&m.visible)m.computeBoundingSphere()
     }
   }
   document.body.dataset.lod=total.join(',')
 }
}
