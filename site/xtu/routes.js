// Clockwise central loop in viewer X/Z, derived from Road00, Road01 and Road02.
const ring=[[-74,-237],[89,-240],[95,-203],[101,-20],[-67,-11]]
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
function offset(a,b,d){
 const l=length(a,b)
 const shift=([x,z])=>[x-(b[1]-a[1])*d/l,z+(b[0]-a[0])*d/l]
 return [shift(a),shift(b)]
}
function loop(d){
 const pts=[]
 for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%5],c=ring[(i+2)%5]
   const [p,q]=offset(a,b,d),[r,s]=offset(b,c,d)
   const start=lerp(q,p,5/length(p,q)),end=lerp(r,s,5/length(r,s))
   const mid=[q[0]+r[0]-b[0],q[1]+r[1]-b[1]]
   if(i===0)pts.push(lerp(p,q,5/length(p,q)))
   for(let j=0;j<=12;j++){
     const t=j/12
     pts.push(lerp(lerp(start,mid,t),lerp(mid,end,t),t))
   }
 }
 pts.pop()
 pts.push(pts[0])
 const dist=[0]
 for(let i=1;i<pts.length;i++)dist.push(dist[i-1]+length(pts[i-1],pts[i]))
 const total=dist.at(-1)
 function at(t){
   t=(t%total+total)%total
   let i=1
   while(dist[i]<t)i++
   return lerp(pts[i-1],pts[i],(t-dist[i-1])/(dist[i]-dist[i-1]))
 }
 return {at,total}
}
export function routes(net){
 const paths=[]
 function split(a,b,min=13){
   const len=length(a,b),steps=Math.ceil(len*12)
   const [left]=offset(a,b,.19),[right]=offset(a,b,-.19)
   let start=-1
   for(let i=0;i<=steps+1;i++){
     const p=lerp(a,b,i/steps),v=net.cells[net.id(...p)]
     if(i<=steps&&v===3&&[left,right].every(q=>net.open(p[0]+q[0]-a[0],p[1]+q[1]-a[1]))){
       if(start<0)start=i
     }else if(start>=0){
       if((i-start)*len/steps>min){
         const x=lerp(a,b,(start+6)/steps),y=lerp(a,b,(i-7)/steps)
         paths.push({a:x,b:y,len:length(x,y)})
       }
       start=-1
     }
   }
 }
 for(const [a,b] of [...ring.map((p,i)=>[p,ring[(i+1)%5]]),[[-302,-231],ring[0]],[ring[0],[-83,-438]],[[-302,-231],[-296,-426]],[[-296,-426],[-83,-438]]]){
   for(const sign of [-1,1])split(...offset(a,b,sign*4.64))
 }
 split([236,-210.3],[317,-312.5],8)
 return {bus:loop(1.32),bike:loop(2.49),paths}
}
