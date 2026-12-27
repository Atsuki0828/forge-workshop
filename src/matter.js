// Materials, solid pieces and the rules for cutting, joining and swinging. Metres, kilograms, seconds.
// A piece is one convex solid: {m:material, f:[{p:points,k:0 skin | 1 cut face}], w:wear, d:damage so far, r:1 if rooted}.
// A body is a set of pieces held together by links {a,b,p}; its local origin is the centre of mass.
const matterList=[
 // name, density, hardness, toughness J/m², brittle, skin layer+tint, inside layer+tint, burn, heat conduction
 {name:'木',rho:550,hard:.35,tough:4200,brittle:0,skin:[0,0xa98a72],core:[1,0xf0c890],burn:.8,heat:.1},
 {name:'石',rho:2500,hard:.75,tough:3000,brittle:.3,skin:[2,0xe9ecf0],core:[2,0xffffff],burn:0,heat:.3},
 {name:'赤鉄鉱',rho:4600,hard:.8,tough:4000,brittle:.22,skin:[3,0xffd0c0],core:[3,0xffe6dc],burn:0,heat:.45},
 {name:'黄鉄鉱',rho:4400,hard:.78,tough:3400,brittle:.28,skin:[4,0xf0dc8a],core:[4,0xfff2ac],burn:0,heat:.4},
 {name:'鉄',rho:7600,hard:.95,tough:16000,brittle:0,skin:[9,0xc9d2dc],core:[9,0xf2f6fa],burn:0,heat:.9},
 {name:'粘土',rho:1700,hard:.12,tough:500,brittle:0,skin:[5,0xe0b096],core:[5,0xf2c6ac],burn:0,heat:.2},
 {name:'珪砂岩',rho:1900,hard:.45,tough:1300,brittle:.15,skin:[6,0xf4e2bc],core:[1,0xfff4d8],burn:0,heat:.25},
 {name:'葉',rho:6,hard:.05,tough:2,brittle:0,skin:[7,0xffffff],core:[7,0xffffff],burn:1,heat:.05},
 {name:'火薬',rho:2100,hard:.5,tough:1500,brittle:.35,skin:[8,0xffffff],core:[8,0xffffff],burn:.9,heat:.2},
 {name:'枯れ草',rho:26,hard:.03,tough:20,brittle:0,skin:[14,0xffe0a0],core:[14,0xffe0a0],burn:1,heat:.15},
 {name:'レンガ',rho:1900,hard:.6,tough:2600,brittle:.1,skin:[10,0xcfaa9a],core:[5,0xff9a7a],burn:0,heat:.2},
 {name:'ガラス',rho:2400,hard:.7,tough:500,brittle:.4,skin:[15,0xbfeef0],core:[15,0xd8fbfb],burn:0,heat:.3},
 {name:'樹脂',rho:900,hard:.1,tough:200,brittle:.1,skin:[15,0xe8952a],core:[15,0xffb347],burn:.8,heat:.1},
 {name:'木の実',rho:700,hard:.1,tough:200,brittle:0,skin:[15,0xe0483c],core:[15,0xffe9b0],burn:0,heat:.4},
 {name:'青スライム',rho:120,hard:.04,tough:900,brittle:0,skin:[13,0x5aa8ff],core:[13,0x9accff],burn:0,heat:.4},
 {name:'赤スライム',rho:120,hard:.04,tough:900,brittle:0,skin:[13,0xff5a4a],core:[13,0xff9a8a],burn:0,heat:.4},
 {name:'緑スライム',rho:120,hard:.04,tough:900,brittle:0,skin:[13,0x5fd05a],core:[13,0xa0f090],burn:0,heat:.4},
 {name:'黄スライム',rho:120,hard:.04,tough:900,brittle:0,skin:[13,0xffd23c],core:[13,0xffe88a],burn:0,heat:.4},
 ...[['ベアリング',3200],['熱エンジン',1100],['モーター',1500],['バッテリー',1700],['太陽電池',700],['スイッチ',1200],['トランジスタ',1200],['ランプ',700],['操縦席',160],['ロケットエンジン',330],['浮遊核',420],['ビーム砲',900],['ロボット核',420]].map(([name,rho])=>({name,rho,hard:.8,tough:0,brittle:0,skin:[15,0xffffff],core:[15,0xffffff],burn:0,heat:.8,dev:true})),
 // Sealed game item. Append to preserve all existing save indices.
 {name:'混酸',rho:1200,hard:.04,tough:900,brittle:0,skin:[13,0xc8ff48],core:[13,0xfaff90],burn:0,heat:.4}
]
const HAY=9,BRICK=10,GLASS=11,RESIN=12,FRUIT=13,BLUE=14,RED=15,GREEN=16,YELLOW=17,BEARING=18,ENGINE=19,MOTOR=20,BATTERY=21,SOLAR=22,SWITCH=23,GATE=24,LAMP=25,SEAT=26,ROCKET=27,CORE=28,GUN=29,ROBOT=30,ACID=31
const isSlime=m=>m>=BLUE&&m<=YELLOW,isDev=m=>!!matterList[m].dev,hasHinge=m=>m===BEARING||m===ENGINE||m===MOTOR,conducts=m=>m===4||isDev(m)
const slimeAlive=q=>isSlime(q.m)&&q.mass>8
const ignition={0:300,7:230,8:250,9:180,12:260}
const LEAF=7,MIN_CUT=.03,LIFT=100

