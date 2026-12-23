import * as T from 'three'

// Depth runs north from the inner face of each entrance. Measurements in campus units.
export function floorPlan(f){
 const lib=f.id==='lib',office=f.id==='office'
 const x=f.x+(office?1.75:0),z=f.z+(lib?6.75:office?7.5:6.25)
 const base=f.base+(lib?4.64:.56),rise=lib?3.5:office?3.4:3.15
 const entry=lib?25.25:office?22.5:10.75
 const rooms=lib?['开放阅览室','人文书库','研修室','数字阅览室']:
   office?['综合服务厅','会议室','行政办公室','洽谈室']:['普通教室','多媒体教室','研讨室','自习教室']
 const accent=lib?0x17695e:office?0x2c5375:0x9e492c
 const blocks=[],signs=[],solid=[[],[]]
 const stone=0xe5dfd2,white=0xfff9ed,wood=0xb47948,oak=0xd9ac76,ink=0x263942,steel=0x60787a
 let level=0
 function box(x,d,y,w,l,h,c,obstacle=false,tilt=0){
   blocks.push([x,y+level*rise,-d,w,h,l,c,tilt,level])
   if(obstacle)solid[level].push([x-w/2-.16,x+w/2+.16,d-l/2-.16,d+l/2+.16])
 }
 function label(text,x,d,y,w,h,reverse=false){
   signs.push([text,x,y+level*rise,-d,w,h,reverse])
 }
 function desk(x,d,w=1.4){
   box(x,d,.456,w,.51,.061,oak,true)
   for(const s of [-1,1])box(x+s*(w/2-.085),d,.22,.052,.38,.44,steel)
 }
 function chair(x,d,c=accent){
   box(x,d,.254,.32,.33,.05,c,true)
   box(x,d-.154,.408,.32,.043,.29,c)
   for(const s of [-1,1])box(x+s*.12,d,.123,.034,.244,.24,steel)
 }
 function screen(x,d){
   box(x,d,.555,.052,.051,.176,steel)
   box(x,d,.71,.48,.065,.303,ink)
   box(x,d-.035,.71,.432,.01,.255,0x72b8bf)
   box(x,d-.147,.499,.32,.105,.019,ink)
 }
 function shelf(x,d){
   box(x,d,.99,1.72,.334,1.98,wood,true)
   for(let j=0;j<6;j++){
     box(x,d-.17,.06+j*.32,1.76,.11,.04,oak)
     for(let k=0;k<12;k++){
       const h=.175+.062*Math.sin(k*5+j)**2
       box(x-.753+k*.137,d-.174,.085+j*.32+h/2,.126,.069,h,[accent,ink,0x913f2d,0xc89341,0x738b87][(k*7+j)%5])
     }
   }
 }
 function plant(x,d){
   box(x,d,.204,.43,.43,.408,0xdac6ac,true)
   for(let i=-2;i<=2;i++)box(x+i*.085,d+i*.041,.637,.103,.12,.64-.09*Math.abs(i),i%2?0x478157:0x26624f)
 }
 for(level=0;level<2;level++){
   // Side wings and the two landings leave an open stairwell.
   for(const s of [-1,1])box(s*7.6,5.77,-.068,12.8,11.54,.136,stone)
   box(0,1.875,-.068,2.4,3.75,.136,stone)
   box(0,10.52,-.068,2.4,2.04,.136,stone)
   if(!level)box(0,6.625,-.068,2.4,5.75,.136,stone)
   box(0,11.55,rise/2,28,.19,rise,white)
   if(level){
     box(0,3.655,.393,2.7,.089,.786,wood,true)
     box(0,3.65,.809,2.81,.125,.06,oak)
   }
   for(const s of [-1,1]){
     // Framed daylight panels, skirting, and corridor wayfinding.
     box(s*8.88,11.412,.102,9.93,.083,.154,wood)
     box(s*13.87,7.5,.109,.093,7.49,.157,wood)
     for(let j=0;j<3;j++){
       const d=5.37+j*2.34
       box(s*13.87,d,1.54,.1,1.89,1.85,accent)
       box(s*13.8,d,1.54,.053,1.79,1.73,0xc4dfe6)
       box(s*13.733,d,.613,.32,2.02,.082,oak)
       for(let k=0;k<5;k++)box(s*13.75,d,2.01+k*.09,.048,1.81,.031,white)
       box(s*13.748,d,1.54,.052,.036,1.72,white)
     }
     for(let j=0;j<3;j++){
       box(s*(3.9+j*3.65),.105,1.55,2.73,.076,1.49,wood)
       box(s*(3.9+j*3.65),.158,1.55,2.54,.047,1.34,j%2?0xb6ccc7:0xcdba98)
       for(let k=0;k<5;k++)box(s*(3.9+j*3.65)-.86+k*.43,.192,1.39,.34,.033,.26+.12*((k+j)%4),accent)
     }
   }
   if(level)box(0,0,rise/2,28,.14,rise,stone)
   else{
     box(0,0,(rise+2.24)/2,28,.18,rise-2.24,white)
     for(const s of [-1,1]){
       box(s*7.62,0,1.12,12.76,.16,2.24,stone)
       box(s*1.24,-.77,1.12,.095,1.75,2.24,ink)
     }
     box(0,-.77,2.25,2.57,1.75,.096,ink)
     label(f.name+'   ·   入口',0,-1.675,2.25,2.8,.38)
     label('出口    EXIT',0,.105,2.49,2,.38,true)
   }
   for(let k=-13;k<=13;k++)if(Math.abs(k)>1)box(k,5.7,.003,.012,11.3,.006,0xbcb7a9)
   for(let k=1;k<=11;k++)for(const s of [-1,1])box(7.6*s,k,.003,12.8,.013,.006,0xbcb7a9)
   for(const s of [-1,1]){
     box(s*14,5.75,rise/2,.17,11.5,rise,white)
     box(s*13.89,1.91,1.32,.06,3.36,2.5,accent)
     box(s*3.75,7.54,rise/2,.145,7.62,rise,stone)
     box(s*3.65,7.54,1.23,.061,7.62,2.46,wood)
     for(let j=0;j<15;j++)box(s*3.595,4.1+j*.485,1.23,.053,.066,2.46,oak)
     box(s*5.45,3.75,rise/2,3.4,.16,rise,white)
     box(s*11.45,3.75,rise/2,5.1,.16,rise,white)
     box(s*8,3.75,(rise+2.05)/2,2,.16,rise-2.05,accent)
     for(const dx of [-.89,.89])box(s*8+dx,3.75,1.045,.085,.28,2.09,wood)
     label(rooms[level*2+(s>0?1:0)],s*8,3.654,2.38,2.58,.48)
     label((level+1)+'F  ·  '+f.name,s*5.4,3.65,1.54,2.3,.49)
     box(s*8,3.865,2.39,1.46,.07,.39,accent)
     label('走廊   EXIT',s*8,3.912,2.39,1.4,.33,true)
     for(const k of [-1,1])box(s*8+k*.88,3.76,1.056,.038,.334,2.11,ink)
     box(s*8.82,7.65,.012,9.74,7.23,.018,lib?0xc3ccbd:office?0xb1c1cb:0xd9c7a8)
     const cx=s*8.8
     box(cx,11.41,1.47,5.65,.108,1.6,wood)
     box(cx,11.332,1.47,5.48,.056,1.48,lib?accent:office?0x345773:0x214940)
     const room=rooms[level*2+(s>0?1:0)]
     label(room,cx,11.29,1.64,2.7,.49)
     if(room==='人文书库'){
       for(const offset of [-3.6,-1.7,2.6])for(const d of [5.5,7.6,9.7])shelf(cx+offset,d)
     }else if(room==='会议室'||room==='研讨室'||room==='洽谈室'){
       desk(cx,7.61,5)
       box(cx,7.61,.46,5,1.36,.079,wood,true)
       for(let i=-2;i<=2;i++)for(const t of [-1,1])chair(cx+i*.96,7.61+t*.96)
       for(const t of [-1,1])plant(cx+t*3.63,10.4)
     }else if(room==='综合服务厅'){
       for(let i=-1;i<=1;i++){
         box(cx+i*2.26,8.5,.33,2.2,.72,.66,wood,true)
         box(cx+i*2.26,8.5,.69,2.24,.76,.075,stone)
         label('服务  0'+(i+2),cx+i*2.26,8.11,.39,1.3,.29)
         chair(cx+i*2.26,9.29)
         box(cx+i*2.26,8.52,.815,.085,.12,.21,steel)
         box(cx+i*2.26,8.52,1.015,.62,.091,.39,ink)
         box(cx+i*2.26,8.455,1.015,.54,.019,.322,0x679caa)
         for(const side of [-1,1])box(cx+i*2.26+side*1.07,8.49,.979,.029,.599,.536,0x9eb7bb)
       }
     }else{
       const teaching=!lib&&!office
       for(let j=0;j<(teaching?4:3);j++)for(const i of [-3,-1,1,3]){
         const u=s*8+i*1.18,d=5.58+j*(teaching?1.23:1.65)
         desk(u,d,1.67);chair(u,d-.47)
         if(office||room==='数字阅览室')screen(u,d)
       }
       if(teaching){
         box(cx,10.33,.372,1.44,.57,.744,wood,true)
         if(s>0){box(cx,11.22,1.56,3.58,.043,1.79,white);label('湘潭大学  ·  课程演示',cx,11.18,1.7,2.88,.46)}
       }
       if(lib)for(const t of [-1,1])shelf(cx+t*3.43,10.43)
       if(teaching){
         box(cx,11.21,.7,5.58,.179,.059,oak)
         for(const t of [-1,1]){
           box(cx+t*3.69,11.23,2.16,.49,.32,.67,ink)
           box(cx+t*3.69,11.054,2.16,.341,.039,.475,steel)
         }
       }
     }
     for(const d of [5.4,7.7,10])for(const i of [-2.6,0,2.6]){
       box(cx+i,d,rise-.199,1.69,.39,.069,0xe0dacd)
       box(cx+i,d,rise-.243,1.56,.337,.041,0xffffee)
     }
     for(let j=0;j<6;j++)box(s*(1.24+j*2.26),1.86,rise-.19,1.69,.155,.08,0xfffbe5)
     if(!level){
       box(s*2.52,4.75,.493,1.69,.79,.986,wood,true)
       box(s*2.52,4.75,1.02,1.77,.86,.069,stone)
       label(s<0?'咨询台':'服务台',s*2.52,4.34,.608,1.22,.34)
     }
     plant(s*12.75,2.83)
     plant(s*3.12,1.01)
     box(s*6.82,2.04,.014,12,.059,.007,accent)
   }
   box(0,11.398,1.49,6.82,.077,2.47,accent)
   label(f.name+'   /   '+(level+1)+'F',0,11.343,1.57,4.5,.65)
   for(const s of [-1,1])box(s*1.36,6.64,.41,.11,5.88,.82,wood,true)
 }
 level=0
 const n=28
 for(let j=0;j<n;j++){
   const h=rise*(j+1)/n,d=3.75+(j+.5)*5.75/n
   box(0,d,h/2,2.4,5.75/n,h,0xcdbca7)
   box(0,d-.064,h+.007,2.39,.043,.014,accent)
   if(j%3===0)for(const s of [-1,1])box(s*1.088,d,h+.32,.036,.036,.64,steel)
 }
 for(const s of [-1,1]){
   box(s*1.09,6.625,rise/2+.69,.063,Math.hypot(5.75,rise),.066,wood,Math.atan2(rise,5.75))
 }
 level=2
 box(0,5.75,-.072,28,11.5,.14,white)
 return {id:f.id,name:f.name,ground:f.base,x,z,base,entry,rise,accent,blocks,signs,solid,rooms}
}

