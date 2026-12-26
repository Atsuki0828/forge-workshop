// Planar rigid parts, in millimetres for drawing, SI for velocities and impulses.
function center(p){return worldPoint(p,stats(p).com)}
function moveTo(p,q){
 let d=sub(q,center(p));d[1]=0;p.pos=add(p.pos,d)
}
function rigidIsland(w,id){
 let set=new Set([id])
 for(let k=0;k<w.links.length;k++)for(let j of w.links){
  if(j.broken||['ばね','関節','軸受','歯車'].includes(j.type))continue
  if(set.has(j.a)||set.has(j.b)){set.add(j.a);set.add(j.b)}
 }
 return set
}
function displace(w,ids,delta){
 for(let id of ids)w.parts[id].pos=add(w.parts[id].pos,delta)
 for(let j of w.links)if(j.anchor&&ids.has(j.a)&&ids.has(j.b))j.anchor=add(j.anchor,delta)
}
function spin(w,id,a){
 let pivot=center(w.parts[id]),ids=rigidIsland(w,id)
 for(let i of ids){
  let p=w.parts[i]
  p.pos=add(pivot,rot(sub(p.pos,pivot),a));p.a+=a
 }
 for(let j of w.links)if(j.anchor&&ids.has(j.a)&&ids.has(j.b))j.anchor=add(pivot,rot(sub(j.anchor,pivot),a))
}
function jointSetup(w,j){
 let p=w.parts[j.a],q=w.parts[j.b],d=sub(center(q),center(p))
 j.rest=norm(d);j.offset=rot(d,-p.a);j.theta=q.a-p.a;j.prev=p.a
 j.v=0;j.omega=0;j.spring=0
 if(j.type==='ばね')j.limit=j.k*j.length/1000
 if(['軸受','関節','歯車'].includes(j.type))j.limit=PI*j.width**2/4*j.k
}
function mechanics(w,dt){
 for(let j of w.links){
  if(j.broken||!j.offset)continue
  let p=w.parts[j.a],q=w.parts[j.b],motor=w.elec.find(d=>d.type==='モーター'&&d.mount===j.a)
  let a=center(p),b=center(q),d=sub(b,a),l=norm(d),s=stats(q),I=inertiaY(q)+s.mass*l*l*1e-6
  let speed=motor?.omega||0
  let force=0
  if(j.type==='ばね'){
   let k=j.k,ext=(l-j.rest)*.001
   force=-k*ext
   let friction=w.friction*9.80665*s.mass
   j.v+=dt*force/s.mass
   j.v=Math.sign(j.v)*max(0,abs(j.v)-dt*friction/s.mass)
   moveTo(q,add(b,mul(unit(d),j.v*dt*1000)));j.spring=ext
  }else if(j.type==='軸受'||j.type==='関節'){
   let servo=w.elec.find(d=>d.type==='サーボ'&&d.mount===j.a)
   if(servo&&live(servo))j.omega=clip((servo.angle*rad-j.angle)/dt,-8.73,8.73)
   else{
    j.omega+=dt*(motor?.tau||0)/max(I,1e-14)
    let resist=(j.type==='軸受'?.002:w.friction)*s.mass*9.80665*j.width*.0005
    j.omega=Math.sign(j.omega)*max(0,abs(j.omega)-resist*dt/max(I,1e-14))
   }
   j.angle+=j.omega*dt
   force=s.mass*l*.001*j.omega**2
   q.a=p.a+j.theta+j.angle
   moveTo(q,add(a,rot(j.offset,p.a+j.angle)))
  }else if(j.type==='歯車'){
   let delta=p.a-j.prev+speed*dt;j.prev=p.a
   j.angle-=delta/j.k;j.omega=-speed/j.k
   force=abs((motor?.tau||0)*2000/j.width)
   q.a=j.theta+j.prev+j.angle-(p.a-(j.base??=p.a))
   moveTo(q,b)
  }
  j.force=force
  if(abs(force)>j.limit)j.broken=true
 }
}
function meltStep(w,dt){
 for(let p of w.parts){
  let m=materials[p.mat]
  if(!m.mp||!p.liquid?.some(x=>x>=1)){p.meltClock=0;continue}
  p.meltClock=(p.meltClock||0)+dt
  if(p.meltClock<2||p.pool)continue
  // Loss of section support in an unconfined melt. Catch tray fills from bottom.
  let b=stats(p),area=b.size[0]*b.size[2]
  if(min(...p.liquid)>=1){
   let h=min(b.size[1],2),side=sqrt(b.V/h)
   p.cells=[box(side,h,side)];p.pool=true
  }else{
   let i=p.liquid.findIndex(f=>f>=1),x=b.lo[0]+b.size[0]*i/16
   let before=slice(p.cells,X,x),after=slice(p.cells,[-1,0,0],-x-b.size[0]/16)
   let V=b.V-measure(before).V-measure(after).V
   if(V>0){
    let drop=stock(p.mat,sqrt(V/2),2,sqrt(V/2),worldPoint(p,[x,0,b.hi[2]+sqrt(V/2)]))
    drop.pool=true;drop.T.fill(p.T[i]);drop.liquid.fill(1);w.parts.push(drop)
    p.cells=before.concat(after);p.T[i]=20;p.liquid[i]=0
   }
  }
  p.meltClock=0
 }
}

// Integrate the squared radial distance on each signed tetrahedron.
const inertiaCache=new WeakMap()
function inertiaY(p){
 let s=stats(p),key=p.cells
 if(inertiaCache.has(key))return inertiaCache.get(key)*s.mass
 let J=0
 for(let c of key)for(let f of c)for(let i=2;i<f.length;i++){
  let a=sub(f[0],s.com),b=sub(f[i-1],s.com),d=sub(f[i],s.com)
  let v=dot(a,cross(b,d))/6
  for(let k of [0,2]){
   let x=a[k],y=b[k],z=d[k]
   J+=v*(x*x+y*y+z*z+x*y+y*z+z*x)/10
  }
 }
 let r2=J/s.V*1e-6
 inertiaCache.set(key,r2)
 return s.mass*r2
}