const qId=[0,0,0,1]
const qMul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]
const qInv=q=>[-q[0],-q[1],-q[2],q[3]]
const qAxis=(n,a)=>{let s=sin(a/2);return [n[0]*s,n[1]*s,n[2]*s,cos(a/2)]}
const qRot=(q,v)=>{let u=[q[0],q[1],q[2]],t=mul(cross(u,v),2);return add(add(v,mul(t,q[3])),cross(u,t))}
const qNorm=q=>{let k=1/hypot(q[0],q[1],q[2],q[3]);return q.map(x=>x*k)}
// Rotation whose columns are the orthonormal vectors x,y,z.
function qBasis(x,y,z){
 let t=x[0]+y[1]+z[2],q
 if(t>0){let s=sqrt(t+1)*2;q=[(y[2]-z[1])/s,(z[0]-x[2])/s,(x[1]-y[0])/s,s/4]}
 else if(x[0]>y[1]&&x[0]>z[2]){let s=sqrt(1+x[0]-y[1]-z[2])*2;q=[s/4,(y[0]+x[1])/s,(z[0]+x[2])/s,(y[2]-z[1])/s]}
 else if(y[1]>z[2]){let s=sqrt(1+y[1]-x[0]-z[2])*2;q=[(y[0]+x[1])/s,s/4,(z[1]+y[2])/s,(z[0]-x[2])/s]}
 else{let s=sqrt(1+z[2]-x[0]-y[1])*2;q=[(z[0]+x[2])/s,(z[1]+y[2])/s,s/4,(x[1]-y[0])/s]}
 return qNorm(q)
}
const perp=n=>unit(cross(n,abs(n[1])<.8?Y:X))

