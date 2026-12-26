'use strict'
const {sqrt,cos,sin,abs,min,max,PI,hypot,round,exp}=Math,rad=PI/180
const clip=(x,a,b)=>min(b,max(a,x)), add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const norm=a=>sqrt(dot(a,a)),unit=a=>mul(a,1/(norm(a)||1)),mean=ps=>mul(ps.reduce(add),1/ps.length)
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],O=[0,0,0]
function rot([x,y,z],a){return [x*cos(a)-z*sin(a),y,x*sin(a)+z*cos(a)]}
function box(w,h,d,p=O){
 const v=Array.from({length:8},(_,i)=>add(p,[(i&1?w:-w)/2,(i&2?h:-h)/2,(i&4?d:-d)/2]))
 return ['0231','4576','0154','2673','0462','1375'].map(f=>[...f].map(i=>v[i]))
}
const mapSolid=(cells,fn)=>cells.map(c=>c.map(f=>f.map(fn)))
function bounds(cells){
 const lo=[Infinity,Infinity,Infinity],hi=mul(lo,-1)
 for(let c of cells)for(let f of c)for(let p of f)for(let i=0;i<3;i++){lo[i]=min(lo[i],p[i]);hi[i]=max(hi[i],p[i])}
 return {lo,hi,size:sub(hi,lo),mid:mul(add(lo,hi),.5)}
}
function measure(cells){
 let err=0,V=0,M=[0,0,0]
 for(let c of cells)for(let f of c)for(let i=2;i<f.length;i++){
  let a=f[0],b=f[i-1],d=f[i],v=(a[0]*(b[1]*d[2]-b[2]*d[1])+a[1]*(b[2]*d[0]-b[0]*d[2])+a[2]*(b[0]*d[1]-b[1]*d[0]))/6
  let y=v-err,t=V+y;err=(t-V)-y;V=t
  for(let j=0;j<3;j++)M[j]+=(a[j]+b[j]+d[j])*v*.25
 }
 return {V,com:mul(M,1/(V||1))}
}
// Intersection with dot(x,n) <= h. Faces have outward winding.
function half(cell,n,h){
 let faces=[],ring=[],positive=false,negative=false
 for(let f of cell){
  let out=[],a=f.at(-1),u=dot(n,a)-h
  for(let b of f){
   let v=dot(n,b)-h
   if(v>1e-7)positive=true
   if(v< -1e-7)negative=true
   if((u< -1e-7&&v>1e-7)||(v< -1e-7&&u>1e-7)){
    let p=add(a,mul(sub(b,a),u/(u-v)));out.push(p);ring.push(p)
   }
   if(abs(v)<=1e-7)ring.push(b)
   if(v<=1e-7)out.push(b)
   a=b;u=v
  }
  if(out.length>=3)faces.push(out)
 }
 if(!negative)return null
 if(!positive)return cell
 ring=ring.filter((p,i)=>ring.findIndex(q=>norm(sub(p,q))<1e-6)===i)
 if(ring.length>=3){
  let mid=mean(ring),u=unit(sub(ring[0],mid)),v=cross(n,u)
  const phase=p=>Math.atan2(dot(sub(p,mid),v),dot(sub(p,mid),u))
  faces.push(ring.sort((a,b)=>phase(a)-phase(b)))
 }
 return faces
}
const slice=(cells,n,h)=>cells.map(c=>half(c,n,h)).filter(Boolean)
const split=(cells,n,h)=>[slice(cells,n,h),slice(cells,mul(n,-1),-h)]
function cut(p,n,h,kerf=1){
 const a=slice(p.cells,n,h-kerf/2),b=slice(p.cells,mul(n,-1),-h-kerf/2)
 if(!a.length||!b.length)throw Error('切断面が材料の外です')
 p.cells=a
 return {...structuredClone(p),cells:b}
}
function weld(m,amps,speed,tilt,length,thick,eff=.8,volt=20){
 const Jmm=eff*volt*amps*max(0,cos(tilt*rad))/speed
 const melt=Jmm/(m.rho*1e-9*(m.cp*(m.mp-20)+m.latent*1000))
 const depth=min(thick,sqrt(melt/2))
 return {Jmm,depth,width:sqrt(2*melt),limit:depth*length*m.uts/sqrt(3)}
}
function torque(V,omega,R,k){return k*(V-k*omega)/R}
function drive(body,force,dt){
 body.v+=force/body.mass*dt
 body.x+=body.v*dt
}
