import * as T from 'three'
import {forest} from './forest.js'

// Depth-based screen space ambient occlusion, reusing the main colour pass.
export function ambient(renderer){
 const buffer=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),samples:2})
 const output=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const size=new T.Vector2()
 const uni={picture:{value:buffer.texture},depthMap:{value:buffer.depthTexture},pixel:{value:new T.Vector2()},inv:{value:new T.Matrix4()},gain:{value:1}}
 output.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   depthWrite:false,depthTest:false,uniforms:uni,
   vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`varying vec2 st;
    uniform sampler2D picture,depthMap;uniform mat4 inv;uniform vec2 pixel;uniform float gain;
    vec3 positionAt(vec2 uv){
      vec4 p=inv*vec4(uv*2.-1.,texture2D(depthMap,uv).r*2.-1.,1.);
      return p.xyz/p.w;
    }
    void main(){
      vec3 rgb=texture2D(picture,st).rgb;
      vec3 p=positionAt(st);
      vec3 n=normalize(cross(dFdx(p),dFdy(p)));
      float occ=0.;
      if(p.z> -440.&&p.z<0.){
        float scale=clamp(-p.z*.019,.44,3.4);
        float radius=clamp(scale/max(.0001,-p.z*pixel.y*inv[1][1]*2.),3.,48.);
        for(int i=0;i<16;i++){
          float a=float(i)*2.39996;
          vec2 q=st+vec2(cos(a),sin(a))*pixel*max(1.5,radius*(float(i)+.5)/16.);
          vec3 v=positionAt(q)-p;
          float d=max(.0001,length(v));
          float ambient=max(0.,(dot(v,n)-scale*.016)/d-.056);
          occ+=ambient*(1.-smoothstep(.23,1.6,d/scale));
        }
      }
      rgb*=1.-clamp(occ*.121*gain,0.,.49);
      gl_FragColor=vec4(rgb,1.);
      #include <colorspace_fragment>
    }`
 })))
 return (scene,camera,mode)=>{
   renderer.getDrawingBufferSize(size)
   buffer.setSize(size.x,size.y)
   uni.pixel.value.set(1/size.x,1/size.y)
   uni.inv.value.copy(camera.projectionMatrixInverse)
   uni.gain.value=mode==='high'?1.15:.9
   renderer.setRenderTarget(buffer);renderer.render(scene,camera)
   renderer.setRenderTarget(null);renderer.render(output,ortho)
 }
}

const code=`
uniform sampler2D detailMap,contactMap;
uniform float finish;
float contactAt(vec3 p){return texture2D(contactMap,(p.xz+vec2(512.,840.))/vec2(1024.,1152.)).r;}
float seam(vec2 uv,float width){
 vec2 a=max(fwidth(uv),vec2(.0001));
 vec2 f=abs(fract(uv+.5)-.5);
 vec2 line=1.-smoothstep(vec2(width),vec2(width)+a,f);
 line*=1.-smoothstep(.02,.36,a);
 return max(line.x,line.y);
}
float cell(vec2 p){return fract(52.982*fract(dot(floor(p),vec2(.06711,.00583))));}
`

export function surface(mat,kind,uniforms){
 const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey()
 mat.customProgramCacheKey=()=>key+'-real-'+kind
 mat.onBeforeCompile=(s,r)=>{
   prev.call(mat,s,r)
   Object.assign(s.uniforms,uniforms)
   const instance=kind==='road'||kind==='interior'||kind==='bridge'
   const shared='varying vec3 surfaceP,surfaceN;\n'
   s.vertexShader=shared+s.vertexShader.replace('#include <project_vertex>',`
     surfaceP=(modelMatrix*${instance?'instanceMatrix*':''}vec4(transformed,1.)).xyz;
     surfaceN=normalize(mat3(modelMatrix)*${instance?'mat3(instanceMatrix)*':''}normal);
     #include <project_vertex>
   `)
   let body
   if(kind==='road'||kind==='paving')body=`
     vec2 t=surfaceP.xz;
     vec3 detail=texture2D(detailMap,t*.34).rgb;
     bool asphalt=diffuseColor.r<.15&&diffuseColor.g<.17;
     float tone=1.;
     if(asphalt){
       tone=.89+(detail.g-.5)*1.04+(texture2D(detailMap,t*.062).g-.5)*.38;
     }else if(diffuseColor.b<.58&&diffuseColor.r>.32){
       vec2 tile=t*vec2(1.73,2.82);
       tile.x+=.5*mod(floor(tile.y),2.);
       tone=.99+(detail.r-.5)*.72-.27*seam(tile,.012)+.086*(cell(tile)-.5);
     }else tone+=(detail.r-.5)*.42;
     outgoingLight*=mix(1.,tone*contactAt(surfaceP),finish);`
   else if(kind==='interior'||kind==='bridge')body=`
     vec2 t=abs(surfaceN.y)>.6?surfaceP.xz:vec2(surfaceP.x+surfaceP.z,surfaceP.y);
     vec3 d=texture2D(detailMap,t*vec2(.18,.55)).rgb;
     float wood=step(diffuseColor.b*1.65,diffuseColor.r);
     outgoingLight*=1.+finish*mix(.28*(d.r-.5),.81*(d.b-.5),wood);`
   else body=`
     vec3 n=abs(surfaceN);
     bool vertical=n.y<.48;
     vec2 uv=vertical?vec2(n.x>n.z?surfaceP.z:surfaceP.x,surfaceP.y):surfaceP.xz;
     vec3 detail=texture2D(detailMap,uv*.366).rgb;
     float distanceFade=1.-smoothstep(66.,275.,length(cameraPosition-surfaceP));
     bool glass=vertical&&diffuseColor.b>diffuseColor.r*1.68&&diffuseColor.g>diffuseColor.r*1.41;
     bool brick=diffuseColor.r>diffuseColor.b*1.48&&diffuseColor.g<diffuseColor.r*.84;
     float tone=1.+(detail.r-.5)*.57;
     if(brick&&vertical){
       vec2 grid=uv*vec2(6.6,15.);
       grid.x+=mod(floor(grid.y),2.)*.5;
       tone+=.16*(cell(grid)-.5)*distanceFade+.29*seam(grid,.032);
     }else if(!glass){
       vec2 grid=uv*(vertical?vec2(1.15,1.61):vec2(.59,.75));
       tone+=.052*(cell(grid)-.5)-.16*seam(grid,.0045);
       tone+=.071*(texture2D(detailMap,uv*vec2(.32,.013)).r-.5);
     }
     bool shrub=diffuseColor.g>diffuseColor.r*1.25&&diffuseColor.g>diffuseColor.b*1.21;
     if(shrub)tone=.93+1.12*(detail.g-.5);
     vec3 litSurface=outgoingLight*tone;
     if(glass){
       vec3 dir=reflect(normalize(surfaceP-cameraPosition),surfaceN);
       float elev=smoothstep(-.14,.66,dir.y+.017*(detail.r-.5));
       vec3 sky=mix(vec3(.019,.047,.039),vec3(.28,.46,.65),elev);
       float fres=pow(1.-abs(dot(dir,surfaceN)),3.);
       litSurface=mix(outgoingLight,sky,.33+fres*.37);
       litSurface+=vec3(.38,.33,.23)*pow(max(0.,dot(dir,normalize(vec3(.64,.82,.55)))),96.);
       litSurface=mix(litSurface,outgoingLight,${kind==='wall'?'night':'0.'});
     }
     ${kind==='far'?`
       if(vertical){
         vec2 cellUV=uv*vec2(.27,.284);
         vec2 v=abs(fract(cellUV)-.5);
         float frame=1.-smoothstep(.28,.33,max(v.x,v.y));
         frame*=smoothstep(.004,.055,v.x);
         litSurface=mix(litSurface,litSurface*vec3(.17,.32,.39),frame*.87);
       }`:''}
     outgoingLight=mix(outgoingLight,litSurface,finish);`
   s.fragmentShader=shared+code+s.fragmentShader.replace('#include <opaque_fragment>',body+'\n#include <opaque_fragment>')
 }
}