// ---- shapes
const faces=(cell,k=0)=>cell.map(p=>({p,k}))
// Like half() in core.js, but remembers which faces are fresh cuts. Keeps dot(x,n) <= h.
function carve(f,n,h,kind=1){
 let out=[],ring=[],pos=false,neg=false
 for(let {p,k} of f){
  let keep=[],a=p[p.length-1],u=dot(n,a)-h
  for(let b of p){
   let v=dot(n,b)-h
   if(v>1e-7)pos=true
   if(v<-1e-7)neg=true
   if((u<-1e-7&&v>1e-7)||(v<-1e-7&&u>1e-7)){let q=add(a,mul(sub(b,a),u/(u-v)));keep.push(q);ring.push(q)}
   if(abs(v)<=1e-7)ring.push(b)
   if(v<=1e-7)keep.push(b)
   a=b;u=v
  }
  keep=keep.filter((q,i)=>norm(sub(q,keep[(i+1)%keep.length]))>1e-5)
  if(keep.length>=3)out.push({p:keep,k})
 }
 if(!neg)return null
 if(!pos)return f
 ring=ring.filter((p,i)=>ring.findIndex(q=>norm(sub(p,q))<1e-5)===i)
 if(ring.length>=3){
  let mid=mean(ring),u=unit(sub(ring[0],mid)),v=cross(n,u)
  const phase=p=>Math.atan2(dot(sub(p,mid),v),dot(sub(p,mid),u))
  out.push({p:ring.sort((a,b)=>phase(a)-phase(b)),k:kind})
 }
 return out
}
const polyArea=p=>{let s=O;for(let i=2;i<p.length;i++)s=add(s,cross(sub(p[i-1],p[0]),sub(p[i],p[0])));return norm(s)/2}
const faceOut=p=>{let s=O;for(let i=2;i<p.length;i++)s=add(s,cross(sub(p[i-1],p[0]),sub(p[i],p[0])));return unit(s)}
// The cross-crossRing polygon of a solid at a plane, or null.
function crossRing(f,n,h){
 let r=carve(f,n,h,2),c=r&&r!==f&&r.find(q=>q.k===2)
 return c?c.p:null
}
const spanOf=(f,n)=>{let lo=Infinity,hi=-Infinity;for(let {p} of f)for(let v of p){let d=dot(v,n);if(d<lo)lo=d;if(d>hi)hi=d}return [lo,hi]}
const solid=f=>measure([f.map(x=>x.p)])
const moveFaces=(f,fn)=>f.map(({p,k})=>({p:p.map(fn),k}))
// Faces must wind outwards; a mirrored or reversed cell is turned round.
const outward=cell=>measure([cell]).V<0?cell.map(p=>p.slice().reverse()):cell
function prism(n,r0,r1,h,turn=0){
 let ring=(r,y)=>Array.from({length:n},(_,i)=>{let a=i/n*PI*2+turn;return [cos(a)*r,y,sin(a)*r]})
 let lo=ring(r0,-h/2),hi=ring(r1,h/2),side=lo.map((p,i)=>{let j=(i+1)%n;return [p,hi[i],hi[j],lo[j]]})
 return [...faces(outward([...side,hi.slice().reverse(),lo])).map((x,i)=>({p:x.p,k:i<n?0:1}))]
}
const block=(w,h,d,k=0)=>faces(outward(box(w,h,d)),k)
// A stone-like lump: a box trimmed by random planes around it.
function lumpFaces(seed,cuts=13,lo=.74){
 let f=block(2,2,2)
 for(let i=0;i<cuts;i++){
  let u=wildRandom(seed,i,201)*2-1,a=(i+wildRandom(seed,i,202))*2.39996,k=sqrt(1-u*u),n=[cos(a)*k,u,sin(a)*k]
  f=carve(f,n,lo+wildRandom(seed,i,203)*(.98-lo),0)
 }
 return f
}
// Longest direction of a solid and how elongated it is.
function longAxis(f){
 let c=O,n=0,a=[0,0,0,0,0,0]
 for(let {p} of f)for(let v of p){c=add(c,v);n++}
 c=mul(c,1/n)
 for(let {p} of f)for(let v of p){let [x,y,z]=sub(v,c);a[0]+=x*x;a[1]+=y*y;a[2]+=z*z;a[3]+=x*y;a[4]+=y*z;a[5]+=x*z}
 let v=unit(a[1]>=a[0]&&a[1]>=a[2]?[.08,1,.05]:a[0]>=a[2]?[1,.08,.05]:[.05,.08,1])
 for(let i=0;i<24;i++)v=unit([a[0]*v[0]+a[3]*v[1]+a[5]*v[2],a[3]*v[0]+a[1]*v[1]+a[4]*v[2],a[5]*v[0]+a[4]*v[1]+a[2]*v[2]])
 let u=perp(v),w=cross(v,u),size=n=>{let e=spanOf(f,n);return e[1]-e[0]},s=size(v)
 return {axis:v,size:s,long:s>1.45*max(size(u),size(w))}
}

