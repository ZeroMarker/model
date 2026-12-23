import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'

// Each glass quad keeps a single deterministic light state, even when heights change.
function panes(g){
 const c=g.attributes.color
 if(!c)return
 const mask=new Float32Array(c.count), parent=new Int32Array(c.count).fill(-1)
 const glass=new Set(['19,40,48','48,82,94','62,105,125','15,33,41'])
 for(let i=0;i<c.count;i++){
   const rgb=[c.getX(i),c.getY(i),c.getZ(i)].map(v=>Math.round(255*v))
   if(glass.has(rgb.join(',')))parent[i]=i
 }
 function root(i){while(parent[i]!==i)i=parent[i];return i}
 const idx=g.index.array
 for(let i=0;i<idx.length;i+=3){
   const a=idx[i],b=idx[i+1],d=idx[i+2]
   if(parent[a]>=0&&parent[b]>=0&&parent[d]>=0){
     parent[root(b)]=root(a)
     parent[root(d)]=root(a)
   }
 }
 for(let i=0;i<c.count;i++)if(parent[i]>=0){
   const rand=Math.sin(root(i)*47.391)*9833.62
   const v=rand-Math.floor(rand)
   mask[i]=v<.51?0:.6+v*.42
 }
 g.setAttribute('lit',new T.BufferAttribute(mask,1))
}

