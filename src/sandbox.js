// The sandbox: physics world, the player, things held in the hand, cutting and joining, saving.
// R is Rapier. Positions are kept in world metres (doubles); the physics runs around a moving origin `o`.
const REACH=4.2,EYE=1.62,HISTORY=12
function sandbox(R,options={}){
 const saved=options.saved||{},meta=saved.meta||{},records=new Map(Object.entries(saved.chunks||{}))
 const land=terra(meta.seed??options.seed??1),world=new R.World({x:0,y:-9.81,z:0})
 const on=options.event||(()=>{}),{floor}=Math
 world.timestep=1/60
 const o=[0,0,0],bodies=new Map(),owner=new Map(),chunks=new Map(),wilds=new Map(),dirty=new Set(),unsaved=new Set(),liveIn=new Set()
 let nextId=meta.next||1,time=0,rest=0,swing=null,history=[],aim=null
 const me={p:meta.p||[0,land.height(0,0),0],yaw:meta.yaw||0,pitch:meta.pitch??-.1,vy:0,ground:true,wet:false,speed:0}
 const hand={b:null,grip:O,stats:null},mode={join:false,cut:0,turn:qId,snap:true}
 const book=(meta.book||[]).slice(),done=meta.done||{}
 const ck=(x,z)=>floor(x/CHUNK)+','+floor(z/CHUNK)
 const record=k=>{if(!records.has(k))records.set(k,{gone:[],b:[]});return records.get(k)}
 const touch=k=>{dirty.add(k);unsaved.add(k)}
 const inScene=p=>({x:p[0]-o[0],y:p[1],z:p[2]-o[2]}),quat=q=>({x:q[0],y:q[1],z:q[2],w:q[3]})

 // ---- physics bodies
 const PLAYER=1,SOLID=2,LEAVES=4,groups=(member,filter)=>(member<<16)|filter
 function embody(b,still){
  let d=(b.fixed||still?R.RigidBodyDesc.fixed():R.RigidBodyDesc.dynamic()),t=inScene(b.p)
  b.rb=world.createRigidBody(d.setTranslation(t.x,t.y,t.z).setRotation(quat(b.q)).setLinearDamping(.06).setAngularDamping(.35).setCcdEnabled(b.mass<60))
  b.pieces.forEach((q,i)=>{
   let pts=[];for(let {p} of q.f)for(let v of p)pts.push(...v)
   let c=R.ColliderDesc.convexHull(new Float32Array(pts))
   if(!c)return
   let leaf=q.m===LEAF
   c.setDensity(matterList[q.m].rho).setFriction(leaf?.9:.75).setRestitution(.05).setCollisionGroups(groups(leaf?LEAVES:SOLID,leaf?SOLID:PLAYER|SOLID|LEAVES))
   owner.set(world.createCollider(c,b.rb).handle,[b,i])
  })
  b.v=O
 }
 function disembody(b){
  if(!b.rb)return
  for(let i=0;i<b.rb.numColliders();i++)owner.delete(b.rb.collider(i).handle)
  world.removeRigidBody(b.rb);b.rb=null
 }
 function read(b){
  if(!b.rb)return b
  let t=b.rb.translation(),q=b.rb.rotation()
  b.p=[t.x+o[0],t.y,t.z+o[2]];b.q=[q.x,q.y,q.z,q.w]
  return b
 }
 function place(b,velocity=O){
  b.id=b.id||nextId++
  bodies.set(b.id,b);embody(b)
  if(!b.fixed&&norm(velocity))b.rb.setLinvel({x:velocity[0],y:velocity[1],z:velocity[2]},true)
  return b
 }
 function remove(b){disembody(b);bodies.delete(b.id)}

 // ---- chunks: terrain and untouched objects appear around the player, changed ones are stored
 function wildOf(k){
  if(!wilds.has(k)){
   let [x,z]=k.split(',').map(Number)
   wilds.set(k,land.objects(x,z).map(w=>({w,b:null})))
   if(wilds.size>260)for(let j of wilds.keys()){if(!chunks.has(j)&&j!==k){wilds.delete(j);break}}
  }
  let gone=records.get(k)?.gone||[]
  return wilds.get(k).filter(e=>!gone.includes(e.w.id))
 }
 const form=e=>e.b||(e.b=land.make(e.w))
 // Everything standing in a chunk that is not live: for drawing far away.
 function scenery(k){
  let stored=chunks.has(k)?[]:(records.get(k)?.b||[]).map(unpackBody)
  return wildOf(k).map(form).concat(stored)
 }
 function openChunk(k){
  let [cx,cz]=k.split(',').map(Number),n=16,h=new Float32Array((n+1)*(n+1))
  for(let i=0;i<=n;i++)for(let j=0;j<=n;j++)h[i+j*(n+1)]=land.height(cx*CHUNK+j*2,cz*CHUNK+i*2)
  let t=inScene([(cx+.5)*CHUNK,0,(cz+.5)*CHUNK]),ground=world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(t.x,0,t.z))
  world.createCollider(R.ColliderDesc.heightfield(n,n,h,{x:CHUNK,y:1,z:CHUNK}).setFriction(.9).setCollisionGroups(groups(SOLID,PLAYER|SOLID|LEAVES)),ground)
  let c={ground,wild:[]};chunks.set(k,c)
  for(let e of wildOf(k)){let b=form(e);b.wild=[k,e.w.id];embody(b,true);c.wild.push(b)}
  let r=records.get(k)
  if(r&&r.b.length){for(let s of r.b)place(unpackBody(s));r.b=[];dirty.add(k);liveIn.add(k)}
 }
 function closeChunk(k){
  let c=chunks.get(k);chunks.delete(k)
  world.removeRigidBody(c.ground);c.wild.forEach(disembody)
  for(let b of [...bodies.values()])if(ck(...flat(read(b).p))===k){record(k).b.push(packBody(b));remove(b);touch(k)}
 }
 const flat=p=>[p[0],p[2]]
 let lastChunk=''
 function stream(all){
  let k=ck(me.p[0],me.p[2])
  if(k===lastChunk&&!all&&chunks.size===9)return
  lastChunk=k
  let [cx,cz]=k.split(',').map(Number),want=new Set()
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)want.add((cx+i)+','+(cz+j))
  for(let j of [...chunks.keys()])if(!want.has(j)){
   let [x,z]=j.split(',').map(Number)
   if(max(abs(x-cx),abs(z-cz))>2||chunks.size>14)closeChunk(j)
  }
  if(!chunks.has(k))openChunk(k)
  for(let j of want)if(!chunks.has(j)){openChunk(j);if(!all)break}
  // Things that rolled beyond the loaded ground go back to storage.
  for(let b of [...bodies.values()]){let j=ck(...flat(read(b).p));if(!chunks.has(j)){record(j).b.push(packBody(b));remove(b);touch(j)}}
  if(max(abs(me.p[0]-o[0]),abs(me.p[2]-o[2]))>1100)rebase()
 }
 // Keep the numbers the physics works with small, however far the player goes.
 function rebase(){
  let n=[round(me.p[0]/1024)*1024,0,round(me.p[2]/1024)*1024],dx=o[0]-n[0],dz=o[2]-n[2]
  world.forEachRigidBody(b=>{let t=b.translation();b.setTranslation({x:t.x+dx,y:t.y,z:t.z+dz},false)})
  o[0]=n[0];o[2]=n[2]
 }
 {let t=inScene([-15,land.height(-15,-24),-24]);world.createCollider(R.ColliderDesc.cylinder(4.5,.5).setTranslation(t.x,t.y+4.3,t.z).setCollisionGroups(groups(SOLID,PLAYER|SOLID|LEAVES)),world.createRigidBody(R.RigidBodyDesc.fixed()))}
 // Turns an untouched object into a live one.
 function wake(b){
  if(!b.wild)return b
  let [k,id]=b.wild,c=chunks.get(k)
  disembody(b);record(k).gone.push(id);touch(k)
  if(c)c.wild=c.wild.filter(x=>x!==b)
  let n=unpackBody(packBody(b))
  n.id=0;n.from=[k,id]
  return place(n)
 }

 // ---- player
 const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
 const capsule=world.createCollider(R.ColliderDesc.capsule(.55,.3).setCollisionGroups(groups(PLAYER,SOLID)),body)
 const walker=world.createCharacterController(.03)
 walker.enableAutostep(.4,.15,true);walker.enableSnapToGround(.35);walker.setMaxSlopeClimbAngle(52*rad);walker.setMinSlopeSlideAngle(60*rad)
 walker.setApplyImpulsesToDynamicBodies(true);walker.setCharacterMass(60)
 const putMe=()=>{let t=inScene(me.p);body.setTranslation({x:t.x,y:t.y+.87,z:t.z},true)}
 const eye=()=>[me.p[0],me.p[1]+EYE,me.p[2]]
 const forward=(yaw=me.yaw,pitch=me.pitch)=>[sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)]
 function walk(dt,input){
  let x=(input.right||0)-(input.left||0),z=(input.up||0)-(input.down||0),k=hypot(x,z)
  if(k>1){x/=k;z/=k}
  let load=hand.b?clip(1-(hand.b.mass-8)/160,.45,1):1,wet=me.p[1]<-.75,v=(input.run?7.2:4.6)*load*(wet?.55:1)
  let dx=(sin(me.yaw)*z+cos(me.yaw)*x)*v*dt,dz=(-cos(me.yaw)*z+sin(me.yaw)*x)*v*dt
  if(wet){me.vy+=((-1.05-me.p[1])*9-me.vy*3)*dt;if(input.jump)me.vy=2.4}
  else{me.vy-=20*dt;if(me.ground&&input.jump){me.vy=6.6;me.ground=false;on('jump')}}
  me.vy=max(me.vy,-40)
  walker.computeColliderMovement(capsule,{x:dx,y:me.vy*dt,z:dz})
  let m=walker.computedMovement(),was=me.ground;me.ground=walker.computedGrounded()
  if(me.ground&&me.vy<0){if(!was&&me.vy<-6)on('land',me.p);me.vy=-1}
  if(me.vy>0&&m.y<me.vy*dt*.2)me.vy=0
  me.p=[me.p[0]+m.x,me.p[1]+m.y,me.p[2]+m.z]
  let g=land.height(me.p[0],me.p[2])
  if(me.p[1]<g-.4){me.p[1]=g+.05;me.vy=0}
  me.speed=hypot(m.x,m.z)/dt;me.wet=wet;putMe()
 }

 // ---- looking at things
 function cast(from,dir,far=REACH){
  let ray=new R.Ray(inScene(from),{x:dir[0],y:dir[1],z:dir[2]})
  let hit=world.castRayAndGetNormal(ray,far,true,undefined,groups(PLAYER|SOLID,SOLID|LEAVES),undefined,body)
  if(!hit)return null
  let t=hit.timeOfImpact??hit.toi,own=owner.get(hit.collider.handle)
  return {t,p:add(from,mul(dir,t)),n:[hit.normal.x,hit.normal.y,hit.normal.z],b:own?.[0]||null,i:own?own[1]:-1}
 }
 const toLocal=(b,p)=>qRot(qInv(b.q),sub(p,b.p))
 function target(dir=forward()){
  let far=REACH+(hand.stats?min(1,hand.stats.reach*.6):0),h=cast(eye(),dir,far)
  if(!h||!h.b)return h
  read(h.b)
  h.view=qRot(qInv(h.b.q),dir);h.local=toLocal(h.b,h.p);h.piece=h.b.pieces[h.i]
  return h
 }
 // Where a blow would go through, and how much is left to do.
 function plan(h){
  let q=h?.piece
  if(!q||q.m===LEAF)return null
  let kept=q.at&&q.at.mode===mode.cut&&norm(sub(q.at.p,h.local))<.22
  let plane=kept?q.at:cutPlane(h.b,h.i,h.local,h.view,mode.cut)
  return plane&&{plane,need:cutNeed(q.m,plane),got:kept?q.d||0:0,kept}
 }

 // ---- hands
 function hold(b,grip){
  hand.b=b;hand.grip=grip;hand.stats=toolStats(b,grip);mode.join=false;mode.turn=qId;swing=null
  let kinds=new Set(b.pieces.map(q=>q.m));on('grab',{b,axe:kinds.has(0)&&(kinds.has(1)||kinds.has(2)||kinds.has(4))&&hand.stats.lever>.2})
 }
 function grab(dir){
  if(hand.b)return
  let h=target(dir)
  if(!h?.b)return say('近づいて、物に照準を合わせてください')
  if(h.b.fixed)return say(h.b.pieces.length>1&&h.b.pieces.some(q=>q.m===LEAF)?'根が張っています。先に切ってください':'地面に固定されています。「切り離す」で外せます')
  if(h.b.mass>LIFT)return say('重すぎます（'+round(h.b.mass)+' kg）。割って小さくしましょう')
  let b=wake(h.b);read(b);let grip=toLocal(b,h.p)
  remove(b);grip=mul(grip,.97);hold(b,grip)
  return true
 }
 const say=t=>{on('say',t)}
 const release=()=>{let b=hand.b;hand.b=null;hand.stats=null;mode.join=false;swing=null;return b}
 // Pose for setting the held thing against whatever the crosshair is on.
 function pose(){
  if(!hand.b)return null
  let h=target(),dir=forward()
  if(!h){
   let d=add(eye(),mul([sin(me.yaw),0,-cos(me.yaw)],1.5)),low=spanOf(hand.b.pieces.length?hand.b.pieces.flatMap(q=>q.f):[],Y)[0]
   let q=qMul(qAxis(Y,-me.yaw),mode.turn),e=spanOf(hand.b.pieces.flatMap(x=>x.f),qRot(qInv(q),Y)),g=cast(add(d,[0,.2,0]),[0,-1,0],6)
   return {free:true,p:[d[0],(g?g.p[1]:me.p[1])-e[0]+.03,d[2]],q,low}
  }
  let n=h.b?h.n:h.n[1]>.75?Y:h.n,frame=h.b&&!h.b.wild?h.b.q:h.b?h.b.q:qAxis(Y,-me.yaw),q=qMul(frame,mode.turn),point=h.p
  if(mode.snap&&h.b)point=snap(h)
  let back=qInv(q),all=hand.b.pieces.flatMap(x=>x.f),e=spanOf(all,qRot(back,n)),t1=perp(n),t2=cross(n,t1),sink=.012
  let c1=spanOf(all,qRot(back,t1)),c2=spanOf(all,qRot(back,t2)),off=add(mul(t1,-(c1[0]+c1[1])/2),mul(t2,-(c2[0]+c2[1])/2))
  return {h,point,n,p:add(add(point,off),mul(n,-e[0]-sink)),q}
 }
 // Pull towards the middle line of the face under the crosshair.
 function snap(h){
  let n=qRot(qInv(h.b.q),h.n),face=null,top=.9
  for(let f of h.piece.f){let m=faceOut(f.p),k=dot(m,n);if(k>top&&abs(dot(n,sub(f.p[0],h.local)))<.02){top=k;face=f.p}}
  if(!face)return h.p
  let c=mean(face),e1=unit(face.reduce((a,p,i)=>{let d=sub(face[(i+1)%face.length],p);return norm(d)>norm(a)?d:a},O)),e2=cross(n,e1),d=sub(h.local,c)
  let half=max(...face.map(p=>abs(dot(sub(p,c),e2)))),long=max(...face.map(p=>abs(dot(sub(p,c),e1)))),a=dot(d,e1),b=dot(d,e2)
  if(abs(b)<max(half*.5,.03))b=0
  if(abs(a)<max(long*.14,.03))a=0
  return add(h.b.p,qRot(h.b.q,add(c,add(mul(e1,a),mul(e2,b)))))
 }
 function join(){
  let s=pose();if(!s)return
  if(s.free)return say('くっつける相手に照準を合わせてください')
  let held=hand.b,before=[],keep={held:packBody(held),grip:hand.grip.slice()}
  if(held.pieces.length+(s.h.b?.pieces.length||0)>160)return say('部品が多すぎます（160個まで）')
  release()
  let made
  if(s.h.b){
   let raw=s.h.b,b=wake(raw);read(b);before.push(snapshot(b));remove(b)
   made=joinBodies(b,s.h.i,held,s.p,s.q,s.point)
  }else{
   let local=qRot(qInv(s.q),sub(s.point,s.p)),best=0,far=Infinity
   held.pieces.forEach((q,i)=>{let d=norm(sub(q.c,local));if(d<far){far=d;best=i}})
   held.p=s.p;held.q=s.q;held.pieces[best].r=1;held.pieces[best].root=local;held.id=0
   made=recenter(held)
  }
  place(made);remember({before,after:[made.id],...keep})
  on('join',{p:s.point,b:made,ground:!s.h.b})
  return made
 }
 function put(throwIt){
  if(!hand.b)return
  let b=hand.b,s=pose(),dir=forward()
  release()
  if(throwIt){
   let q=qMul(qAxis(Y,-me.yaw),qId),v=min(15,sqrt(2*150/(b.mass+1.2)))
   b.p=add(eye(),mul(dir,.75+min(1,longAxis(b.pieces[0].f).size*.5)));b.q=q;place(b,add(mul(dir,v),[0,1.2,0]));on('throw')
  }else{b.p=add(s.p,mul(s.n||Y,.03));b.q=s.q;place(b);on('put')}
 }
 function detach(dir){
  let h=target(dir)
  if(!h?.b)return say('切り離す部品に照準を合わせてください')
  if(h.b.pieces.length<2&&!h.b.pieces[0].r)return say('この物は1つの部品です')
  if(h.b.wild&&h.b.fixed)return say('生えている木は、打って切ってください')
  let b=wake(h.b);read(b);let before=[snapshot(b)]
  remove(b)
  let parts=detachPiece(b,h.i).map(x=>place(x))
  remember({before,after:parts.map(x=>x.id)});on('detach',{p:h.p})
 }
 function turn(axis,steps=1){
  // Turn about the axis nearest to the player's own left-right or up-down.
  let s=pose();if(!s)return
  let frame=qMul(s.q,qInv(mode.turn)),want=axis==='x'?[cos(me.yaw),0,sin(me.yaw)]:axis==='z'?[sin(me.yaw),0,-cos(me.yaw)]:Y,l=qRot(qInv(frame),want),k=[0,1,2].reduce((a,i)=>abs(l[i])>abs(l[a])?i:a,0)
  let n=[X,Y,Z][k];mode.turn=qNorm(qMul(qAxis(mul(n,Math.sign(l[k])),steps*PI/4),mode.turn))
 }

 // ---- swinging and breaking
 function strike(){
  if(!hand.b||swing||mode.join)return
  swing={t:0,time:hand.stats.time,hit:false};on('swing')
 }
 function land_(){
  let h=target()
  if(!h){return}
  if(!h.b)return on('thud',{p:h.p,n:h.n,m:-1})
  let tool=hand.stats,q=h.piece
  if(q.m===LEAF){
   let b=wake(h.b);read(b);let before=[snapshot(b)];remove(b)
   let parts=components(b,new Set([h.i])).map(x=>place(x))
   remember({before,after:parts.map(x=>x.id)});return on('leaf',{p:h.p})
  }
  let job=plan(h)
  if(!job){on('thud',{p:h.p,n:h.n,m:q.m});return say('これ以上は小さく割れません')}
  let b=wake(h.b);read(b);q=b.pieces[h.i]
  let force=tool.power*bite(tool,q.m);q.at={...job.plane,mode:mode.cut};q.d=job.got+force
  on('hit',{p:h.p,n:h.n,m:q.m,weak:bite(tool,q.m)<.5,left:max(0,1-q.d/job.need)})
  wearTool(tool,q.m)
  if(q.d>=job.need){
   let before=[snapshot(b)],v=b.rb.linvel();remove(b)
   let parts=splitPiece(b,h.i,job.plane)
   if(!parts){place(b);return}
   let n=qRot(b.q,job.plane.n),dir=forward(),centre=h.p
   for(let x of parts){
    place(x,[v.x,v.y,v.z])
    if(!x.fixed){
     let side=Math.sign(dot(sub(x.p,centre),n))||1,tall=x.mass>25,k=x.mass*(tall?.35:.8)
     let push=add(mul(n,side*k*(tall?.3:1)),[dir[0]*k,0,dir[2]*k])
     x.rb.applyImpulse({x:push[0],y:push[1],z:push[2]},true)
     if(tall)x.rb.applyTorqueImpulse({x:dir[2]*x.mass*.8,y:0,z:-dir[0]*x.mass*.8},true)
    }
   }
   remember({before,after:parts.map(x=>x.id)});on('split',{p:h.p,m:q.m,tree:b.pieces.some(y=>y.m===LEAF)&&b.fixed})
  }else if(!b.fixed)b.rb.applyImpulse({x:forward()[0]*min(3,b.mass*.2),y:0,z:forward()[2]*min(3,b.mass*.2)},true)
 }
 function wearTool(tool,m){
  let q=hand.b.pieces[tool.piece]
  q.w=(q.w||0)+tool.E*matterList[m].hard*(1+max(0,tool.sharp-1.6)*2)/max(.3,matterList[q.m].hard)
  if(q.w<wearLimit(q))return
  let b=hand.b,rest_=components(b,new Set([tool.piece]))
  on('worn',{m:q.m});history=[]
  if(!rest_.length)return void release()
  let main=rest_.sort((a,c)=>c.mass-a.mass)[0];release();main.id=0;hold(main,mul(longAxis(main.pieces[0].f).axis,-spanOf(main.pieces[0].f,longAxis(main.pieces[0].f).axis)[1]*.7))
 }
 // A hard landing opens the weakest joint of a dynamic body.
 function shocks(){
  for(let b of [...bodies.values()]){
   if(!b.rb||b.fixed||b.rb.isSleeping())continue
   let l=b.rb.linvel(),v=[l.x,l.y,l.z],jolt=norm(sub(v,b.v));b.v=v
   if(jolt<7.5||b.links.length<1||b.fresh>time)continue
   let k=b.links.reduce((a,x,i)=>{let s=min(b.pieces[x.a].mass,b.pieces[x.b].mass);return s>a[1]?[i,s]:a},[-1,-1])[0]
   if(b.pieces[b.links[k].b].m===LEAF||b.pieces[b.links[k].a].m===LEAF)continue
   read(b);remove(b);b.links.splice(k,1)
   for(let x of components(b)){x.fresh=time+.5;place(x,v)}
   history=[];on('snap',{p:b.p})
  }
 }
 function float(dt){
  for(let b of bodies.values()){
   if(!b.rb||b.fixed||b.rb.isSleeping())continue
   let t=b.rb.translation()
   if(t.y>3)continue
   let q=b.rb.rotation(),r=[q.x,q.y,q.z,q.w],wet=0
   for(let x of b.pieces){
    let c=qRot(r,x.c),size=max(.05,x.V**(1/3)),y=c[1]+t.y,deep=clip(.5-y/size,0,1)
    if(!deep||land.height(c[0]+t.x+o[0],c[2]+t.z+o[2])>0)continue
    let f=1000*9.81*x.V*deep*dt;wet+=deep*x.V
    b.rb.applyImpulseAtPoint({x:0,y:x.m===LEAF?f*.02:f,z:0},{x:c[0]+t.x,y,z:c[2]+t.z},false)
   }
   if(wet){let k=exp(-dt*1.8),v=b.rb.linvel(),w=b.rb.angvel();b.rb.setLinvel({x:v.x*k,y:v.y*k,z:v.z*k},false);b.rb.setAngvel({x:w.x*k,y:w.y*k,z:w.z*k},false)}
  }
 }

 // ---- one step back
 const snapshot=b=>({s:packBody(b),from:b.from,d:b.pieces.map(q=>[q.d||0,q.at])})
 function remember(e){history.push(e);if(history.length>HISTORY)history.shift()}
 function undo(){
  let e=history[history.length-1]
  if(!e)return say('戻せる作業がありません')
  let used=e.after.filter(id=>!bodies.has(id)&&hand.b?.id!==id)
  if(used.length){history.pop();return say('その物は遠くにあるか形が変わったため、戻せません')}
  if(e.held&&hand.b&&!e.after.includes(hand.b.id))return say('先に、手に持っている物を置いてください')
  history.pop()
  if(hand.b&&e.after.includes(hand.b.id))release()
  for(let id of e.after)if(bodies.has(id))remove(bodies.get(id))
  for(let x of e.before){let b=unpackBody(x.s);b.from=x.from;place(b)}
  if(e.held)hold(unpackBody(e.held),e.grip)
  on('undo')
 }

 // ---- blueprints: rebuilt from loose material lying near by
 function register(name){
  if(!hand.b)return say('登録したい物を手に持ってください')
  if(book.length>=24)return say('設計図は24枚までです')
  let s=packBody(hand.b);book.push({name:name||'設計図 '+(book.length+1),s,need:recipe(hand.b),mass:hand.b.mass,parts:hand.b.pieces.length,grip:hand.grip.map(milli)})
  on('book');return book[book.length-1]
 }
 // Only plain, single-piece things are used up, so nothing the player built is taken apart.
 function supplies(){
  let near=[]
  for(let b of bodies.values())if(!b.fixed&&b.pieces.length===1&&norm(sub(read(b).p,me.p))<9)near.push(b)
  for(let c of chunks.values())for(let b of c.wild)if(!b.fixed&&b.pieces.length===1&&norm(sub(b.p,me.p))<9)near.push(b)
  return near
 }
 function stock(){let r={};for(let b of supplies())r[b.pieces[0].m]=(r[b.pieces[0].m]||0)+b.pieces[0].V;return r}
 // Cuts a one-piece body down to the given volume, keeping its shape on one side.
 function trim(b,V){
  let f=b.pieces[0].f,n=longAxis(f).axis,[lo,hi]=spanOf(f,n),best=f
  for(let i=0;i<18;i++){let h=(lo+hi)/2,k=carve(f,n,h);if(k){best=k;solid(k).V>V?hi=h:lo=h}else lo=h}
  return makeBody([{...b.pieces[0],f:best,at:null,d:0}],[],b.p,b.q)
 }
 function build(i){
  let plan_=book[i],have=stock()
  if(hand.b)return say('先に、手に持っている物を置いてください')
  for(let m in plan_.need)if((have[m]||0)<plan_.need[m]*.999)return say('近くの'+matterList[m].name+'が足りません')
  let pool=supplies().sort((a,b)=>a.mass-b.mass)
  for(let m in plan_.need){
   let left=plan_.need[m]
   for(let b of pool.filter(b=>b.pieces[0].m==m)){
    if(left<=1e-9)break
    let V=b.pieces[0].V,used=min(V,left);left-=used
    let live=wake(b);read(live);remove(live)
    if(V-used>4e-5){place(trim(live,V-used))}
   }
  }
  history=[]
  let b=unpackBody(structuredClone(plan_.s));b.id=0
  if(b.mass<=LIFT){hold(b,plan_.grip)}
  else{let e=spanOf(b.pieces.flatMap(q=>q.f),qRot(qInv(b.q),Y)),x=me.p[0]+sin(me.yaw)*3,z=me.p[2]-cos(me.yaw)*3;b.p=[x,land.height(x,z)-e[0]+.05,z];for(let q of b.pieces)q.r=0;b.fixed=false;place(b)}
  on('built')
 }

 // ---- time
 function tick(dt,input){
  walk(dt,input);float(dt);world.step();shocks()
 }
 function step(dt,input={}){
  stream();time+=dt;rest=min(rest+dt,.05)
  while(rest>=1/60){tick(1/60,input);rest-=1/60;if(input.jump)input={...input,jump:0}}
  if(swing){
   swing.t+=dt
   if(!swing.hit&&swing.t>=swing.time*.5){swing.hit=true;land_()}
   if(swing&&swing.t>=swing.time){swing=null}
  }
  for(let b of bodies.values())if(b.rb&&!b.rb.isSleeping())read(b)
  aim=target()
 }
 // Everything that has to be written since the last save.
 function pack(){
  let now=new Map()
  for(let b of bodies.values()){let k=ck(...flat(read(b).p));if(!now.has(k))now.set(k,[]);now.get(k).push(packBody(b))}
  let keys=new Set([...unsaved,...liveIn,...now.keys()]),out={}
  for(let k of keys){let r=records.get(k)||{gone:[],b:[]};out[k]={gone:r.gone,b:r.b.concat(now.get(k)||[])}}
  unsaved.clear();liveIn.clear();for(let k of now.keys())liveIn.add(k)
  return {chunks:out,meta:{version:1,seed:land.seed,next:nextId,p:me.p.map(milli),yaw:me.yaw,pitch:me.pitch,hand:hand.b?{s:packBody(hand.b),grip:hand.grip}:null,book,done}}
 }
 stream(true);putMe();world.step()
 if(meta.hand)hold(unpackBody(meta.hand.s),meta.hand.grip)
 aim=target()
 return {land,me,hand,mode,book,done,bodies,chunks,dirty,origin:o,step,grab,put,join,detach,turn,strike,undo,register,build,stock,pose,target,plan,pack,scenery,eye,forward,ck,
  aim:()=>aim,swing:()=>swing,history:()=>history.length,time:()=>time,physics:world,warp(p){me.p=p;me.vy=0;stream(true);putMe();world.step()}}
}