// Machine parts: solid shapes along their own Y axis. The -Y face of a bearing, engine or motor turns.
const devShape={18:()=>prism(12,.075,.075,.07),19:()=>prism(10,.16,.16,.3),20:()=>prism(12,.1,.1,.2),21:()=>block(.18,.24,.14),22:()=>block(.8,.05,.5),23:()=>block(.08,.14,.08),24:()=>block(.08,.12,.08),25:()=>prism(8,.06,.08,.12),26:()=>block(.52,.42,.52),27:()=>prism(10,.3,.18,.8),28:()=>prism(10,.24,.24,.22),29:()=>prism(8,.05,.07,.42),30:()=>block(.5,.7,.36)}
const devFull={21:240,27:75}
const makeDevice=m=>({m,f:devShape[m](),o:qId,mo:m===ROCKET?5:hasHinge(m)&&m!==BEARING?1:0,e:devFull[m]||0})
const devAxis=q=>qRot(q.o||qId,Y)
function movePiece(q,R,T){
 let t=v=>add(qRot(R,v),T);q.f=moveFaces(q.f,t)
 if(q.c)q.c=t(q.c)
 if(q.root)q.root=t(q.root)
 if(q.o)q.o=qNorm(qMul(R,q.o))
 if(q.at){let n=qRot(R,q.at.n);q.at={...q.at,p:t(q.at.p),n,h:q.at.h+dot(n,T),ring:q.at.ring.map(t)}}
 return q
}
// ---- bodies
const pieceMass=q=>{let s=solid(q.f);return {m:s.V*matterList[q.m].rho,V:s.V,c:s.com}}
function bodyMass(b){
 let m=0,c=O
 for(let q of b.pieces){let s=pieceMass(q);q.mass=s.m;q.V=s.V;q.c=s.c;m+=s.m;c=add(c,mul(s.c,s.m))}
 b.mass=m
 return mul(c,1/m)
}
// Moves the local origin to the centre of mass without moving the body in the world.
function recenter(b){
 let c=bodyMass(b),t=v=>sub(v,c)
 for(let q of b.pieces)movePiece(q,qId,mul(c,-1))
 for(let l of b.links)l.p=t(l.p)
 b.p=add(b.p,qRot(b.q,c))
 b.fixed=b.pieces.some(q=>q.r)
 return b
}
const makeBody=(pieces,links,p,q)=>recenter({pieces,links,p,q})
// Splits a body into connected parts. Pieces listed in `drop` are left out.
function components(b,drop){
 let n=b.pieces.length,tag=Array(n).fill(-1),out=[]
 for(let i=0;i<n;i++){
  if(tag[i]>=0||drop?.has(i))continue
  let list=[i],id=out.length;tag[i]=id
  for(let k=0;k<list.length;k++)for(let l of b.links){
   let j=l.a===list[k]?l.b:l.b===list[k]?l.a:-1
   if(j>=0&&tag[j]<0&&!drop?.has(j)){tag[j]=id;list.push(j)}
  }
  let map=new Map(list.map((v,k)=>[v,k]))
  out.push(makeBody(list.map(v=>b.pieces[v]),b.links.filter(l=>map.has(l.a)&&map.has(l.b)).map(l=>({a:map.get(l.a),b:map.get(l.b),p:l.p})),b.p,b.q))
 }
 return out
}
// The plane a blow would split piece i along. point and view are in the body's frame.
// Mode 0 cuts across the long direction, mode 1 along it.
function cutPlane(b,i,point,view,mode){
 let q=b.pieces[i],ax=longAxis(q.f),n
 if(ax.long)n=mode?cross(ax.axis,view):ax.axis
 else n=mode?cross(cross(view,Y),view):cross(view,Y)
 if(norm(n)<.05)n=perp(ax.long?ax.axis:view)
 n=unit(n)
 let br=matterList[q.m].brittle
 if(br){
  let s=[round(point[0]*40),round(point[1]*40),round(point[2]*40)],r=k=>wildRandom(s[0]+s[2]*57,s[1]+k*31,211)-.5
  n=unit(add(n,mul([r(1),r(2),r(3)],br*2)))
 }
 let [lo,hi]=spanOf(q.f,n)
 if(hi-lo<MIN_CUT*2.2)return null
 let h=clip(dot(n,point),lo+MIN_CUT,hi-MIN_CUT),ring=crossRing(q.f,n,h)
 if(!ring)return null
 return {n,h,ring,p:point,area:polyArea(ring),grain:!!(mode&&ax.long&&q.m===0)}
}
// Cracks run by themselves through big brittle blocks, so the work grows more slowly than the section.
const crackArea=(m,a)=>matterList[m].brittle&&a>.012?.012*(a/.012)**.6:a
const cutNeed=(m,plane)=>max(3,matterList[m].tough*crackArea(m,plane.area)*(plane.grain?.13:1)) // wood splits easily along the grain
// Splits piece i in two along a plane and returns the resulting separate bodies.
function splitPiece(b,i,{n,h}){
 let q=b.pieces[i],g=.002,a=carve(q.f,n,h-g),c=carve(q.f,mul(n,-1),-h-g)
 if(!a||!c)return null
 let j=b.pieces.length,side=p=>dot(n,p)<=h
 let keep=Object.fromEntries(extras.filter(k=>q[k]).map(k=>[k,q[k]])),pa={...keep,m:q.m,f:a,w:q.w||0},pc={...keep,m:q.m,f:c,w:q.w||0}
 if(q.r){let base=side(q.root||q.c);(base?pa:pc).r=1;(base?pa:pc).root=q.root}
 let pieces=b.pieces.map((v,k)=>k===i?pa:v).concat(pc)
 let links=b.links.map(l=>l.a===i||l.b===i?{a:l.a===i&&!side(l.p)?j:l.a,b:l.b===i&&!side(l.p)?j:l.b,p:l.p}:l)
 return components({pieces,links,p:b.p,q:b.q})
}
function detachPiece(b,i){
 let q=b.pieces[i]
 return components({...b,links:b.links.filter(l=>l.a!==i&&l.b!==i),pieces:b.pieces.map(v=>v===q&&v.r&&b.pieces.length===1?{...v,r:0}:v)})
}
// Joins held (posed at P,Q in the world) to piece i of target at a world point.
function joinBodies(target,i,held,P,Q,point){
 let qi=qInv(target.q),R=qMul(qi,Q),T=qRot(qi,sub(P,target.p)),move=v=>add(qRot(R,v),T)
 let local=qRot(qi,sub(point,target.p)),n=target.pieces.length,best=0,far=Infinity
 let added=held.pieces.map((q,k)=>{
  let x=movePiece({...q,at:null,root:null,c:null},R,T),d=Infinity
  for(let {p} of x.f){let o=faceOut(p),h=dot(o,sub(local,p[0]));d=min(d,-h)}
  if(-d<far){far=-d;best=k}
  return {...x,d:0,r:0}
 })
 let links=[...target.links,...held.links.map(l=>({a:l.a+n,b:l.b+n,p:move(l.p)})),{a:i,b:best+n,p:local}]
 return makeBody([...target.pieces,...added],links,target.p,target.q)
}

