function stock(mat,w,h,d,pos=[0,0,0]){
 return {mat,pos,a:0,cells:[box(w,h,d)],T:Array(16).fill(20),liquid:Array(16).fill(0),hard:Array(16).fill(materials[mat].H),history:[]}
}
const metrics=new WeakMap()
function stats(p){
 let prev=metrics.get(p.cells)
 if(prev?.count===p.cells.length&&prev.mat===p.mat)return prev
 const b=bounds(p.cells),m=measure(p.cells),M=materials[p.mat]
 let s={...b,...m,mass:m.V*M.rho*1e-9,count:p.cells.length,mat:p.mat}
 metrics.set(p.cells,s);return s
}
function removeTool(cells,planes){
 let out=[]
 for(let c of cells){
  let remainder=[c],chips=[]
  for(let [n,h] of planes){
   let [inside,outside]=split(remainder,n,h)
   chips.push(...outside);remainder=inside
   if(!inside.length)break
  }
  out.push(...(remainder.length?chips:[c]))
 }
 return out
}
function cylinder(at,axis,r,depth,steps=24){
 let u=unit(cross(axis,abs(axis[1])>.9?X:Y)),v=cross(axis,u)
 let planes=[[axis,dot(axis,at)+depth/2],[mul(axis,-1),depth/2-dot(axis,at)]]
 for(let i=0;i<steps;i++){
  let a=2*PI*i/steps,n=add(mul(u,cos(a)),mul(v,sin(a)))
  planes.push([n,dot(n,at)+r])
 }
 return planes
}
// A 32-sided cutter with the cross-section area of the true circle.
const boreSides=32,boreScale=sqrt(PI/(boreSides*Math.tan(PI/boreSides)))
function bore(p,at,r,axis=Y,depth=2000){
 let result=removeTool(p.cells,cylinder(at,axis,r*boreScale,depth,boreSides))
 if(!result.length||abs(measure(result).V-measure(p.cells).V)<1e-6)throw Error('加工位置または径を調整してください')
 p.cells=result
}
function bend(p,n,h,degrees){
 let b=bounds(p.cells),theta=degrees*rad,arc=abs(theta)*b.size[1]*3
 if(!theta||!arc)return
 let left=h-arc/2,C=p.cells
 for(let i=0;i<=12;i++)C=split(C,n,left+i*arc/12).flat()
 p.cells=mapSolid(C,bendMap(b,n,h,degrees))
}
function bendMap(b,n,h,degrees){
 let theta=degrees*rad,arc=abs(theta)*b.size[1]*3
 if(!arc)return q=>q
 let left=h-arc/2,right=h+arc/2,R=arc/theta
 return q=>{
  let x=dot(q,n),y=q[1]-b.mid[1],a=clip(x-left,0,arc)/R,tail=max(0,x-right)
  if(x<=left)return q
  return add(add(q,mul(n,left+(R-y)*sin(a)+tail*cos(a)-x)),mul(Y,(R-y)*(1-cos(a))+tail*sin(a)))
 }
}
function forge(p,n,h,workJ){
 let b=stats(p),m=materials[p.mat]
 let [a,c]=split(p.cells,n,h),volume=measure(c).V
 if(volume<.01)throw Error('打点を内側に移動してください')
 // Uniform equivalent strain in the die. Integrate resistance only where
 // the die contacts material, so a hot far end cannot soften a cold strike.
 let flow=0,rest=c
 for(let i=0;i<p.T.length&&rest.length;i++){
  let [slab,next]=split(rest,X,b.lo[0]+b.size[0]*(i+1)/p.T.length)
  flow+=measure(slab).V/volume*(m.ys||m.uts)*clip(1-(p.T[i]-20)/((m.mp||300)-20),.01,1)
  rest=next
 }
 let strain=clip(1000*workJ/(volume*flow),0,1.5)
 // affine stretch, constant volume, transition at the die entrance
 let L=max(...c.flat(2).map(q=>dot(n,q)-h)),s=exp(-strain)
 let e=(1-s)/(1+s)
 p.cells=a.concat(mapSolid(c,q=>{
  let x=dot(q,n)-h,y=q[1]-b.mid[1]
  return add(add(q,mul(n,x*e)),mul(Y,y*(s-1)*x/L))
 }))
 return strain
}
function diffuse(T,kappa,dx,dt){
 let count=max(1,Math.ceil(kappa*dt/(dx*dx*.48))),r=kappa*dt/(dx*dx*count)
 for(let j=0;j<count;j++){
  let prev=T[0]
  for(let i=0;i<T.length;i++){
   let t=T[i];T[i]+=r*(prev+(T[i+1]??t)-2*t);prev=t
  }
 }
}
// First symmetric eigenmode of a slab with a convective boundary.
// The amplitude drops out of the time between two specified temperatures.
function quenchRate(thickness,medium){
 const m=materials[1],L=thickness*.0005,H=treatment1045.H[medium]/.0254
 if(!(H>0&&L>0))throw Error('冷却条件を指定してください')
 let Bi=2*L*H,a=0,b=PI/2
 for(let i=0;i<45;i++){
  let x=(a+b)/2
  if(x*Math.tan(x)>Bi)b=x;else a=x
 }
 const D=m.k/(m.rho*m.cp)
 return 300*D*(a/L)**2/Math.log((800-20)/(500-20))
}
function quench(p,medium='water'){
 if(p.mat===1){
  let b=stats(p)
  p.cooling=p.T.map((t,i)=>{
   if(t<800)return 0
   let {thickness}=section(p.cells,b.lo[0]+(i+.5)*b.size[0]/p.T.length)
   if(!thickness)return 0
   let rate=quenchRate(thickness,medium)
   // A conservative two-state indicator for hardening potential, not a phase fraction.
   p.hard[i]=rate>treatment1045.onsetRate?treatment1045.quenchUpperHB:materials[1].H
   return rate
  })
  p.medium=medium
 }
 p.T.fill(20);p.liquid?.fill(0)
}
function temperedHB(T){
 let table=[[20,0,treatment1045.quenchUpperHB],...treatment1045.temper,[727,0,materials[1].H]]
 for(let i=1;i<table.length;i++){
  let [a,,u]=table[i-1],[b,,v]=table[i]
  if(T<=b)return u+(v-u)*clip((T-a)/(b-a),0,1)
 }
 return materials[1].H
}
function temper(p,t){
 if(p.mat!==1)throw Error('焼戻しは炭素鋼 1045 に対応')
 p.hard=p.hard.map(h=>min(h,temperedHB(t)))
 p.T.fill(t);p.liquid?.fill(0)
}
function strainScale(p){return 1+(materials[p.mat].alpha||0)*1e-6*(p.T.reduce((a,b)=>a+b)/p.T.length-20)}
function beam(E,I,L,F,steps=64){
 let y=0,theta=0,dx=L/steps
 for(let i=0;i<steps;i++){
  let dtheta=F*(L-(i+.5)*dx)*dx/(E*I)
  y+=(theta+dtheta/2)*dx;theta+=dtheta
 }
 return y
}
function pendulum(s,L,dt){s.omega-=9.80665/L*sin(s.a)*dt;s.a+=s.omega*dt}
function connection(type,p,q,opt){
 let m=materials[p.mat],n=materials[q.mat],t=min(stats(p).size[1],stats(q).size[1]),u=min(m.uts,n.uts)
 let {length,amps,speed,tilt,diameter,stress}=opt
 let j={type,limit:0,length,width:diameter,depth:t}
 if(['アーク','MIG','TIG'].includes(type)){
  if(!m.mp||!n.mp)throw Error('金属を2点選択してください')
  Object.assign(j,weld({...m,uts:u},amps,speed,tilt,length,t,type==='TIG'?.6:.8,type==='アーク'?24:20))
 }else if(['ボルト','リベット'].includes(type))j.limit=min(PI*diameter**2/4*stress,diameter*t*u)
 else if(type==='嵌め合い')j.limit=stress*PI*diameter*length
 else j.limit=length*diameter*min(u/sqrt(3),stress)
 return j
}
function placedBounds(p){
 let s=stats(p)
 return bounds(mapSolid(p.cells,q=>worldPoint(p,add(q,[0,3-s.lo[1],0]))))
}
// internal thread, ruled triangle flanks between helical depth samples
const exterior=new WeakMap()