export function lighting({scene,camera,renderer,sun,streets,lakes,reliefShader,invalidate,clock}){
 const night={value:0},on={value:0}
 const hemi=scene.children.find(o=>o.isHemisphereLight)
 const mobile=innerWidth<=760
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 scene.add(sun.target)
 sun.shadow.mapSize.setScalar(mobile?1024:2048)
 sun.shadow.bias=-.00032
 sun.shadow.normalBias=.053
 const sky=new T.Mesh(new T.SphereGeometry(4500,40,24),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{night},
   vertexShader:`varying vec3 dir;
   void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
   fragmentShader:`varying vec3 dir;uniform float night;
   void main(){
    vec3 d=normalize(dir);
    float t=pow(clamp(d.y*1.75,0.,1.),.65);
    vec3 c=mix(mix(vec3(.86,.89,.89),vec3(.11,.4,.88),t),mix(vec3(.103,.145,.31),vec3(.003,.009,.05),t),night);
    float s=max(dot(d,normalize(vec3(.64,.82,.55))),0.);
    c+=mix(vec3(1.,.8,.48),vec3(.67,.8,1.),night)*(.25*pow(s,32.)+2.*smoothstep(.99978,.99994,s));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 }))
 sky.frustumCulled=false
 sky.renderOrder=-100
 scene.add(sky)
 // Ground irradiance from the actual lamp-head coordinates.
 const canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=2304
 const ctx=canvas.getContext('2d')
 ctx.scale(2,2)
 ctx.fillStyle='black';ctx.fillRect(0,0,1024,1152)
 ctx.globalCompositeOperation='lighter'
 const lamps=[]
 for(const [key,x,y,z,,angle] of streets.items){
   if(streets.models[key].group!=='lamp')continue
   const a=x+Math.sin(angle),b=-y+Math.cos(angle)
   lamps.push([a,z,b])
   const u=a+512,v=b+840
   const light=ctx.createRadialGradient(u,v,0,u,v,8)
   for(const [s,c] of [[0,255],[.38,149],[.74,37],[1,0]])light.addColorStop(s,'rgb('+c+',0,0)')
   ctx.fillStyle=light;ctx.fillRect(u-8,v-8,16,16)
 }
 const pool=new T.CanvasTexture(canvas)
 pool.flipY=false
 const pos=new T.Float32BufferAttribute(lamps.flat(),3)
 const dots=new T.BufferGeometry()
 dots.setAttribute('position',pos)
 const halos=new T.Points(dots,new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_PointSize=clamp(1500./max(1.,-p.z),3.,94.);
    gl_Position=projectionMatrix*p;
   }`,fragmentShader:`void main(){
    float d=length(gl_PointCoord-.5);
    gl_FragColor=vec4(1.,.74,.36,exp(-d*9.)+.75*(1.-smoothstep(.045,.1,d)));
   }`
 }))
 halos.frustumCulled=false
 scene.add(halos)
 const lightCode=`uniform float night,lampsOn;uniform sampler2D pool;
 vec3 glow(vec3 p){return vec3(1.,.55,.19)*texture2D(pool,(p.xz+vec2(512.,840.))/vec2(1024.,1152.)).r*lampsOn;}`
 const uniforms={night,lampsOn:on,pool:{value:pool}}
 Object.assign(reliefShader.uniforms,uniforms)
 reliefShader.fragmentShader=lightCode+reliefShader.fragmentShader.replace('gl_FragColor=vec4(c,1.);',
   'c=c*mix(vec3(1.),vec3(.079,.126,.26),night)+glow(world)*(.14+c); gl_FragColor=vec4(c,1.);')
 function modify(mat,buildings){
   mat.customProgramCacheKey=()=>buildings?'windows10':'street10'
   mat.onBeforeCompile=shader=>{
     Object.assign(shader.uniforms,uniforms)
     const vary=buildings?'varying float win;':'varying vec3 wp;'
     shader.vertexShader=vary+(buildings?'attribute float lit;':'')+'\n'+shader.vertexShader.replace('#include <project_vertex>',
      (buildings?'win=lit;':'wp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;')+'\n#include <project_vertex>')
     const extra=buildings?'outgoingLight+=night*win*mix(vec3(1.18,.52,.13),vec3(1.,.88,.59),smoothstep(.88,1.,win));':
      'outgoingLight+=glow(wp)*(.14+diffuseColor.rgb);'
     shader.fragmentShader=lightCode+vary+'\n'+shader.fragmentShader.replace('#include <opaque_fragment>',extra+'\n#include <opaque_fragment>')
   }
 }
 scene.traverse(o=>{
   if(!o.isInstancedMesh)return
   o.receiveShadow=true
   o.castShadow=streets.models[o.name]?.group!=='paving'
   if(streets.models[o.name]?.group==='paving'){
     o.material=o.material.clone()
     modify(o.material,false)
   }
 })
 let shadow
 function prepare(group,key){
   group.traverse(o=>{
     if(!o.isMesh)return
     if(o.name==='ground'){
       shadow=new T.Mesh(o.geometry,new T.ShadowMaterial({opacity:.32,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
       shadow.receiveShadow=true
       shadow.raycast=()=>{}
       scene.add(shadow)
       return
     }
     o.castShadow=o.receiveShadow=true
     if(key!=='overview'&&key!=='plaza'){
       panes(o.geometry)
       o.material=o.material.clone()
       modify(o.material,true)
     }
   })
 }
 // Limit mirror rendering to one nearby basin to avoid recursive mirror passes.
 const mirrors=lakes.map(({level,points})=>{
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(points,3))
   const mirror=new Reflector(g,{textureWidth:mobile?384:768,textureHeight:mobile?384:768,multisample:0,clipBias:.0002})
   mirror.rotation.x=-Math.PI/2
   mirror.material.uniforms.night=night
   mirror.material.uniforms.waveTime=clock||{value:0}
   mirror.material.vertexShader='varying vec2 coord;'+mirror.material.vertexShader.replace('void main() {','void main() {coord=position.xy;')
   mirror.material.fragmentShader=`uniform sampler2D tDiffuse;uniform float night,waveTime;varying vec4 vUv;varying vec2 coord;
   void main(){
     float r=sin(coord.y*4.+sin(coord.x*1.7+waveTime*.53)+waveTime*1.3)+.6*sin(coord.y*8.+coord.x*.81-waveTime*2.1);
     r*=1.-smoothstep(.15,1.8,fwidth(coord.y));
     vec3 reflected=texture2D(tDiffuse,vUv.xy/vUv.w+vec2(.001,.004)*r).rgb;
     vec3 base=mix(vec3(.025,.22,.235),vec3(.004,.026,.061),night);
     gl_FragColor=vec4(mix(base,reflected,.47+night*.2)+r*.007,1.);
     #include <colorspace_fragment>
   }`
   mirror.visible=false
   mirror.raycast=()=>{}
   scene.add(mirror)
   g.computeBoundingBox()
   const b=g.boundingBox
   return {mirror,level,box:new T.Box2(new T.Vector2(b.min.x,-b.max.y),new T.Vector2(b.max.x,-b.min.y))}
 })
 const button=document.getElementById('time')
 button.hidden=false
 let dark=['#night','#lake-night'].includes(location.hash)
 function label(){
   button.textContent=dark?'切换白昼':'切换夜景'
   document.body.dataset.time=dark?'night':'day'
   invalidate()
 }
 button.onclick=()=>{dark=!dark;label()}
 label()
 let previous=0
 function update(target,factor,model,roads){
   const isNight=dark&&model
   night.value=Number(isNight)
   on.value=Number(isNight&&roads)
   button.disabled=!model
   button.textContent=model?(dark?'切换白昼':'切换夜景'):'地形模式'
   if(previous!==factor){
     lamps.forEach(([,y],i)=>pos.setY(i,y*factor+4.75))
     pos.needsUpdate=true
     previous=factor
   }
   halos.visible=!!on.value
   hemi.color.set(isNight?0x96bcff:0xeaf5ff)
   hemi.groundColor.set(isNight?0x6f779d:0xe7dcc9)
   hemi.intensity=isNight?.54:1.28
   sun.color.set(isNight?0x9cbfff:0xffebcb)
   sun.intensity=isNight?.34:2.45
   const dist=camera.position.distanceTo(target)
   const radius=T.MathUtils.clamp(dist*1.13,58,840)
   sun.target.position.copy(target)
   sun.position.copy(target).addScaledVector(new T.Vector3(.64,.82,.55),radius+170)
   sun.castShadow=model&&!isNight
   const sc=sun.shadow.camera
   Object.assign(sc,{left:-radius,right:radius,bottom:-radius,top:radius,near:.5,far:radius*3+500})
   sc.updateProjectionMatrix()
   if(shadow){shadow.visible=sun.castShadow;shadow.scale.y=factor}
   let nearest=null,best=125
   for(const m of mirrors){
     m.mirror.visible=false
     const d=m.box.distanceToPoint(new T.Vector2(target.x,target.z))
     if(d<best){best=d;nearest=m}
   }
   if(model&&nearest&&dist<470){
     nearest.mirror.position.y=nearest.level*factor+.014
     nearest.mirror.visible=true
   }
 }
 return {prepare,update}
}