// ---- swinging: energy, speed and edge all come from the shape, the weight and where it is held
// Finds how a person would take hold of a thing: {grip,u,handle}. u points from the hand to the working end.
// touch is where it was touched, way changes the hold: 0 end of the handle, 1 further up, 2 the other way round.
function takeHold(b,touch=O,way=0){
 let best=-1,score=0
 b.pieces.forEach((q,i)=>{
  if(isDev(q.m)||isSlime(q.m)||q.m===LEAF)return
  let ax=longAxis(q.f);if(!ax.long)return
  // A handle is long, thin enough for a hand, and rather wood than stone.
  // A flat edge would cut the fingers, so blades are poor handles.
  let p=perp(ax.axis),w=[0,1,2,3].map(k=>{let d=qRot(qAxis(ax.axis,k*PI/4),p),e=spanOf(q.f,d);return e[1]-e[0]}),wide=max(...w),thin=min(...w)
  let v=min(ax.size,1.2)*(q.m===0?1.6:q.m===4?1:.7)*clip(1.6-sqrt(q.V/ax.size)/.09,.05,1)*(wide>thin*2.3?.12:1)*(thin<.014?.4:1)
  if(ax.size>.14&&wide<.15&&v>score){score=v;best=i}
 })
 if(best<0){
  // No handle: the palm goes round the middle, a little towards the touched side.
  let ax=longAxis(b.pieces[0].f),u=b.pieces.length>1&&norm(touch)>.05?unit(mul(touch,-1)):ax.axis
  return {grip:mul(u,-.02),u,handle:-1}
 }
 let q=b.pieces[best],{axis:a}=longAxis(q.f),e=spanOf(q.f,a),c0=q.c,mid=(e[0]+e[1])/2,half=(e[1]-e[0])/2,m=0,h=0
 b.pieces.forEach((x,i)=>{if(i!==best){m+=x.mass;h+=(dot(x.c,a)-mid)*x.mass}})
 // The head tells which end is up; a bare stick or blade is held where it was touched.
 let head=m?h/m:0,sign=m>q.mass*.04&&abs(head)>half*.16?Math.sign(head):dot(touch,a)-mid>0?-1:1
 if(way===2)sign=-sign
 let at=mid-sign*(way===1?half*.12:max(0,half-min(.13,half*.3))),u=mul(a,sign)
 return {grip:add(c0,mul(a,at-dot(c0,a))),u,handle:best}
}
function toolStats(b,grip,u,handle=-1){
 let m=b.mass
 u=u||(norm(grip)>.07?unit(mul(grip,-1)):longAxis(b.pieces[0].f).axis)
 let L=max(0,-dot(grip,u));if(L<=.07)L=0
 let reach=0,I=.35
 for(let q of b.pieces){
  reach=max(reach,spanOf(q.f,u)[1]-dot(grip,u))
  let r=sub(q.c,grip),s=spanOf(q.f,u);I+=q.mass*(dot(r,r)+(s[1]-s[0])**2/12)
 }
 let energy=26+60*min(1,L/.7),w=min(13,sqrt(2*energy/I)),E=.5*I*w*w,ref=perp(u),side=cross(u,ref),best=null
 // Pieces beyond the handle are the head. The blow leads with the head, on the side it sticks out.
 let outer=b.pieces.map((q,i)=>i).filter(i=>spanOf(b.pieces[i].f,u)[1]-dot(grip,u)>=reach*.55),heads=outer.filter(i=>i!==handle),lead=heads.length?heads:outer,off=O,om=0
 for(let i of heads){let q=b.pieces[i],d=sub(q.c,grip);off=add(off,mul(sub(d,mul(u,dot(d,u))),q.mass));om+=q.mass}
 off=om?mul(off,1/om):O;let far=norm(off)
 for(let k=0;k<24;k++){
  let a=k*PI/12,f=add(mul(ref,cos(a)),mul(side,sin(a))),top=-Infinity,hit=-1
  for(let i of lead){let e=spanOf(b.pieces[i].f,f)[1];if(e>top){top=e;hit=i}}
  if(handle>=0&&heads.length&&spanOf(b.pieces[handle].f,f)[1]>top+.01)continue
  let ring=crossRing(b.pieces[hit].f,f,top-.012),area=ring?polyArea(ring):.0001,mat=matterList[b.pieces[hit].m]
  let sharp=clip((.0016/area)**.45,.45,3.6),power=E*sharp*(.25+mat.hard),fit=power*(far>.025?.35+.65*clip(dot(f,off)/far,0,1):1)
  if(!best||fit>best.fit+1e-9)best={fit,power,sharp,area,piece:hit,dir:f}
 }
 if(!best)best={power:E*.45*.6,sharp:.45,area:.01,piece:lead[0],dir:far>.01?unit(off):ref}
 // A pointed end is driven straight ahead like a spear.
 if(heads.length||handle>=0){
  let hit=lead.reduce((a,i)=>spanOf(b.pieces[i].f,u)[1]>spanOf(b.pieces[a].f,u)[1]?i:a,lead[0]),top=spanOf(b.pieces[hit].f,u)[1],ring=crossRing(b.pieces[hit].f,u,top-.012),area=ring?polyArea(ring):.0001,sharp=clip((.0016/area)**.45,.45,2.3),power=E*.8*sharp*(.25+matterList[b.pieces[hit].m].hard)
  let e=spanOf(b.pieces[hit].f,u),body=crossRing(b.pieces[hit].f,u,(e[0]+e[1])/2),point=body&&area<polyArea(body)*.45
  if(point&&reach>.6&&power>best.power*1.25)best={...best,power,sharp,area,piece:hit,thrust:true}
 }
 let front=b.pieces[best.piece];best.crush=E*(.25+matterList[front.m].hard)*clip(.62+front.mass*.13,.65,2)
 return {...best,u,E,w,time:.26+2.1/w,reach,I,lever:L,handle,hard:matterList[b.pieces[best.piece].m].hard}
}
// An everyday name for a made tool, from its shape alone.
function toolName(b,s){
 if(b.pieces.length<2||b.pieces.length>9||!s||s.handle<0||b.mass>40||b.pieces.some(q=>isDev(q.m)||q.r))return ''
 let q=b.pieces[s.piece];if(s.piece===s.handle)return ''
 let ax=longAxis(q.f),along=abs(dot(ax.axis,s.u)),mat={1:'石',2:'赤鉄鉱の',3:'黄鉄鉱の',4:'鉄',11:'ガラスの',10:'レンガの',0:'木'}[q.m];if(!mat)return ''
 if(s.thrust)return mat+(s.reach>.95?'槍':'短剣')
 if(ax.long&&along>.8)return mat+(s.reach>1.4?'長剣':'剣')
 if(s.sharp>.95)return mat+(ax.long&&along<.5&&s.sharp>2?'つるはし':'斧')
 return mat+(mat.endsWith('の')||mat.length===1?'':'の')+'ハンマー'
}
// How much of a blow reaches a target: soft tools do little to hard things.
// Brittle rock gives way to a heavy head as well as to an edge, so hammers have their use.
const blow=(tool,m)=>(matterList[m].brittle?max(tool.power*.7,tool.crush||0):tool.power)*bite(tool,m)
const bite=(tool,target)=>clip(tool.hard/matterList[target].hard*1.15,.12,1)
const wearLimit=q=>matterList[q.m].tough*3+q.mass*900