export function realism({textures,scene,camera,renderer,clock,plants,reliefShader,invalidate}){
 const loader=new T.TextureLoader()
 let ready=0
 const control=document.getElementById('quality'),ao=document.getElementById('occlusion')
 function texture(key,repeat=true){
   const t=loader.load(textures[key],()=>{
     control.dataset.loaded=String(++ready)
     invalidate()
   },undefined,()=>{control.dataset.error=key})
   if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
   t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
   return t
 }
 const uniforms={detailMap:{value:texture('surfaces')},contactMap:{value:texture('contact',false)},finish:{value:1}}
 Object.assign(reliefShader.uniforms,uniforms,{grassMap:{value:texture('grass')}})
 reliefShader.fragmentShader='uniform sampler2D grassMap;\n'+code+reliefShader.fragmentShader.replace('c*=dapple;',`
   if(park){
     float grass=texture2D(grassMap,world.xz*.41).r;
     float clump=texture2D(grassMap,world.xz*.043).r;
     c*=mix(vec3(1.),vec3(.78,.91,.84)*(.94+.92*(grass-.5)+.42*(clump-.5)),finish);
   }
   if(!water)c*=mix(1.,contactAt(world),finish);
   c*=dapple;`)
 scene.traverse(o=>{
   if(!o.isInstancedMesh)return
   if(o.name==='琴湖栈桥'){
     o.material=o.material.clone()
     surface(o.material,'bridge',uniforms)
   }else if(['车道','步道','泊位铺装','缘石'].includes(o.name))surface(o.material,'road',uniforms)
   else if(o.name==='室内饰面')surface(o.material,'interior',uniforms)
 })
 const trees=forest(scene,plants,texture('branches',false),clock,uniforms.detailMap)
 const process=ambient(renderer)
 document.getElementById('qualityRow').hidden=false
 const fold=document.getElementById('fold')
 fold.hidden=false
 fold.onclick=()=>{
   const collapsed=document.body.classList.toggle('compactView')
   fold.setAttribute('aria-expanded',String(!collapsed))
   fold.textContent=collapsed?'展开面板':'收起面板'
   invalidate()
 }
 control.value=innerWidth<=760?'auto':'high'
 let occlusion=true
 function update(){
   uniforms.finish.value=control.value==='low'?0:1
   ao.disabled=control.value==='low'
   ao.setAttribute('aria-pressed',String(occlusion&&!ao.disabled))
   invalidate()
 }
 ao.onclick=()=>{occlusion=!occlusion;update()}
 control.onchange=update
 update()
 return {
   prepare(group,key){
     group.traverse(o=>{
       if(!o.isMesh||['ground','edge','fixtures'].includes(o.name))return
       if(key==='overview')o.material=o.material.clone()
       surface(o.material,key==='plaza'||o.name==='plaza'?'stone':key==='overview'?'far':'wall',uniforms)
     })
   },
   render(model,factor){
     const mode=control.value
     trees(camera,mode,factor)
     const useAO=model&&occlusion&&mode!=='low'&&camera.position.y<540
     if(document.body.dataset.ao!==String(useAO))document.body.dataset.ao=String(useAO)
     if(useAO)process(scene,camera,mode)
     else renderer.render(scene,camera)
   }
 }
}
