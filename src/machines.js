// What makes built things move: turning parts, electricity, rockets, water and air.
const devModes={
 19:['常に回す','前後','前後（逆）','舵','舵（逆）','上昇ボタン','上昇ボタン（逆）'],20:['常に回す','前後','前後（逆）','舵','舵（逆）','上昇ボタン','上昇ボタン（逆）','発電する'],
 23:['OFF','ON'],24:['信号で通す','信号で止める'],25:['点灯','消灯'],26:['姿勢を自動で保つ','自動で保たない'],27:['常に噴射','前後','前後（逆）','右だけ','左だけ','上昇ボタン','停止'],28:['浮く','止める']
}
const modeName=q=>q.m===SWITCH?(q.on?'ON':'OFF'):devModes[q.m]?.[q.mo||0]||''
const PROP=9 // real propellers turn far faster than the physics can follow, so their push is scaled up
function machines(S){
 const {R,world,land,me,bodies,rules,on,poseOf,spotOf}=S,ctl={f:0,s:0,u:0,b:null,i:0},vec=v=>({x:v[0],y:v[1],z:v[2]}),arr=v=>[v.x,v.y,v.z]
 let netClock=0
 const scenePoint=p=>{let t=S.origin();return {x:p[0]-t[0],y:p[1],z:p[2]-t[2]}}
 function level(b,q,right,axis){
  let mine=ctl.b===b,m=q.mo||0
  if(m===0)return 1
  if(!mine)return 0
  let sign=axis?(abs(dot(axis,right))>.3?-Math.sign(dot(axis,right)):1):1
  return [1,ctl.f*sign,-ctl.f*sign,ctl.s,-ctl.s,ctl.u,-ctl.u,0][m]
 }
 // ---- electricity. Iron and machine parts that touch form one net; switches and transistors open and close it.
 function wire(b){
  let n=b.pieces.length,up=Array.from({length:n*3},(_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},tie=(a,c)=>up[find(a)]=find(c)
  let port=(i,p)=>{ // 0 body or upper end, 1 lower end, 2 side
   let q=b.pieces[i];if(q.m!==SWITCH&&q.m!==GATE)return i*3
   let ax=devAxis(q),e=spanOf(q.f,ax),k=(dot(p,ax)-(e[0]+e[1])/2)/((e[1]-e[0])/2)
   return i*3+(k>.75?0:k<-.75?1:2)
  }
  for(let l of b.links)if(conducts(b.pieces[l.a].m)&&conducts(b.pieces[l.b].m))tie(port(l.a,l.p),port(l.b,l.p))
  b.pieces.forEach((q,i)=>{if(q.m===SWITCH){tie(i*3+2,i*3);if(q.on)tie(i*3,i*3+1)}if(q.m===GATE&&(!!q.sig!==!!q.mo))tie(i*3,i*3+1)})
  return i=>find(i)
 }
 function electric(b,dt){
  let find=wire(b),nets=new Map(),net=i=>{let k=find(i*3);if(!nets.has(k))nets.set(k,{give:0,want:0,cells:[]});return nets.get(k)},sun=S.daylight()
  b.pieces.forEach((q,i)=>{
   if(q.m===SOLAR){let k=poseOf(b,i),y=qRot(k.q,devAxis(q))[1];q.out=max(0,y)*sun*180;net(i).give+=q.out}
   if(q.m===BATTERY)net(i).cells.push(q)
   if(q.m===MOTOR){if(q.mo===7)net(i).give+=q.out||0;else net(i).want+=260*abs(q.lv||0)}
   if(q.m===LAMP&&!q.mo)net(i).want+=12
  })
  for(let v of nets.values()){
   let stored=v.cells.reduce((a,q)=>a+(q.e||0),0),spare=v.give-v.want
   v.live=v.give>4||stored>.01||rules.creative&&v.cells.length>0
   v.ratio=v.want<=0?1:spare>=0?1:stored>.01||(rules.creative&&v.cells.length)?1:v.give/v.want
   if(spare>0)for(let q of v.cells)q.e=min(devFull[BATTERY],(q.e||0)+spare*dt/1000/v.cells.length)
   else if(stored>0&&!rules.creative)for(let q of v.cells)q.e=max(0,q.e+spare*dt/1000*(q.e/stored))
  }
  b.pieces.forEach((q,i)=>{
   if(q.m===MOTOR)q.pw=net(i).live?net(i).ratio:0
   if(q.m===LAMP){let lit=net(i).live&&!q.mo&&net(i).ratio>.2?1:0;if(lit!==(q.lit||0)){q.lit=lit;b.rev=(b.rev||0)+1}}
   if(q.m===GATE){let k=find(i*3+2),v=nets.get(k);q.sig=v?.live?1:0}
  })
 }
 // ---- turning parts
 function turning(b,dt){
  let mine=ctl.b===b,right=X
  if(mine){let q=b.pieces[ctl.i],k=poseOf(b,ctl.i);right=qRot(k.q,qRot(q.o||qId,X))}
  for(let j of b.joints){
   let q=b.pieces[j.dev]
   if(q.m===BEARING)continue
   let A=j.A,B=j.B,ra=A.rb.rotation(),ax=qRot([ra.x,ra.y,ra.z,ra.w],j.axis),w=dot(sub(arr(B.rb.angvel()),arr(A.rb.angvel())),ax),steer=q.mo===3||q.mo===4
   let power=q.m===MOTOR?(q.pw||0):clip(abs((q.T??S.warmth())-S.warmth())/420,0,1);j.w=w
   if(steer){if(!j.servo){j.servo=true;j.joint.configureMotorModel(R.MotorModel.ForceBased);j.joint.setLimits(-.7,.7)}let a=level(b,q,right)*.55;j.joint.configureMotorPosition(a*Math.sign(ax[1]||1)*-1,6000,300);A.rb.wakeUp();continue}
   if(j.servo){j.servo=false;j.joint.configureMotorVelocity(0,0);j.joint.setLimits(-1e6,1e6)}
   let top=q.m===MOTOR?58:46,limit=(q.m===MOTOR?320:380)*power,J=0
   if(q.mo===7){J=-clip(w*.25,-14,14)*dt;q.out=abs(J/dt*w)*.85}
   else{let lv=level(b,q,right,ax);q.lv=lv;
    // Wheels: keep the slip small so the tyres hold.
    if(mine&&abs(dot(ax,right))>.5){let v=A.rb.linvel(),r=j.r||(j.r=max(.1,...B.list.flatMap(i=>b.pieces[i].f.flatMap(f=>f.p.map(p=>{let d=sub(p,j.p);return norm(sub(d,mul(j.axis,dot(d,j.axis))))})))));top=min(top,hypot(v.x,v.z)/r+13)}if(lv){J=clip((top*lv-w)*j.I*.5,-limit*abs(lv)*dt,limit*abs(lv)*dt);if(q.m===ENGINE&&q.T&&!rules.creative)q.T-=min(q.T-S.warmth(),abs(J/dt*w)*dt*.0035)}else if(mine)J=clip(-w*j.I*.25,-60*dt,60*dt)}
   // Turning through thin mounts must not shake light parts to pieces.
   if(J){B.rb.applyTorqueImpulse(vec(mul(ax,J)),true);if(!A.fixed)A.rb.applyTorqueImpulse(vec(mul(ax,-J)),true)}
  }
 }
 // ---- thrust and lift devices
 function thrust(b,dt){
  b.pieces.forEach((q,i)=>{
   if(q.m!==ROCKET&&!(q.m===CORE&&!b.mob))return
   let k=poseOf(b,i);if(k.fixed)return
   let r=k.rb.rotation(),rq=[r.x,r.y,r.z,r.w],t=k.rb.translation(),p=add([t.x,t.y,t.z],qRot(rq,q.c))
   if(q.m===CORE){
    if(q.mo)return
    let h=t.y-max(0,land.height(k.p[0],k.p[2])),v=k.rb.linvel().y,f=(clip(1.15-h/40,0,1)*700-v*60)*dt
    if(b.pieces.length===1)f=min(f,(q.mass*(S.gravity(t.y)+(1.2-h)*3-v*3))*dt)
    k.rb.applyImpulseAtPoint({x:0,y:max(0,f),z:0},vec(p),true);return
   }
   let m=q.mo||0,mine=ctl.b===b,lv=m===0?1:m===6||!mine?0:[1,max(0,ctl.f),max(0,-ctl.f),max(0,ctl.s),max(0,-ctl.s),ctl.u][m]
   if(!lv||(!(q.e>0)&&!rules.creative)){q.lv=0;return}
   q.lv=lv;if(!rules.creative)q.e=max(0,q.e-dt*lv)
   let d=qRot(rq,devAxis(q));k.rb.applyImpulseAtPoint(vec(mul(d,2900*lv*dt)),vec(p),true)
  })
 }
 // ---- water and air act on every outer face
 function skin(b,k){
  if(k.skin)return k.skin
  let list=[]
  for(let i of k.list){
   let q=b.pieces[i];if(q.m===LEAF)continue
   for(let {p} of q.f){
    let a=polyArea(p),c=mean(p),n=faceOut(p);if(a<.012)continue
    // Only the part of a face that no neighbour covers feels the air.
    let spots=[c,...p.map(v=>add(c,mul(sub(v,c),.75)))].filter(v=>{let o=add(v,mul(n,.02));return !k.list.some(j=>j!==i&&b.pieces[j].f.every(f=>dot(faceOut(f.p),sub(o,f.p[0]))<.004))})
    if(spots.length)list.push([mean(spots),n,a*spots.length/(p.length+1),q.m])
   }
  }
  list.sort((x,y)=>y[2]-x[2]);return k.skin=list.slice(0,60)
 }
 // Build once per rigid island. Keep wall coordinates in the grid so thin
 // sheet metal can close a chamber without being rounded to a full voxel.
 function hullGrid(b,k){
  let parts=k.list.map(i=>b.pieces[i]).filter(p=>p.m!==LEAF)
  if(parts.length<4)return null
  // The build order can leave the body axes unrelated to the deck.
  // Align to the broadest face before making cuts.
  let area=0,frame=qId
  for(let part of parts)for(let {p} of part.f){
   let a=polyArea(p)
   if(a<=area)continue
   let normal=faceOut(p),edge=unit(sub(p[1],p[0])),side=unit(cross(edge,normal))
   if(norm(side)<.99)continue
   area=a;frame=qBasis(cross(normal,side),normal,side)
  }
  let inv=qInv(frame)
  parts=parts.map(p=>({f:moveFaces(p.f,v=>qRot(inv,v))}))
  let bounds=parts.map(p=>[X,Y,Z].map(a=>spanOf(p.f,a)))
  let axes=[0,1,2].map(a=>{
   let edges=bounds.flatMap(e=>e[a]).sort((x,y)=>x-y),lo=edges[0],hi=edges.at(-1)
   let cuts=[]
   for(let x of edges)if(!cuts.length||x-cuts.at(-1)>.0011)cuts.push(x)
   if(cuts.length>25)cuts=Array.from({length:25},(_,i)=>lo+(hi-lo)*i/24)
   for(let i=1;i<10;i++){
    let x=lo+(hi-lo)*i/10
    if(cuts.every(y=>abs(y-x)>(hi-lo)*.025))cuts.push(x)
   }
   return cuts.sort((x,y)=>x-y).slice(1).map((v,i)=>[(v+cuts[i])/2,v-cuts[i]])
  })
  let [nx,ny,nz]=axes.map(v=>v.length),N=nx*ny*nz
  if(!N)return null
  let solid=new Uint8Array(N),blocked=new Uint8Array(N),stride=[1,nx,nx*ny]
  parts.forEach((p,i)=>{
   let planes=p.f.map(({p})=>{let n=faceOut(p);return [n,dot(n,p[0])+.0006]})
   // Clip grid lines against each convex piece. An inclined sheet can
   // separate two air cells without containing either of their centres.
   let ids=axes.map((v,a)=>v.map((_,j)=>j).filter(j=>v[j][0]>=bounds[i][a][0]-.0006&&v[j][0]<=bounds[i][a][1]+.0006))
   for(let a=0;a<3;a++){
    let u=(a+1)%3,v=(a+2)%3,axis=axes[a],step=stride[a]
    for(let j of ids[u])for(let l of ids[v]){
     let lo=-Infinity,hi=Infinity
     for(let [n,d] of planes){
      let m=d-n[u]*axes[u][j][0]-n[v]*axes[v][l][0]
      if(n[a]>1e-9)hi=min(hi,m/n[a])
      else if(n[a]<-1e-9)lo=max(lo,m/n[a])
      else if(m<0){hi=-Infinity;break}
      if(lo>hi)break
     }
     if(lo>hi||!Number.isFinite(hi+lo))continue
     let start=j*stride[u]+l*stride[v]
     for(let t=0;t<axis.length;t++){
      let x=axis[t][0],ix=start+t*step
      if(x>=lo&&x<=hi)solid[ix]=1
      let left=t?axis[t-1][0]:x-axis[t][1]/2,right=t+1<axis.length?axis[t+1][0]:x+axis[t][1]/2
      if(x>=lo&&left<=hi)blocked[ix]|=1<<(2*a)
      if(x<=hi&&right>=lo)blocked[ix]|=2<<(2*a)
     }
    }
   }
  })
  let cells=[],edge=[]
  for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
   let i=x+nx*(y+ny*z)
   if(solid[i])continue
   let idx=[x,y,z],p=idx.map((j,a)=>axes[a][j][0]),d=idx.map((j,a)=>axes[a][j][1])
   cells.push({i,p,d,v:d[0]*d[1]*d[2]})
   edge[i]=[]
   for(let a=0;a<3;a++)for(let sign of [-1,1]){
    let j=idx[a]+sign,to=j<0||j>=axes[a].length?-1:i+sign*stride[a]
    if((to>=0&&solid[to])||(blocked[i]&((sign<0?1:2)<<(2*a))))continue
    let face=p.slice();face[a]+=sign*d[a]/2
    edge[i].push({to,face})
   }
  }
  return {cells,edge,frame,inv,wet:new Uint8Array(N),queue:new Int32Array(N)}
 }
 // Flood only through openings below the waterline, including the rim of an
 // open boat. The remaining submerged air displaces water at its own centroid.
 function trapped(grid,up,y){
  up=qRot(grid.inv,up)
  let {cells,edge,wet,queue}=grid,end=0
  wet.fill(0)
  for(let {i} of cells)for(let e of edge[i])if(e.to<0&&dot(up,e.face)+y<0){
   wet[i]=1;queue[end++]=i;break
  }
  for(let j=0;j<end;j++)for(let {to,face} of edge[queue[j]]){
   if(to>=0&&!wet[to]&&dot(up,face)+y<0){wet[to]=1;queue[end++]=to}
  }
  let sum=0,moment=[0,0,0],a=up.map(abs)
  for(let {i,p,d,v} of cells)if(!wet[i]){
   let height=dot(up,p)+y,extent=dot(a,d),vol=v*clip(.5-height/extent,0,1)
   if(!vol)continue
   sum+=vol
   for(let j=0;j<3;j++)moment[j]+=p[j]*vol
  }
  return sum?{V:sum,c:qRot(grid.frame,mul(moment,1/sum))}:null
 }
 function fluids(b,k,dt){
  let t=k.rb.translation(),l=arr(k.rb.linvel()),w=arr(k.rb.angvel()),speed=norm(l),spin=norm(w)
  let low=t.y<4&&land.height(k.p[0],k.p[2])<1.5,windy=speed>2.5||spin>6
  if(!low&&!windy&&t.y<1900)return
  let r=k.rb.rotation(),q=[r.x,r.y,r.z,r.w],o=[t.x,t.y,t.z],base=S.origin(),wetV=0,initialY=l[1]
  let up=qRot(qInv(q),Y)
  if(low&&k.list.length>=4&&land.height(k.p[0],k.p[2])<0){
   if(k.hull===undefined)k.hull=hullGrid(b,k)
   let air=k.hull&&trapped(k.hull,up,t.y)
   if(k.hull)k.hull.volume=air?.V||0
   if(air){
    wetV+=air.V
    k.rb.applyImpulseAtPoint({x:0,y:1000*S.gravity(0)*air.V*dt,z:0},vec(add(o,qRot(q,air.c))),false)
   }
  }
  if(low)for(let i of k.list){
   let x=b.pieces[i],c=qRot(q,x.c),range=spanOf(x.f,up),size=max(.001,range[1]-range[0]),y=c[1]+t.y,deep=clip(.5-y/size,0,1)
   if(!deep||land.height(c[0]+t.x+base[0],c[2]+t.z+base[2])>0)continue
   wetV+=deep*x.V;k.rb.applyImpulseAtPoint({x:0,y:1000*S.gravity(0)*x.V*deep*dt*(x.m===LEAF?.02:1),z:0},{x:c[0]+t.x,y,z:c[2]+t.z},false)
  }
  if(wetV){let part=clip(wetV*1000/k.m,0,1);l=arr(k.rb.linvel());w=arr(k.rb.angvel());let e=exp(-dt*.55*part),f=exp(-dt*2.2*part);k.rb.setLinvel({x:l[0]*e,y:l[1]+initialY*(exp(-dt*3*part)-1),z:l[2]*e},false);k.rb.setAngvel({x:w[0]*f,y:w[1]*f,z:w[2]*f},false)}
  // The thin edge of space ends here: craft slow down instead of leaving for good.
  if(t.y>1900){let e=exp(-dt*(t.y-1900)/900);k.rb.setLinvel(vec(mul(arr(k.rb.linvel()),e)),true)}
  if(!windy)return
  let rho=S.air(t.y),com=arr(k.rb.worldCom()),water=low&&wetV>0,hits=[],stiff=0
  if(k.disc===undefined)k.disc=k.list.every(i=>roundOf(b.pieces[i])) // plain wheels are not propellers
  if(!k.I){let c0=mul(k.list.reduce((s,i)=>add(s,mul(b.pieces[i].c,b.pieces[i].mass)),O),1/k.m);k.I=max(.01,k.list.reduce((s,i)=>{let d=norm(sub(b.pieces[i].c,c0)),z=longAxis(b.pieces[i].f).size;return s+b.pieces[i].mass*(d*d*.6+z*z*.07)},0))}
  for(let [c,n,a] of skin(b,k)){
   let rn=qRot(q,n),at=add(o,qRot(q,c)),arm=sub(at,com),v=add(l,cross(w,arm)),vn=dot(v,rn);if(vn<=.02)continue
   let under=water&&at[1]<0&&land.height(at[0]+base[0],at[2]+base[2])<0,s=norm(v),lever=cross(arm,rn)
   // Pressure grows with speed times the speed into the face: a tilted plate lifts, a flat one drags.
   let g=(under?145:rho*(1.2+18*(1-vn/s)**2)*1)*a*s,boost=!under&&!k.disc&&spin>18&&b.isle.length>1&&norm(cross(w,arm))>speed*1.4?PROP:1
   hits.push([rn,arm,g*vn,boost]);stiff+=g*(1/(b.isle.length>1?b.mass:k.m)+dot(lever,lever)/k.I)
  }
  // Dividing by the total stiffness keeps an explicit step from overshooting, whatever the shape.
  let F=O,T=O,soft=1/(1+max(0,stiff*dt-.8));for(let [n,arm,f,boost] of hits){let x=mul(n,-f*soft);F=add(F,mul(x,boost));T=add(T,cross(arm,x))}

  k.rb.applyImpulse(vec(mul(F,dt)),false);k.rb.applyTorqueImpulse(vec(mul(T,dt)),false)
 }
 // The seat steadies a craft in the air and turns it with the stick.
 function steady(b,dt){
  let q=b.pieces[ctl.i],k=poseOf(b,ctl.i);if(q.mo)return
  let t=k.rb.translation(),h=t.y-land.height(k.p[0],k.p[2]);
  let hit=world.castRay(new R.Ray({x:t.x,y:t.y,z:t.z},{x:0,y:-1,z:0}),60,true,undefined,undefined,undefined,undefined,c=>!b.isle.some(i=>i.rb.handle===c.parent()?.handle)),low=b.low||(b.low=max(...b.pieces.map(x=>-spanOf(x.f,Y)[0])))
  let gap=hit?(hit.timeOfImpact??hit.toi)-low:h
  if(gap<.35||t.y<.6&&land.height(k.p[0],k.p[2])<0){
   // On the ground the stick also turns the nose, so a plain four-wheeler can be steered.
   ctl.fly=false;if(gap>1.2)return
   let r=k.rb.rotation(),f=qRot(qMul([r.x,r.y,r.z,r.w],q.o||qId),[0,0,-1]),w=k.rb.angvel(),l=k.rb.linvel(),go=l.x*f[0]+l.z*f[2],goal=-ctl.s*1.5*clip(go/3,-1,1)
   if(abs(go)>.4)k.rb.setAngvel({x:w.x,y:w.y+(goal-w.y)*min(1,dt*3.5),z:w.z},true)
   // Pulling up at speed raises the nose for take-off.
   if(ctl.u&&go>5&&f[1]<.22){let x=qRot(qMul([r.x,r.y,r.z,r.w],q.o||qId),X),v=k.rb.angvel(),g=(.24-f[1])*4;k.rb.setAngvel(vec(add(arr(v),mul(x,(g-dot(arr(v),x))*min(1,dt*6)))),true)}
   return
  }
  ctl.fly=true
  let r=k.rb.rotation(),rq=[r.x,r.y,r.z,r.w],o=qMul(rq,q.o||qId),up=qRot(o,Y),f=qRot(o,[0,0,-1]),right=qRot(o,X),w=arr(k.rb.angvel())
  let flat=unit([f[0],0,f[2]]),speed=norm(arr(k.rb.linvel())),pitch=ctl.u*.22*clip((speed-7)/6,0,1)+(speed>5?.04:0)-(speed<5?ctl.f*.3:0),want=unit(add(add(Y,mul(flat,-pitch)),mul([right[0],0,right[2]],ctl.s*.3))),e=cross(up,want)
  let goal=add(mul(e,4),mul(Y,-ctl.s*.9)),g=min(1,dt*24)
  k.rb.setAngvel(vec(add(w,mul(sub(goal,w),g))),true)
  // Hold the course: sideways slip fades, as with a tail fin.
  let l=arr(k.rb.linvel()),slip=dot(l,[right[0],0,right[2]]),air_=S.air(t.y)/3.2;k.rb.setLinvel(vec(sub(l,mul([right[0],0,right[2]],slip*min(1,dt*1.2*air_)))),true)
 }
 function tick(dt){
  netClock+=dt;let net=netClock>=.1
  for(let b of bodies.values()){
   if(!b.rb)continue
   if(b.devs&&!b.mob){
    if(net)electric(b,netClock)
    let on_=ctl.b===b||b.joints.some(j=>{let q=b.pieces[j.dev];return q.m!==BEARING&&((q.mo||0)===0||q.mo===7)&&(q.m===ENGINE?q.T>S.warmth()+40:q.pw>0||q.mo===7)})
    if(on_||b.isle.some(k=>!k.rb.isSleeping()))turning(b,dt)
    thrust(b,dt)
   }
   for(let k of b.isle)if(!k.fixed&&!k.rb.isSleeping())fluids(b,k,dt)
  }
  if(ctl.b?.rb){steady(ctl.b,dt);paddle(ctl.b,dt)}
  if(net)netClock=0
 }
 // Anything afloat can be paddled from its seat, slowly.
 const afloat=(b,i)=>{let s=spotOf(b,i);return s[1]<1.6&&land.height(s[0],s[2])<-.15}
 function paddle(b,dt){
  if(!ctl.f&&!ctl.s||!afloat(b,ctl.i))return
  let q=b.pieces[ctl.i],k=poseOf(b,ctl.i),r=k.rb.rotation(),o=qMul([r.x,r.y,r.z,r.w],q.o||qId),f=qRot(o,[0,0,-1]),l=k.rb.linvel(),v=l.x*f[0]+l.z*f[2],F=ctl.f*clip(2.6-v*Math.sign(ctl.f||1),0,1)*min(b.mass*2.4,900)*dt
  k.rb.applyImpulse({x:f[0]*F,y:0,z:f[2]*F},true)
  let w=k.rb.angvel();k.rb.setAngvel({x:w.x,y:w.y+(-ctl.s*.8-w.y)*min(1,dt*1.6),z:w.z},true)
 }
 // Why a vehicle will not go, in the player's words.
 function trouble(b){
  if(ctl.b===b&&afloat(b,ctl.i))return ''
  if(b.pieces.some(q=>q.m===ROCKET&&(q.mo||0)!==6)&&(rules.creative||b.pieces.some(q=>q.m===ROCKET&&q.e>0)))return ''
  let turn=b.joints.map(j=>b.pieces[j.dev]),mot=b.pieces.filter(q=>q.m===MOTOR&&q.mo!==7),eng=b.pieces.filter(q=>q.m===ENGINE),slime=b.slimes.length
  if(b.isle.some(k=>k.fixed))return '地面に固定されています。「切り離す」で外してください'
  if(!mot.length&&!eng.length)return slime||b.pieces.some(q=>q.m===CORE)?'':b.pieces.some(q=>q.m===ROCKET)?'ロケットの燃料がありません。'+matterList[8].name+'を持って叩くと補給できます':'動力がありません。モーターか熱エンジンを付けてください'
  if(!turn.some(q=>q.m!==BEARING))return 'オレンジの面に車輪が付いていません'
  if(mot.length&&!mot.some(q=>q.pw>0)&&!eng.length)return b.pieces.some(q=>q.m===BATTERY||q.m===SOLAR)?(b.pieces.some(q=>q.m===BATTERY&&q.e>0)?'モーターまで電気が届いていません。鉄でつないでください':'電気が切れています。太陽電池で充電してください'):'モーターに電気がありません。バッテリーを鉄でつないでください'
  if(eng.length&&!mot.some(q=>q.pw>0)&&!eng.some(q=>(q.T||0)>S.warmth()+60))return 'エンジンが冷えています。たき火のそばで熱してください'
  return ''
 }
 // Figures for the driver.
 function gauge(b){
  let g={e:0,cap:0,fuel:0,rockets:0,heat:0,engines:0}
  for(let q of b.pieces){if(q.m===BATTERY){g.e+=q.e||0;g.cap+=devFull[BATTERY]}if(q.m===ROCKET){g.fuel+=q.e||0;g.rockets++}if(q.m===ENGINE){g.engines++;g.heat=max(g.heat,q.T||0)}}
  return g
 }
 return {tick,ctl,trouble,gauge,wire,electric}
}