// ---- saving
// T temperature, fu fuel left while burning, ck cooked seconds, ru rust, co coated, e energy, mo mode, on switch, gr growth
const extras=['T','fu','ck','ru','co','e','mo','on','gr']
const milli=x=>round(x*2e4)/2e4
function packBody(b){
 return {i:b.id,p:b.p.map(milli),q:b.q.map(x=>round(x*1e6)/1e6),s:b.pieces.map(q=>{
  let v=[],key=new Map(),c=q.f.map(({p,k})=>[k,...p.map(a=>{let s=a.map(milli),t=s.join();if(!key.has(t)){key.set(t,key.size);v.push(...s)}return key.get(t)})])
  let o={m:q.m,v,c};if(q.w)o.w=round(q.w);if(q.r)o.r=1;if(q.root)o.o=q.root.map(milli);if(q.o)o.q=q.o.map(x=>round(x*1e6)/1e6);if(q.pine)o.pine=1
  for(let k of extras)if(q[k])o[k]=round(q[k]*100)/100
  return o
 }),l:b.links.map(l=>[l.a,l.b,...l.p.map(milli)]),...(b.mob?{mob:b.mob}:{})}
}
function unpackBody(o){
 let b=makeBody(o.s.map(s=>({m:s.m,w:s.w||0,r:s.r||0,root:s.o,...(s.q?{o:s.q}:{}),...(s.pine?{pine:true}:{}),...Object.fromEntries(extras.filter(k=>s[k]).map(k=>[k,s[k]])),f:s.c.map(([k,...c])=>({k,p:c.map(i=>s.v.slice(i*3,i*3+3))}))})),o.l.map(l=>({a:l[0],b:l[1],p:l.slice(2)})),o.p,o.q)
 b.id=o.i;if(o.mob)b.mob=o.mob
 return b
}
// Volume of each material, for blueprints.
function recipe(b){let r={};for(let q of b.pieces)r[q.m]=(r[q.m]||0)+q.V;return r}

