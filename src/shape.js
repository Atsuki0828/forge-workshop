// Geometry behind direct manipulation: where the pointer touches a part,
// what a tool will remove, and which points are worth snapping to.
const KERF=1
function toBench(p,q){
 let s=strainScale(p),a=worldPoint(p,mul(q,s))
 a[1]+=3-stats(p).lo[1]*s
 if(p.broken)a[0]+=30
 return a
}
function fromBench(p,q){
 let s=strainScale(p),v=sub(q,p.pos)
 if(p.broken)v[0]-=30
 v=rot(v,-p.a);v[1]+=stats(p).lo[1]*s-3
 return mul(v,1/s)
}
const cellPlanes=new WeakMap()
function planesFor(c){
 let v=cellPlanes.get(c)
 if(!v){v={planes:planesOf(c),b:bounds([c])};cellPlanes.set(c,v)}
 return v
}
// Overlays ask the same questions every frame. Cells never change in place.
const answers=new WeakMap()
function memo(cells,key,fn){
 let m=answers.get(cells)
 if(!m||m.size>300)answers.set(cells,m=new Map())
 if(!m.has(key))m.set(key,fn())
 return m.get(key)
}
function solidAt(cells,q,tol=0){
 return cells.some(c=>{
  let {planes,b}=planesFor(c)
  return q.every((x,i)=>x>=b.lo[i]-tol&&x<=b.hi[i]+tol)&&planes.every(([n,h])=>dot(n,q)<=h+tol)
 })
}
// Stretches of the line q+t*axis that lie inside the part, merged and sorted.
function chords(cells,q,axis){return memo(cells,'c'+q+axis,()=>findChords(cells,q,axis))}
function findChords(cells,q,axis){
 let spans=[]
 for(let c of cells){
  let lo=-Infinity,hi=Infinity
  for(let [n,h] of planesFor(c).planes){
   let d=dot(n,axis),k=h-dot(n,q)
   if(abs(d)<1e-9){if(k<-1e-6){hi=-Infinity;break}}
   else if(d>0)hi=min(hi,k/d);else lo=max(lo,k/d)
   if(hi<lo)break
  }
  if(hi-lo>1e-6)spans.push([lo,hi])
 }
 spans.sort((a,b)=>a[0]-b[0])
 let out=[]
 for(let s of spans){
  let last=out.at(-1)
  if(last&&s[0]<=last[1]+1e-4)last[1]=max(last[1],s[1]);else out.push(s)
 }
 return out
}
// Outward normal of the visible face under q. Internal seams are skipped.
function faceNormal(p,q,view){
 let found=[]
 for(let c of p.cells){
  let {planes,b}=planesFor(c)
  if(!q.every((x,i)=>x>b.lo[i]-.3&&x<b.hi[i]+.3)||planes.some(([n,h])=>dot(n,q)>h+.3))continue
  for(let [n,h] of planes){
   let e=abs(dot(n,q)-h)
   if(e<.3&&dot(n,view)<-1e-3)found.push({n,e})
  }
 }
 found.sort((a,b)=>a.e-b.e)
 return found.find(f=>!solidAt(p.cells,add(q,mul(f.n,.6))))?.n||null
}
const isRound=op=>op===1||op===3||op===7,isLine=op=>op===0||op===2||op===4||op===5
// One description of the tool, shared by the operation, its preview and its handles.
function toolPose(p,op,o){
 let b=stats(p),n=rot(X,o.angle*rad),u=rot(Z,o.angle*rad),t=o.tilt*rad
 let base=[o.x,b.mid[1]+(op===8||op===3?0:o.rise),o.z]
 if(isLine(op)){
  let lean=op===0||op===4?t:0
  let normal=add(mul(n,cos(lean)),mul(Y,sin(lean))),up=sub(mul(Y,cos(lean)),mul(n,sin(lean)))
  let at=op===2||op===5?[o.x,b.mid[1],o.z]:base,top=chords(p.cells,[o.x,0,o.z],Y).at(-1)
  return {b,n,u,normal,up,at,h:dot(at,normal),P:abs(lean)>=PI/3?at:[o.x,top?top[1]:b.hi[1],o.z],flat:abs(lean)>=PI/3}
 }
 let side=isRound(op)&&abs(o.tilt)>=45,axis=isRound(op)?add(mul(Y,cos(t)),mul(n,sin(t))):Y,P
 if(side){
  base[1]=b.mid[1]+o.rise
  let list=chords(p.cells,base,axis),hit=list.find(s=>s[0]<=.5&&s[1]>=-.5)||list.at(-1)
  P=hit?add(base,mul(axis,hit[1])):base
 }else{
  let top=chords(p.cells,[o.x,0,o.z],Y).at(-1)
  P=[o.x,(top?top[1]:b.hi[1])+(op===3||op===8?o.rise:0),o.z]
 }
 return {b,n,u,axis,side,P}
}
// All single-part operations. Cutting makes a second part and lives in the game layer.
function operate(p,op,o){
 let m=materials[p.mat],s=toolPose(p,op,o),{b,n,P,axis}=s
 const hole=r=>(p.holes||=[]).push({q:P.map(v=>+v.toFixed(4)),r})
 switch(op){
  case 1:bore(p,P,o.r,axis);hole(o.r);break
  case 2:bend(p,n,s.h,o.deg);p.holes=[];break
  // The shank clears everything above the bottom of the pocket.
  case 3:bore(p,add(P,mul(axis,(1000-o.deep)/2)),o.r,axis,1000+o.deep);hole(o.r);break
  case 4:{
   let next=slice(p.cells,s.normal,s.h)
   if(next.length&&measure(next).V>=b.V-1e-6)throw Error('研削する面が材料に当たっていません')
   p.cells=next;break
  }
  case 5:forge(p,n,s.h,o.joule);p.holes=[];break
  case 6:{
   if(!m.mp||!p.liquid?.every(f=>f>=1))throw Error('全体を融点以上に加熱し、液相率を100%にしてください')
   p.cells=[box(o.len,b.V/(o.len*o.wide),o.wide)];p.T.fill(20);p.liquid.fill(0);p.pool=false;delete p.oxide2;p.holes=[];break
  }
  case 7:thread(p,P,o.r,o.step,axis);hole(o.r);break
  case 8:deposit(p,add(P,[0,o.deep/2,0]),o.angle*rad,o.len,o.wide,o.deep);break
 }
 if(!p.cells.length||stats(p).V<.01||p.cells.length>4500)throw Error('加工範囲を調整してください')
}
function rehearse(p,op,o){
 let q={...p,T:p.T.slice(),liquid:p.liquid?.slice(),hard:p.hard.slice(),history:[],holes:[]}
 operate(q,op,o)
 return q
}
function crossSection(cells,n,h){return memo(cells,'s'+n+h,()=>findSection(cells,n,h))}
function findSection(cells,n,h){
 let out=[]
 for(let c of cells){
  let ring=[]
  for(let f of c){
   let a=f.at(-1),u=dot(n,a)-h
   for(let b of f){
    let v=dot(n,b)-h
    if((u<0)!==(v<0)){let q=add(a,mul(sub(b,a),u/(u-v)));if(!ring.some(r=>norm(sub(r,q))<1e-6))ring.push(q)}
    a=b;u=v
   }
  }
  if(ring.length<3)continue
  let mid=mean(ring),e=unit(sub(ring[0],mid)),g=cross(n,e)
  const phase=p=>Math.atan2(dot(sub(p,mid),g),dot(sub(p,mid),e))
  out.push(ring.sort((a,b)=>phase(a)-phase(b)))
 }
 return out
}
function extent(cells,n){return memo(cells,'e'+n,()=>findExtent(cells,n))}
function findExtent(cells,n){
 let lo=Infinity,hi=-Infinity
 for(let c of cells)for(let f of c)for(let q of f){let v=dot(q,n);lo=min(lo,v);hi=max(hi,v)}
 return [lo,hi]
}
function features(p){
 let b=stats(p),out=[]
 for(let i of [-1,0,1])for(let j of [-1,0,1]){
  let x=b.mid[0]+i*b.size[0]/2,z=b.mid[2]+j*b.size[2]/2
  let top=chords(p.cells,[x-i*.01,0,z-j*.01],Y).at(-1)
  if(top||(!i&&!j))out.push({q:[x,top?top[1]:b.hi[1],z],name:i&&j?'角':i||j?'辺の中点':'中心'})
 }
 for(let {q} of p.holes||[])if(q.every((v,i)=>v>=b.lo[i]-.01&&v<=b.hi[i]+.01))out.push({q,name:'穴の中心'})
 return out
}
// Bench-plane bounds. Exact for right angles, conservative otherwise.
function footprint(p){
 let {lo,hi}=stats(p),pts=[[lo[0],lo[2]],[lo[0],hi[2]],[hi[0],lo[2]],[hi[0],hi[2]]].map(([x,z])=>worldPoint(p,[x,0,z]))
 return {lo:[0,1,2].map(i=>min(...pts.map(q=>q[i]))),hi:[0,1,2].map(i=>max(...pts.map(q=>q[i])))}
}
function freeSpot(w,sx,sz,gap=10){
 let others=w.parts.map(footprint),spots=[]
 for(let x=-360;x<=360;x+=30)for(let z=-225;z<=225;z+=15)spots.push([x,0,z])
 const away=q=>hypot(q[0],q[2]+165)
 spots.sort((a,b)=>away(a)-away(b))
 return spots.find(([x,,z])=>others.every(o=>x-sx/2>=o.hi[0]+gap||x+sx/2<=o.lo[0]-gap||z-sz/2>=o.hi[2]+gap||z+sz/2<=o.lo[2]-gap))||[0,0,-165]
}
// Pull a moving group onto the edges and centre lines of its neighbours.
function alignTo(w,ids,delta,tol){
 let lo=[Infinity,0,Infinity],hi=[-Infinity,0,-Infinity],lines=[]
 for(let i of ids){let f=footprint(w.parts[i]);for(let k of [0,2]){lo[k]=min(lo[k],f.lo[k]);hi[k]=max(hi[k],f.hi[k])}}
 lo=add(lo,delta);hi=add(hi,delta);delta=delta.slice()
 for(let k of [0,2]){
  let best=null,o=2-k
  for(let [i,p] of w.parts.entries())if(!ids.has(i)){
   let f=footprint(p)
   if(max(f.lo[o]-hi[o],lo[o]-f.hi[o])>80)continue
   for(let [a,b] of [[lo[k],f.hi[k]],[hi[k],f.lo[k]],[lo[k],f.lo[k]],[hi[k],f.hi[k]],[(lo[k]+hi[k])/2,(f.lo[k]+f.hi[k])/2]]){
    let d=b-a
    if(abs(d)<=tol&&(!best||abs(d)<abs(best.d)-1e-6))best={d,k,at:b,from:min(lo[o],f.lo[o])-20,to:max(hi[o],f.hi[o])+20}
   }
  }
  if(best){delta[k]+=best.d;lo[k]+=best.d;hi[k]+=best.d;lines.push(best)}
 }
 return {delta,lines}
}
// Offset that brings part i flush against part j, centring it when they do not face.
function flushOffset(w,i,j){
 let a=footprint(w.parts[i]),b=footprint(w.parts[j]),d=[0,0,0]
 const mid=(f,k)=>(f.lo[k]+f.hi[k])/2,gap=k=>max(b.lo[k]-a.hi[k],a.lo[k]-b.hi[k])
 let k=gap(0)>gap(2)?0:2,o=2-k
 d[k]=mid(a,k)<mid(b,k)?b.lo[k]-a.hi[k]:b.hi[k]-a.lo[k]
 if(gap(o)>-1)d[o]=mid(b,o)-mid(a,o)
 return d
}
// Per-pixel paint for the selected part. Index 0 leaves the material alone.
const markColors=[null,[255,70,48,.92],[255,150,60,.42],[60,214,196,.34],[255,64,44,.6],[255,214,80,.55]]
function toolMark(p,op,o,line){
 if(op===6)return null
 let s=toolPose(p,op,o),{n,P,axis,normal,h}=s
 if(op===0)return q=>{let d=dot(normal,q)-h;return abs(d)<max(KERF/2,line)?1:d>0?2:3}
 if(op===4)return q=>{let d=dot(normal,q)-h;return abs(d)<line?1:d>0?4:0}
 if(op===5)return q=>{let d=dot(n,q)-h;return abs(d)<line?1:d>0?2:0}
 if(op===2){let half=abs(o.deg*rad)*s.b.size[1]*1.5;return q=>{let d=dot(n,q)-h;return abs(d)<line?1:abs(d)<half?5:d>0?2:0}}
 if(op===8)return q=>{let v=rot(sub(q,P),-o.angle*rad);return q[1]>P[1]-1&&abs(v[0])<o.len/2&&abs(v[2])<o.wide/2?3:0}
 let r=op===7?o.r+o.step*.55:o.r
 return q=>{
  let v=sub(q,P),t=dot(v,axis)
  if(op===3&&t<-o.deep-.05)return 0
  let e=sqrt(max(0,dot(v,v)-t*t))-r
  return abs(e)<line?1:e<0?4:0
 }
}
