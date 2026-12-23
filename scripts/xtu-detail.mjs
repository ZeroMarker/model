import * as T from 'three'

// Build directly in east/north/up metres, preserving every mapped corner.
// All dimensions other than the map and cited level counts are visual estimates.
const trim=0xf1eee2,frame=0x455760,metal=0x838e8d,glass=0x385c70
const finishes={
 clinic:[0xeceee7,0x347a85,'白色面砖与青色檐带'],
 engineering:[0xe4ddd2,0x98543c,'暖白面砖与陶红墙垛'],
 lab:[0xd7d5c8,0xa56b51,'灰白面砖与陶砖'],
 union:[0xa85c46,0xf2ede5,'红砖与浅色混凝土'],
 dorm:[0xe3cfb1,0x915443,'米色墙砖与陶红窗间墙'],
 housing:[0xdec9af,0x875445,'浅米饰面与棕红阳台'],
 hall:[0xd0b299,0x975039,'砂岩色墙面与砖红檐口'],
 canteen:[0xe4d4b3,0xaa4839,'米色石材与红色檐带'],
 garden:[0xd78a81,0x9b4035,'粉红面砖与深红檐带'],
 hotel:[0xedd9b7,0x996854,'浅黄石材与棕色边框'],
 villa:[0xe6d1b1,0x9e5b48,'浅色抹灰与陶瓦'],
 report:[0xc5cdd2,0x3e6882,'灰白墙面与蓝色金属板'],
 office:[0xded7c8,0x9b775c,'浅米面砖与铜色线脚'],
 business:[0xd6c2a3,0x7f6453,'浅褐石材与深色竖框'],
 school:[0xe4d8c6,0xab6652,'象牙白墙砖与红褐窗带'],
 bank:[0xe2e4e1,0x245786,'浅灰石材与蓝色铝板'],
 shop:[0xd5c4ac,0x984537,'浅灰墙面与砖红雨篷'],
 cover:[0xe3e6e7,0x526270,'银灰钢构与金属板'],
 link:[0xd5d2c4,0x798587,'浅灰墙面与铝框'],
 shed:[0xd0cbbd,0x787b78,'灰色抹面与金属檐口']
}
const roofs={red:0xb46647,blue:0x467798,white:0xd7d8cd,hall:0x757c77,eye:0xaebac0,cover:0xcdd6dc,quay:0x938e80,patch:0xabaca7,court:0xb3ab96,gray:0x93948e}
const tint=new Map()
function rgb(n){
 if(!tint.has(n))tint.set(n,new T.Color(n).toArray().map(v=>Math.round(v*255)))
 return tint.get(n)
}
export function rebuild(block,r,h){
 const [id,,ring,,type,L,W,az]=block
 const {profile:k,levels,pitch,bay,roof,index}=r
 const [wall,accent,finish]=finishes[k]
 const topHeight=levels*pitch
 const shade=Math.max(.8,Math.min(1.13,.79+(r.rgb[0]+r.rgb[1]+r.rgb[2])/1500))
 const cap=new T.Color(roofs[roof]).multiplyScalar(shade).getHex()
 const z=ring.map(([x,y])=>h(x,y))
 const base=Math.max(...z)+.29,bottom=Math.min(...z)-.75,H=base+topHeight
 const points=[],colors=[],indexList=[]
 let windows=0,doors=0,balconies=0
 function face(c,...v){
  const m=points.length/3,t=rgb(c)
  for(const [x,y,u] of v){points.push(x,u,-y);colors.push(...t,255)}
  indexList.push(m,m+1,m+2)
  if(v.length===4)indexList.push(m,m+2,m+3)
 }
 function edge(a,b,sign=1){
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
  const pt=(u,v,t)=>[a[0]+(dx*u+sign*dy*v)/len,a[1]+(dy*u-sign*dx*v)/len,t]
  const panel=(u,w,v,t,l,c)=>face(c,pt(u,v,t),pt(u+w,v,t),pt(u+w,v,t+l),pt(u,v,t+l))
  function ledge(u,w,v,t,d,l,c){
   panel(u,w,v+d,t,l,c)
   for(const y of [t,t+l])face(c,pt(u,v,y),pt(u+w,v,y),pt(u+w,v+d,y),pt(u,v+d,y))
   for(const x of [u,u+w])face(c,pt(x,v,t),pt(x,v+d,t),pt(x,v+d,t+l),pt(x,v,t+l))
  }
  return {pt,panel,ledge,len}
 }
 function box(x,y,w,d,t,l,c){
  const {ledge}=edge([x-w/2,y+d/2],[x+w/2,y+d/2])
  ledge(0,w,0,t,d,l,c)
  face(c,[x-w/2,y+d/2,t],[x+w/2,y+d/2,t],[x+w/2,y+d/2,t+l],[x-w/2,y+d/2,t+l])
 }
 function oval(x,y,a,b,t,height,c,inner=0){
  for(let i=0;i<40;i++){
   const p=(j,d=1,up=0)=>[x+a*d*Math.cos(j*Math.PI/20),y+b*d*Math.sin(j*Math.PI/20),t+up]
   face(c,p(i),p(i+1),p(i+1,1,height),p(i,1,height))
   if(inner)face(c,p(i,1,height),p(i+1,1,height),p(i+1,inner,height),p(i,inner,height))
   else face(c,p(i,1,height),p(i+1,1,height),[x,y,t+height])
  }
 }
 const holes=index===61?[[[-702,137],[-666,137],[-666,156],[-702,156]],[[-698,183],[-660,183],[-660,201],[-698,201]]]:[]
 const outer=ring.slice(0,-1)
 const vec=p=>p.map(([x,y])=>new T.Vector2(x,y))
 const shape=vec(outer),sign=T.ShapeUtils.isClockWise(shape)?-1:1
 const flat=[...outer,...holes.flat()]
 const roofFaces=T.ShapeUtils.triangulateShape(shape,holes.map(vec))
 for(const tri of roofFaces){
  face(cap,...tri.map(j=>[...flat[j],H]))
  if(type==='roof')face(trim,...tri.map(j=>[...flat[j],H-.34]))
 }
 function wallRun(a,b,j,s,interior=false){
  const {len,pt,panel,ledge}=edge(a,b,s)
  if(len<.05)return
  if(type==='roof'){
   panel(0,len,0,H-.34,.35,metal)
   if(len>W*1.18)for(let i=0;i<Math.ceil(len/8);i++){
    const [x,y]=pt((i+.5)*len/Math.ceil(len/8),-.4,0)
    box(x,y,.35,.35,bottom,H-.34-bottom,frame)
   }
   return
  }
  const main=j===r.front&&!interior
  if(main)r.frontVector=[s*(b[1]-a[1])/len,-s*(b[0]-a[0])/len]
  const portal=k==='union'&&main
  const span=portal?len*.32:0
  const entry=main&&len>2
  const edgeColor=interior?0xded6c6:wall
  if(portal){
   panel(0,len-span,0,bottom,H-bottom,wall)
   panel(len-span,span,0,bottom,base+pitch-bottom,wall)
   panel(len-span,span,0,H-pitch*.83,pitch*.83,wall)
   panel(len-span,span,-6,base+pitch,pitch*2.18,0x657c82)
   for(let i=0;i<9;i++)panel(len-span+span*(i+.5)/9,.16,-5.83,base+pitch,pitch*2.18,trim)
   for(let i=1;i<4;i++)ledge(len-span,span,-5.95,base+pitch+i*2.14,.48,.26,trim)
   for(const u of [len-span,len-1.95])ledge(u,1.95,-6,base+pitch,6.1,2.2*pitch,wall)
   ledge(len-span,span,-6,base+pitch,6.22,.21,trim)
   ledge(len-span,span,-6,H-pitch*.83,6.2,.23,trim)
   for(let i=0;i<12;i++)panel(len-span+i*span/12,.065,.22,base+pitch+.21,1.08,metal)
   panel(len-span,span,.22,base+pitch+1.24,.08,metal)
   ledge(len-5,.72,-2,base+pitch,1.2,2.18*pitch,trim)
   ledge(len-span,span,-.2,H-3.2,1.31,.32,trim)
   for(let i=0;i<7;i++)ledge(len-span+i*span/7,.16,.04,H-3,.85,2.3,trim)
   panel(len-span,span,1.12,H-2.1,.09,metal)
  }else panel(0,len,0,bottom,H-bottom,edgeColor)
  panel(0,len,.025,bottom,base+.54-bottom,0x8b8981)
  ledge(-.04,len+.08,-.1,H-.29,.5,.33,trim)
  if(len<1.4)return
  const run=len-span,small=k==='shed',res=k==='housing'||k==='dorm',cafe=k==='canteen'||k==='garden'
  const wide=['union','business','bank','canteen','shop','report'].includes(k)
  const count=Math.max(1,Math.floor(run/bay+.28)),step=run/count
  const wing=run>W*.85&&run>13
  if(run>8&&!interior)for(const u of [0,run-.52])panel(u,.52,.04,base,H-base-.3,accent)
  for(let floor=0;floor<levels;floor++){
   const floorBase=base+floor*pitch
   if(!small&&(floor||wide))ledge(0,run,0,floorBase+.14,cafe?.43:.23,cafe?.36:.16,cafe?accent:trim)
   for(let i=0;i<count;i++){
    const x=(i+.5)*step
    if(!floor&&entry&&i===Math.floor(count/2)){
     const w=Math.min(step*.83,3.55),l=Math.min(3.4,pitch*.76)
     panel(x-w/2,w,.06,base-.35,l+.35,0x244453)
     for(const u of [-w*.5,0,w*.5])panel(x+u-.055,.11,.15,base,l,trim)
     ledge(x-w*.72,w*1.44,-.02,base+l,1.46,.24,accent)
     if(block[1]&&r.frontVector){
      const len=Math.min(run*.93,Math.max(w*1.44,Math.min(11,block[1].length*1.28)))
      const mid=Math.min(run-len/2,Math.max(len/2,x))
      ledge(mid-len/2,len,.08,base+l+.15,.32,.91,accent)
      r.sign={point:pt(mid,.43,base+l+.6),width:len}
     }
     for(const u of [-.52,.52])ledge(x+w*u-.12,.24,1.03,base-.35,.24,l+.35,trim)
     doors++;continue
    }
    if(k==='hall'&&!floor&&!main&&i%3!==0)continue
    if(small&&len<4.2)continue
    const w=Math.min(step*(wide?.86:res?.56:.66),wide?4.2:2.64)
    const u=x-w/2,t=floorBase+(small?1.48:wide?.69:.92),l=Math.min(pitch-(t-floorBase)-.54,small?.89:wide?3.25:2.06)
    panel(u-.1,w+.2,.041,t-.12,l+.24,frame)
    panel(u,w,.072,t,l,(i+floor+id)%5?glass:0x658698)
    panel(x-.04,.08,.094,t,l,trim)
    if(!small)panel(u,w,.098,t+l*.72,.068,trim)
    windows++
    if(res&&wing&&floor>0&&i%3===1&&!interior){
     ledge(u-.24,w+.48,0,floorBase+.17,1.03,.17,trim)
     panel(u-.24,w+.48,1.03,floorBase+.34,.64,accent)
     panel(u-.24,w+.48,1.04,floorBase+1.17,.065,metal)
     for(const pos of [u-.23,x,u+w+.19])panel(pos,.05,1.035,floorBase+.95,.25,metal)
     balconies++
    }else if(!small&&wing){
     face(trim,pt(u-.15,0,t-.11),pt(u+w+.15,0,t-.11),pt(u+w+.15,.36,t-.08),pt(u-.15,.36,t-.08))
     panel(u-.15,w+.3,.36,t-.16,.085,trim)
    }
   }
  }
  if(wing&&!interior){
   const fin=k==='business'||k==='engineering'||k==='lab'
   if(fin)for(let i=0;i<count;i+=k==='business'?1:3)ledge(i*step,.27,0,base+.48,.39,H-base-.82,k==='engineering'?accent:trim)
   if(k==='union')for(let i=1;i<=3;i++){
    ledge(1,run-2,0,base+i*pitch-.07,.79,.31,trim)
    if(main&&i>=2)ledge(1,run-2,.22,base+i*pitch+.21,.58,.55,trim)
   }
   if(k==='hall')for(let i=0;i<count;i++)ledge(i*step,.48,0,base,.6,H-base,trim)
   if(k==='garden')panel(0,run,.12,H-1.16,.94,accent)
   if(k==='clinic'&&main){
    const a=run*.26
    panel(a-.31,.62,.29,H-3.22,2.4,0xb4332b);panel(a-1.2,2.4,.31,H-2.33,.62,0xb4332b)
   }
  }
 }
 for(let i=0;i<outer.length;i++)wallRun(ring[i],ring[i+1],i,sign)
 for(const hole of holes)for(let j=0;j<hole.length;j++)wallRun(hole[j],hole[(j+1)%hole.length],-1,-1,true)
 // Distinct rooftop silhouettes read from the satellite views.
 if(index===4){
  oval(326,-138,21,5.15,H,.55,0x35667a)
  oval(326,-138,22,5.5,H+.54,.65,trim,.69)
  oval(326,-138,5.1,3.4,H+.57,.16,0x334a52)
  for(let x of [317,335])box(x,-138,.63,8,H+.54,.64,trim)
  box(339,-159,13,30,H,.28,0xd7dad5);oval(339,-158,2.9,5,H+.27,.16,0x789392)
 }else if(index===48){
  for(const [x,y,w,d,l] of [[46,282,15,29,2],[88,280,13,31,3],[48,300,13,8,1],[82,302,8,9,1.5]]){
   box(x,y,w,d,H,l,0xc0c9cb)
   for(let j=0;j<w;j+=1.75)box(x-w/2+j,y,.1,d,H+l,.09,metal)
  }
 }else if(index===60){
  box(568,-302,14,12,H,2.7,0xaba295)
  box(551,-292,17,23,H,.85,0xada699)
  for(let n=0;n<6;n++)box(544+n*2.7,-292,.14,23,H+.85,.16,metal)
  for(let n=0;n<4;n++)box(551,-302+n*6.3,17,.14,H+.85,.16,metal)
  box(574,-314,18,1.8,H,1.54,accent)
  for(let i=-3;i<=3;i++)box(568+i*1.8,-302,.16,11,H+2.71,.15,trim)
  for(let i=0;i<5;i++){
   const e= edge(ring[i],ring[i+1],sign)
   for(const t of [base+pitch,H-.65]){
    e.ledge(-.22,e.len+.44,.35,t,.88,.32,accent)
    e.ledge(-.25,e.len+.5,.35,t+.32,.93,.17,trim)
   }
   for(let j=0;j<e.len;j+=1.45)e.panel(j,.07,1.12,base+pitch+.45,.82,metal)
   e.panel(0,e.len,1.12,base+pitch+1.26,.07,trim)
  }
  // A continuous projecting fascia over the south dining bays.
  const arc=t=>[560+23*Math.cos(t),-311+27*Math.sin(t)]
  for(let j=0;j<32;j++){
   const t=Math.PI*(1.04+j*.64/32),e=edge(arc(t),arc(t+Math.PI*.64/32))
   e.ledge(-.04,e.len+.08,-3.6,H-.11,4.42,.32,trim)
   e.panel(0,e.len,.82,H-.78,.67,0x924032)
   if(j%5===0)e.ledge(0,.24,-.07,base-.46,.37,H-base+.35,trim)
  }
 }else if(index===1){
  box(163,-469,35,10,H,2.5,0x848987);box(163,-488,32,9,H,.64,trim)
 }else if(index===76){
  for(let i=2;i<outer.length-1;i++){
   const [x,y]=outer[i]
   const e=edge([81,7],[x,y]);e.ledge(0,e.len,0,H+.015,.18,.17,0x96b5c2)
  }
 }else if(roof==='red'){
  const center=new T.Vector2(...r.center)
  for(let i=0;i<outer.length;i++){
   const ridge=j=>[...new T.Vector2(...ring[j]).lerp(center,.55).toArray(),H+Math.min(1.55,W*.14)]
   face(i%2?cap:0xa05239,[...ring[i],H+.05],[...ring[i+1],H+.05],ridge(i+1),ridge(i))
   face(cap,ridge(i),ridge(i+1),[...r.center,H+Math.min(1.55,W*.14)])
  }
 }else if(type!=='roof'&&W>10&&L>20){
  const [x,y]=r.service
  const d=Math.min(5.4,r.clearance*1.2)
  if(d>=2){
   box(x,y,d,d*.8,H,2.15,wall)
   box(x,y,d+.33,d*.8+.33,H+2.15,.22,trim)
   for(let j=0;j<5;j++)box(x,y-d*.4-.04,d*.64,.13,H+.52+j*.21,.09,metal)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('color',new T.Uint8BufferAttribute(colors,4,true))
 g.setIndex(indexList);g.computeVertexNormals();g.computeBoundingBox()
 if(!Number.isFinite(g.boundingBox.max.y)||!g.index.count)throw Error('Invalid detail '+id)
 Object.assign(r,{finish,windows,doors,balconies,base:+base.toFixed(2),height:+(g.boundingBox.max.y-base).toFixed(2),triangles:indexList.length/3})
 return g
}
