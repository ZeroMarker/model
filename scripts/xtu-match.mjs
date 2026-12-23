import * as T from 'three'

// Coordinates are relative to the existing entrance frames, Y up, south +Z.
// Outer edge of the southeast wing. Keep the glazed lobby and entry path clear.
function arc(x){
 const u=(x-8)/28
 return 8+17*Math.sqrt(Math.max(0,1-(1-u)**2))
}
export function updateWalk(grid){
 const cells=new Uint8Array(grid.w*grid.h)
 let n=0
 for(const run of grid.runs){cells.fill(run&3,n,n+(run>>2));n+=run>>2}
 if(n!==cells.length)throw Error('walk grid')
 for(let x=7;x<=37;x++)for(let z=7;z<=arc(Math.min(36,x+1))+1;z++)
   cells[(840-117+z)*grid.w+512+51+x]=0
 grid.runs=[]
 for(let i=0,j;i<n;i=j){
   j=i+1
   while(j<n&&cells[j]===cells[i])j++
   grid.runs.push((j-i)*4+cells[i])
 }
}
export function landmarks({features,detail,box,colored,add}){
 const ivory=0xf7f5e8,stone=0xbfb7a2,bronze=0x554e46,glass=0x547480
 const notes={}
 for(const [key,note] of Object.entries({
  gate:'校方广场照片 · 白色折梁、深色脊缝与中轴草坪。校名为代排，铜像为示意。',
  lib:'校方图书馆照片与卫星影像 · 通高门廊、玻璃桥、屋顶双塔和前庭绿岛。',
  teach1:'校方一教照片与卫星影像 · 暖色窗间墙、连续挑檐、外机及林间步道。',
  office:'校方办公楼照片与卫星影像 · 高低翼楼、玻璃连接厅及弧形南翼。弧度为估算。'
 })){
  const id=features.findIndex(f=>f.id===key),f=features[id]
  const bucket=detail[f.zone],start=bucket.length
  const matrix=new T.Matrix4().makeRotationY(key==='gate'?Math.atan(.05):0)
  matrix.setPosition(f.x,f.base||0,f.z)
  function put(g,source){
    g.userData.source=source
    add(bucket,g.applyMatrix4(matrix),id)
  }
  function b(x,y,z,w,h,d,c,angle=0,source='瓷砖',roll=0){
    put(box(0,0,0,w,h,d,c).rotateZ(roll).rotateY(angle).translate(x,y,z),source)
  }
  function round(x,y,z,w,h,d,c,disc=false){
    const g=disc?new T.CylinderGeometry(1,1,1,56):new T.SphereGeometry(1,9,6)
    put(colored(g.scale(w,h,d).translate(x,y,z),new T.Color(c)),'冬青')
  }
  if(key==='gate'){
    for(const x of [-10.65,0,10.65])for(const s of [-1,1]){
      for(const t of [-1,1]){
        // Reveal on the inside edge follows the taper and the roof pitch.
        b(x+s*3.042,8.48,t*1.126,.105,14.66,.046,stone,0,'金属',s*.0537)
        b(x+s*1.34,16.475,t*1.126,2.76,.097,.048,stone,0,'金属',-s*.437)
        b(x+s*.085,17.48,t*1.13,.078,1.01,.035,bronze,0,'金属')
        for(let i=1;i<12;i++){
          const u=i/12
          b(x+s*(4-1.02*u),1.09+15.04*u,t*1.127,1.21-.36*u,.024,.02,0xcdc8bc)
        }
      }
      b(x+s*4,1.48,0,1.51,.135,2.44,stone)
    }
    for(const s of [-1,1]){
      for(let i=0;i<35;i++){
        const z=18.7+i*1.17
        round(s*11.78,.64,z,.42,.29,.67,i%3?0x406925:0x638331)
        if(i%2===0)round(s*11.78,.91,z,.33,.14,.37,0xb03531)
      }
      for(let i=0;i<14;i++)round(s*(.45+i*.84),.75,16.54,.48,.24,.42,i%2?0xd83925:0x9a2925)
    }
  }
  if(key==='lib'){
    for(const s of [-1,1]){
      for(const u of [5,7]){
        b(s*u,12,12.17,.57,14.5,.11,0xd9c9b5)
        for(const y of [4.97,19.14])b(s*u,y,11.65,1.13,.58,1.44,ivory)
      }
      for(let i=0;i<5;i++){
        const x=s*(10.28+i*4.36)
        for(let j=0;j<7;j++){
          const y=1.46+j*3.9
          for(const t of [-1,1])b(x+t*.79,y+1.19,11.25,.073,2.39,.16,ivory)
          b(x,y+2.48,11.34,3.54,.14,.74,ivory)
        }
        for(let l=0;l<4;l++)b(s*(4.15+i*.92),30+l*.22,5.05,.77,.12,.16,bronze)
      }
      for(let i=0;i<=7;i++)b(s*5.84,5.33-i*.642,13.32+1.5*i,.09,1.18,.09,bronze)
      put(box(0,0,0,.13,.13,11.58,bronze).rotateX(.407).translate(s*5.84,3.66,18.57),'金属')
    }
    for(let i=-7;i<=7;i++)b(i,26.4,10.97,.13,3.28,.19,ivory)
    b(0,26.4,10.76,14.8,3.27,.19,glass,0,'玻璃')
    for(let j=0;j<4;j++)b(0,20.65+j*.9,13.15,14.95,.085,.15,ivory)
    for(const [r,y,c] of [[6.2,.09,stone],[5.82,.15,0x47752a]])round(0,y,40,r,.18,r,c,true)
    for(let j=0;j<48;j++){
      const a=j*Math.PI/24
      round(5.5*Math.sin(a),.26,40+5.5*Math.cos(a),.43,.21,.43,j%3?0x678934:0x95a340)
    }
  }
  if(key==='teach1'){
    for(let j=-8;j<=8;j++){
      const x=j*78.8/17
      for(let k=1;k<=4;k++){
        const y=.72+k*3.66
        b(x,y+.29,6.61,4.24,.57,.2,0xcaaa84)
        b(x,y+3.32,6.86,4.34,.17,.88,0xe5d4b7)
        for(const s of [-1,1])b(x+.82*s,y+1.81,6.78,.086,2.23,.13,bronze,0,'金属')
        if(j%2)for(let i=0;i<5;i++)b(j*4.64,k*3.66+1.56+i*.095,7.36,.73,.034,.07,ivory)
      }
    }
    for(let i=-8.5;i<=8.5;i++)b(i*78.8/17,11.38,6.94,.23,15.05,.65,0xe8dbbf)
    b(0,19.37,7.05,81,.43,2.07,0xf5e7cc)
    b(0,19.08,7.74,80,.11,.42,bronze)
    for(const s of [-1,1]){
      b(s*5.75,.14,18,1.94,.18,20,0xba755b)
      for(let i=0;i<16;i++)round(s*7.2,.45,10+i*1.1,.62,.48,.73,i%3?0x4f752e:0x749337)
    }
  }
  if(key==='office'){
    for(let i=0;i<=10;i++)b(-4+i*1.15,7.96,9.68,.073,8.24,.17,0xb6c6bc,0,'金属')
    for(const y of [5.1,9.1,12.53])b(1.75,y,9.72,11.98,.13,.28,ivory)
    for(let k=0;k<7;k++)b(-19,3.73+k*3.61,8.46,30,.14,.97,0xdedcd2)
    // Faceted horizontal ribbons follow the concave outline seen from above.
    for(let i=0;i<16;i++){
      const a=i*Math.PI/32,t=a+Math.PI/32
      const x=36-28*Math.cos(a),X=36-28*Math.cos(t)
      const z=arc(x),Z=arc(X),yaw=-Math.atan2(Z-z,X-x),w=Math.hypot(X-x,Z-z)
      const cx=(x+X)/2,cz=(z+Z)/2
      b(cx,6.19,(8+cz)/2,X-x+.015,12.38,cz-7.97,0xd1d0c6)
      function fascia(y,h,d,c,offset,source){
        b(cx+offset*Math.sin(yaw),y,cz+offset*Math.cos(yaw),w+.13,h,d,c,yaw,source)
      }
      fascia(6.2,12.4,2.1,0xe2ddd0,0)
      for(let k=0;k<3;k++){
        fascia(2.21+k*4,2.23,.12,glass,1.09,'玻璃')
        fascia(3.7+k*4,.17,.59,ivory,1.23)
        b(x+1.19*Math.sin(yaw),2.21+k*4,z+1.19*Math.cos(yaw),.19,2.47,.33,ivory,yaw)
      }
      fascia(12.44,.48,3.31,ivory,.16)
    }
    b(36.04,6.23,16.28,.34,12.46,18.4,0xdedace)
  }
  notes[key]={note,parts:bucket.length-start}
 }
 return notes
}