// Horizontal sections of dry cells cut holes in the rendered water plane.
// Use the flood solve's own grid, including separate watertight compartments.
function drySections(sim,emit){
 for(let b of sim.bodies.values())for(let k of b.isle||[]){
  let g=k.hull
  if(!g?.volume)continue
  let q=qMul(k.q,g.frame),up=qRot(qInv(q),Y),v=up.map(abs)
  for(let {p,d,i} of g.cells){
   if(g.wet[i])continue
   let y=k.p[1]+dot(p,up)
   if(abs(y)>dot(d,v)*.5+1e-7)continue
   let points=[],center=add(k.p,qRot(q,p))
   for(let a=0;a<3;a++){
    if(v[a]<1e-7)continue
    let u=(a+1)%3,t=(a+2)%3
    for(let j=-1;j<=1;j+=2)for(let l=-1;l<=1;l+=2){
     let r=[0,0,0];r[u]=j*d[u]/2;r[t]=l*d[t]/2;r[a]=-(y+dot(r,up))/up[a]
     if(abs(r[a])<=d[a]/2+1e-7)points.push(add(center,qRot(q,r)))
    }
   }
   if(points.length<3)continue
   let mid=mean(points)
   points.sort((a,b)=>Math.atan2(a[2]-mid[2],a[0]-mid[0])-Math.atan2(b[2]-mid[2],b[0]-mid[0]))
   emit(points)
  }
 }
}