// ---- moving parts: a link on the turning face of a bearing, engine or motor is a hinge
function hingeOf(b,l){
 for(let [i,j] of [[l.a,l.b],[l.b,l.a]]){
  let q=b.pieces[i]
  if(!hasHinge(q.m))continue
  let ax=devAxis(q),e=spanOf(q.f,ax),c=dot(q.c,ax)
  if(dot(l.p,ax)<c-(e[1]-e[0])*.3)return {dev:i,other:j,p:sub(q.c,mul(ax,c-e[0])),axis:mul(ax,-1)}
 }
 return null
}
// Groups pieces into rigid islands; `of[i]` is the island of piece i, island 0 the rooted or heaviest one.
function islands(b){
 let n=b.pieces.length,of=Array(n).fill(-1),hinges=[],rigid=[]
 for(let l of b.links){let h=hasHinge(b.pieces[l.a].m)||hasHinge(b.pieces[l.b].m)?hingeOf(b,l):null;h?hinges.push(h):rigid.push(l)}
 let near=Array.from({length:n},()=>[]);for(let l of rigid){near[l.a].push(l.b);near[l.b].push(l.a)}
 let groups=[]
 for(let i=0;i<n;i++)if(of[i]<0){let list=[i];of[i]=groups.length;for(let k=0;k<list.length;k++)for(let j of near[list[k]])if(of[j]<0){of[j]=groups.length;list.push(j)}groups.push(list)}
 let weight=g=>g.reduce((a,i)=>a+b.pieces[i].mass+(b.pieces[i].r?1e6:0)+(b.pieces[i].m===SEAT?200:0),0),order=groups.map((g,i)=>i).sort((x,y)=>weight(groups[y])-weight(groups[x])),rank=[];order.forEach((g,i)=>rank[g]=i)
 return {of:of.map(i=>rank[i]),groups:order.map(i=>groups[i]),hinges:hinges.filter(h=>of[h.dev]!==of[h.other])}
}
// Radius from the hinge axis and inertia about it, for the turning side.
function spinInertia(b,list,p,axis){
 let I=0
 for(let i of list){let q=b.pieces[i],r=sub(q.c,p),d=sub(r,mul(axis,dot(r,axis))),s=0;for(let {p:pts} of q.f)for(let v of pts){let w=sub(v,q.c);s=max(s,norm(sub(w,mul(axis,dot(w,axis)))))}I+=q.mass*(dot(d,d)+s*s*.4)}
 return max(I,.004)
}
function scalePiece(q,axes,ks){
 let t=v=>{let d=sub(v,q.c),o=O;axes.forEach((a,i)=>o=add(o,mul(a,dot(d,a)*ks[i])));return add(q.c,o)}
 q.f=moveFaces(q.f,t);q.at=null;q.d=0
}
// A disc or log slice: {axis,r,h}. Rolls as a true cylinder instead of a many-sided block.
function roundOf(q){
 for(let {p} of q.f){
  if(p.length<7)continue
  let c=mean(p),n=faceOut(p),rs=p.map(v=>norm(sub(v,c))),hi=max(...rs),lo=min(...rs);if(lo<hi*.9)continue
  let e=spanOf(q.f,n),h=e[1]-e[0],r=0,out=0
  for(let {p:pts} of q.f)for(let v of pts){let d=sub(v,c),k=norm(sub(d,mul(n,dot(d,n))));out=max(out,k)}
  r=out;if(q.V<PI*r*r*h*.8)continue
  return {axis:n,r:r*.985,h,c:add(c,mul(n,-h/2))}
 }
 return null
}