// Subtract convex rectangular volumes from the original triangles without
// discarding the portions of a facade panel that extend past the door.
export function openShell(g,p){
 const {x,z,base:y,rise}=p
 const cuts=[
  [x-14.01,x+14.01,y+.002,y+2*rise-.1,z-11.51,z+.012],
  [x-1.24,x+1.24,y-.01,y+2.24,z-.15,z+3.1]
 ]
 const pos=g.attributes.position,norm=g.attributes.normal,idx=g.index.array
 const vv=[],nn=[],ii=[]
 function split(poly,k,v,sign){
   const inside=[],outside=[]
   let a=poly.at(-1)
   for(const b of poly){
     const da=(a[k]-v)*sign,db=(b[k]-v)*sign
     if((da>=0)!==(db>=0)){
       const mid=a.map((u,i)=>u+(b[i]-u)*da/(da-db))
       inside.push(mid);outside.push(mid)
     }
     ;(db>=0?inside:outside).push(b);a=b
   }
   return [inside,outside]
 }
 function cut(poly,box){
   const parts=[]
   for(let i=0;i<6&&poly.length;i++){
     const [rest,part]=split(poly,i>>1,box[i],i%2?-1:1)
     if(part.length>=3)parts.push(part)
     poly=rest
   }
   return parts
 }
 for(let i=0;i<idx.length;i+=3){
   let polys=[[0,1,2].map(k=>{
     const j=idx[i+k]
     return [pos.getX(j),pos.getY(j),pos.getZ(j),norm.getX(j),norm.getY(j),norm.getZ(j)]
   })]
   for(const box of cuts)polys=polys.flatMap(poly=>cut(poly,box))
   for(const poly of polys){
     const start=vv.length/3
     for(const v of poly){vv.push(...v.slice(0,3));nn.push(...v.slice(3))}
     for(let j=2;j<poly.length;j++)ii.push(start,start+j-1,start+j)
   }
 }
 if(!ii.length)return null
 const mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.Float32BufferAttribute(vv,3))
 mesh.setAttribute('normal',new T.Float32BufferAttribute(nn,3))
 mesh.setIndex(ii)
 return mesh
}
