// The sandbox: physics world, the player, things held in the hand, cutting and joining, saving.
// R is Rapier. Positions are kept in world metres (doubles); the physics runs around a moving origin `o`.
const REACH=4.2,EYE=1.62,HISTORY=12
// A ready-cut piece of any material in a chosen form.
function stockPiece(m,kind){
 if(isDev(m))return makeDevice(m)
 return {m,f:{block:()=>block(.32,.32,.32),sheet:()=>block(1,.012,1),plate:()=>block(1.6,.08,.7),beam:()=>block(.14,1.8,.14),wheel:()=>prism(16,.36,.36,.16),wing:()=>block(3,.05,.8),big:()=>block(.9,.9,.9)}[kind]()}
}
function sandbox(R,options={}){
 const saved=options.saved||{},meta=saved.meta||{},records=new Map(Object.entries(saved.chunks||{}))
 const land=terra(meta.seed??options.seed??1),world=new R.World({x:0,y:-9.81,z:0})
 const on=options.event||(()=>{}),{floor}=Math
 world.timestep=1/60
 const o=[0,0,0],bodies=new Map(),owner=new Map(),chunks=new Map(),wilds=new Map(),dirty=new Set(),unsaved=new Set(),liveIn=new Set()
 let nextId=meta.next||1,time=0,rest=0,swing=null,history=[],aim=null
 const me={p:meta.p||[0,land.height(0,0),0],yaw:meta.yaw||0,pitch:meta.pitch??-.1,vy:0,ground:true,wet:false,speed:0,hp:meta.hp??100,hurt:-9,ride:null}
 const hand={b:null,grip:O,stats:null},mode={join:false,cut:0,turn:qId,snap:true}
 const book=(meta.book||[]).slice(),done=meta.done||{},found=new Set(meta.found||[]),rules={creative:!!meta.creative,peace:!!meta.peace}
 let clock=meta.clock??80
 const ck=(x,z)=>floor(x/CHUNK)+','+floor(z/CHUNK)
 const record=k=>{if(!records.has(k))records.set(k,{gone:[],b:[]});return records.get(k)}
 const touch=k=>{dirty.add(k);unsaved.add(k)}
 const inScene=p=>({x:p[0]-o[0],y:p[1],z:p[2]-o[2]}),quat=q=>({x:q[0],y:q[1],z:q[2],w:q[3]})

 // ---- physics bodies
 const PLAYER=1,SOLID=2,LEAVES=4,groups=(member,filter)=>(member<<16)|filter
 function embody(b,still){
  let is=b.pieces.length>1?islands(b):{of:[0],groups:[[0]],hinges:[]},t=inScene(b.p)
  b.of=is.of
  b.isle=is.groups.map((list,k)=>{
   let fixed=!!still||list.some(i=>b.pieces[i].r),m=list.reduce((a,i)=>a+b.pieces[i].mass,0),d=fixed?R.RigidBodyDesc.fixed():R.RigidBodyDesc.dynamic()
   let rb=world.createRigidBody(d.setTranslation(t.x,t.y,t.z).setRotation(quat(b.q)).setLinearDamping(.02).setAngularDamping(is.groups.length>1?.08:.35).setCcdEnabled(m<60&&!still))
   for(let i of list){
    let q=b.pieces[i],pts=[];for(let {p} of q.f)for(let v of p)pts.push(...v)
    let disc=!still&&q.m!==LEAF&&roundOf(q),c=disc?R.ColliderDesc.cylinder(disc.h/2,disc.r):R.ColliderDesc.convexHull(new Float32Array(pts))
    if(!c)continue
    if(disc){let u=perp(disc.axis);c.setTranslation(...disc.c).setRotation(quat(qBasis(u,disc.axis,cross(u,disc.axis))))}
    let soft=q.m===LEAF
    c.setDensity(matterList[q.m].rho).setFriction(soft?.9:isSlime(q.m)?.3:.8).setRestitution(isSlime(q.m)?.3:.04).setCollisionGroups(groups(soft?LEAVES:SOLID,soft?SOLID:PLAYER|SOLID|LEAVES))
    if(is.groups.length>1)c.setActiveHooks(R.ActiveHooks.FILTER_CONTACT_PAIRS)
    owner.set(world.createCollider(c,rb).handle,[b,i])
   }
if(is.groups.length>1)rb.setAdditionalSolverIterations(10);   if(b.mob&&list.length===b.pieces.length)rb.lockRotations(true,true)
   return {rb,p:b.p,q:b.q,list,fixed,m,v:O}
  })
  b.joints=still?[]:is.hinges.map(h=>{
   let A=b.isle[is.of[h.dev]],B=b.isle[is.of[h.other]],a={x:h.p[0],y:h.p[1],z:h.p[2]},j=world.createImpulseJoint(R.JointData.revolute(a,a,{x:h.axis[0],y:h.axis[1],z:h.axis[2]}),A.rb,B.rb,true)
   j.setContactsEnabled(false)
   return {...h,joint:j,A,B,I:spinInertia(b,B.list,h.p,h.axis),w:0}
  })
  b.rb=b.isle[0].rb;b.slimes=b.pieces.map((q,i)=>slimeAlive(q)?i:-1).filter(i=>i>=0)
  b.live=b.isle.some(k=>!k.fixed);b.devs=b.pieces.some(q=>isDev(q.m))
 }
 // Parts of one construct pass through each other, so wheels and propellers never jam against their own mounts.
 const hooks={filterContactPair:(c1,c2)=>{let a=owner.get(c1),b=owner.get(c2);return a&&b&&a[0]===b[0]?null:R.SolverFlags.COMPUTE_IMPULSE},filterIntersectionPair:()=>true}
 const quiet=new R.EventQueue(true)
 function disembody(b){
  if(!b.rb)return
  for(let k of b.isle){for(let i=0;i<k.rb.numColliders();i++)owner.delete(k.rb.collider(i).handle);world.removeRigidBody(k.rb)}
  b.rb=null;b.isle=null;b.joints=[]
 }
 function read(b){
  if(!b.rb)return b
  for(let k of b.isle){let t=k.rb.translation(),q=k.rb.rotation();k.p=[t.x+o[0],t.y,t.z+o[2]];k.q=[q.x,q.y,q.z,q.w]}
  b.p=b.isle[0].p;b.q=b.isle[0].q
  return b
 }
 // Where piece i of a body is now: pose of the rigid island that carries it.
 const poseOf=(b,i)=>b.isle?b.isle[b.of[i]]:b
 const spotOf=(b,i)=>{let k=poseOf(b,i);return add(k.p,qRot(k.q,b.pieces[i].c))}
 // A copy with every turning part frozen where it stands, ready to be edited or stored.
 function baked(b){
  let c={...b,pieces:b.pieces.map(q=>({...q})),links:b.links.map(l=>({...l})),rb:null,isle:null,joints:null}
  if(!b.isle||b.isle.length<2)return c
  let inv=qInv(b.q),rel=b.isle.map(k=>[qNorm(qMul(inv,k.q)),qRot(inv,sub(k.p,b.p))])
  b.pieces.forEach((q,i)=>{let k=b.of[i];if(k)movePiece(c.pieces[i],...rel[k])})
  c.links.forEach(l=>{let k=b.of[l.a]===b.of[l.b]||hasHinge(b.pieces[l.a].m)?b.of[l.a]:b.of[l.b];if(k)l.p=add(qRot(rel[k][0],l.p),rel[k][1])})
  return c
 }
 const frozen=b=>packBody(b.isle&&b.isle.length>1?recenter(baked(read(b))):read(b))
 function place(b,velocity=O){
  b.id=b.id||nextId++
  bodies.set(b.id,b);embody(b)
  if(norm(velocity))for(let k of b.isle)if(!k.fixed){k.rb.setLinvel({x:velocity[0],y:velocity[1],z:velocity[2]},true);k.v=velocity}
  return b
 }
 // Takes a live body out of the physics for editing.
 function lift(raw){let b=wake(raw),v=b.rb.linvel();read(b);let c=baked(b);remove(b);c.speed=[v.x,v.y,v.z];return c}
 // Rebuilds a body whose material or shape changed.
 function renew(b){
  if(hand.b===b){let c=bodyMass(b);for(let q of b.pieces)movePiece(q,qId,mul(c,-1));for(let l of b.links)l.p=sub(l.p,c);hand.touch=sub(hand.touch||O,c);{let t=takeHold(b,hand.touch,hand.way||0);hand.grip=t.grip;hand.stats=toolStats(b,t.grip,t.u,t.handle)}b.rev=(b.rev||0)+1;return b}
  let c=lift(b);c.rev=(b.rev||0)+1;recenter(c);return place(c,c.speed)
 }
 function remove(b){disembody(b);bodies.delete(b.id)}

 // ---- chunks: terrain and untouched objects appear around the player, changed ones are stored
 function wildOf(k){
  if(!wilds.has(k)){
   let [x,z]=k.split(',').map(Number)
   wilds.set(k,(options.bare?[]:land.objects(x,z)).map(w=>({w,b:null})))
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
 // Colliders of untouched things are made a few at a time so that crossing into new land does not stutter.
 function finish(k,c,n=1e9){
  while(c.queue.length&&n-->0){let e=c.queue.shift();if(records.get(k)?.gone.includes(e.w.id))continue;let b=form(e);b.wild=[k,e.w.id];b.fumarole=e.w.kind==='fumarole';embody(b,true);c.wild.push(b)}
 }
 function openChunk(k,gentle){
  let [cx,cz]=k.split(',').map(Number),n=16,h=new Float32Array((n+1)*(n+1))
  for(let i=0;i<=n;i++)for(let j=0;j<=n;j++)h[i+j*(n+1)]=land.height(cx*CHUNK+j*2,cz*CHUNK+i*2)
  let t=inScene([(cx+.5)*CHUNK,0,(cz+.5)*CHUNK]),ground=world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(t.x,0,t.z))
  world.createCollider(R.ColliderDesc.heightfield(n,n,h,{x:CHUNK,y:1,z:CHUNK}).setFriction(.9).setCollisionGroups(groups(SOLID,PLAYER|SOLID|LEAVES)),ground)
  let c={ground,wild:[]};chunks.set(k,c)
  c.queue=wildOf(k).slice();if(!gentle)finish(k,c)
  let r=records.get(k)
  if(r&&r.b.length){for(let s of r.b)place(unpackBody(s));r.b=[];dirty.add(k);liveIn.add(k)}
 }
 function closeChunk(k){
  let c=chunks.get(k);chunks.delete(k)
  world.removeRigidBody(c.ground);c.wild.forEach(disembody)
  for(let b of [...bodies.values()])if(ck(...flat(read(b).p))===k)stow(b,k)
 }
 function stow(b,k){
  if(me.ride?.b===b)return
  if(!b.mob){record(k).b.push(frozen(b));touch(k)}
  remove(b)
 }
 const flat=p=>[p[0],p[2]]
 let lastChunk=''
 function stream(all){
  let k=ck(me.p[0],me.p[2])
  if(k===lastChunk&&!all&&chunks.size===9){for(let [j,c] of chunks)if(c.queue.length){finish(j,c,3);break}return}
  lastChunk=k
  let [cx,cz]=k.split(',').map(Number),want=new Set()
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)want.add((cx+i)+','+(cz+j))
  for(let j of [...chunks.keys()])if(!want.has(j)){
   let [x,z]=j.split(',').map(Number)
   if(max(abs(x-cx),abs(z-cz))>2||chunks.size>14)closeChunk(j)
  }
  if(!chunks.has(k))openChunk(k)
  for(let j of want)if(!chunks.has(j)){openChunk(j,!all);if(!all)break}
  for(let [j,c] of chunks)if(c.queue.length){finish(j,c,all?1e9:3);if(!all)break}
  // Things that rolled beyond the loaded ground go back to storage.
  for(let b of [...bodies.values()]){let j=ck(...flat(read(b).p));if(!chunks.has(j))stow(b,j)}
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
  n.id=0;n.from=[k,id];b.now=n
  return place(n)
 }

 // ---- player
 const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
 const capsule=world.createCollider(R.ColliderDesc.capsule(.55,.3).setCollisionGroups(groups(PLAYER,SOLID)),body)
 const walker=world.createCharacterController(.03)
 walker.enableAutostep(.4,.15,true);walker.enableSnapToGround(.35);walker.setMaxSlopeClimbAngle(52*rad);walker.setMinSlopeSlideAngle(60*rad)
 walker.setApplyImpulsesToDynamicBodies(true);walker.setCharacterMass(60)
 const putMe=()=>{let t=inScene(me.p);body.setTranslation({x:t.x,y:t.y+.87,z:t.z},true)}
 const eye=()=>me.ride?rideEye():[me.p[0],me.p[1]+EYE,me.p[2]]
 const gravity=y=>9.81*(1-clip((y-450)/750,0,1)),air=y=>3.2*exp(-max(0,y)/260)
 const forward=(yaw=me.yaw,pitch=me.pitch)=>[sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)]
 function walk(dt,input){
  let x=(input.right||0)-(input.left||0),z=(input.up||0)-(input.down||0),k=hypot(x,z)
  if(k>1){x/=k;z/=k}
  let load=clip(1-((hand.b?hand.b.mass:0)+weigh()*.5-8)/160,.42,1),wet=me.p[1]<-.75&&land.height(me.p[0],me.p[2])<0,v=(input.run?7.2:4.6)*load*(wet?.55:1)
  let dx=(sin(me.yaw)*z+cos(me.yaw)*x)*v*dt,dz=(-cos(me.yaw)*z+sin(me.yaw)*x)*v*dt
  if(wet){me.vy+=((-1.05-me.p[1])*9-me.vy*3)*dt;if(input.jump)me.vy=2.4}
  else if(rules.creative&&input.jump){me.vy=min(9,me.vy+40*dt);me.ground=false}
  else{me.vy-=20*gravity(me.p[1])/9.81*dt;if(me.ground&&input.jump){me.vy=6.6;me.ground=false;on('jump')}}
  me.vy=max(me.vy,-40)
  walker.computeColliderMovement(capsule,{x:dx,y:me.vy*dt,z:dz})
  let m=walker.computedMovement(),was=me.ground;me.ground=walker.computedGrounded()
  if(me.ground&&me.vy<0){if(!was&&me.vy<-6)on('land',me.p);me.vy=-1}
  if(me.vy>0&&m.y<me.vy*dt*.2)me.vy=0
  me.p=[me.p[0]+m.x,me.p[1]+m.y,me.p[2]+m.z]
  let g=land.height(me.p[0],me.p[2])
  if(me.p[1]<g-.4){me.p[1]=g+.05;me.vy=0}
  if(me.vy>0&&gravity(me.p[1])<2)me.vy*=exp(-dt*.4)
  me.speed=hypot(m.x,m.z)/dt;me.wet=wet;putMe()
 }

 // ---- looking at things
 function cast(from,dir,far=REACH,skip=null,beam=false){
  let ray=new R.Ray(inScene(from),{x:dir[0],y:dir[1],z:dir[2]})
  let hit=world.castRayAndGetNormal(ray,far,true,undefined,groups(PLAYER|SOLID,skip||beam?SOLID:SOLID|LEAVES),undefined,body,beam?c=>owner.get(c.handle)?.[0]!==skip||!skip:skip?c=>{let o=owner.get(c.handle);return !o||o[0]!==skip&&o[0].fixed}:undefined)
  if(!hit)return null
  let t=hit.timeOfImpact??hit.toi,own=owner.get(hit.collider.handle)
  return {t,p:add(from,mul(dir,t)),n:[hit.normal.x,hit.normal.y,hit.normal.z],b:own?.[0]||null,i:own?own[1]:-1}
 }
 const toLocal=(k,p)=>qRot(qInv(k.q),sub(p,k.p))
 function target(dir=forward()){
  let far=REACH+(hand.stats?min(1,hand.stats.reach*.6):0),h=cast(eye(),dir,far)
  if(!h||!h.b)return h
  read(h.b);let k=h.at=poseOf(h.b,h.i)
  h.view=qRot(qInv(k.q),dir);h.local=toLocal(k,h.p);h.piece=h.b.pieces[h.i]
  return h
 }
 // Where a blow would go through, and how much is left to do.
 function plan(h){
  let q=h?.piece
  if(!q||q.m===LEAF||isDev(q.m))return null
  let kept=q.at&&q.at.mode===mode.cut&&norm(sub(q.at.p,h.local))<.22
  let plane=kept?q.at:cutPlane(h.b,h.i,h.local,h.view,mode.cut)
  return plane&&{plane,need:cutNeed(q.m,plane),got:kept?q.d||0:0,kept}
 }

 // ---- hands
 function hold(b,touch,way=0){
  let t=takeHold(b,touch,way);hand.b=b;hand.grip=t.grip;hand.way=way;hand.touch=touch;hand.stats=toolStats(b,t.grip,t.u,t.handle);mode.join=false;mode.turn=qId;swing=null
  let kinds=new Set(b.pieces.map(q=>q.m));kinds.forEach(m=>found.add(m));on('grab',{b,axe:kinds.has(0)&&(kinds.has(1)||kinds.has(2)||kinds.has(4))&&hand.stats.lever>.2})
 }
 // ---- the belt pouch: four things to carry besides the one in the hand
 const pouch=[0,1,2,3].map(i=>meta.pouch?.[i]||null),weigh=()=>pouch.reduce((a,x)=>a+(x?x.kg:0),0)
 function pocket(i){
  let b=hand.b,x=pouch[i]
  if(me.ride||swing)return
  if(!b&&!x){
   // Empty hand, empty slot: whatever the crosshair is on goes straight in.
   let h=target();if(!h?.b||h.b.fixed||h.b.mob||h.b.mass>26)return say('持っている物か、照準を合わせた小さな物をしまえます')
   if(!grab())return
   return pocket(i)
  }
  if(b){
   if(b.pieces.some(q=>q.fu||q.T>90))return say('熱い物はしまえません')
   if(b.mass>26)return say('大きすぎてしまえません（26 kgまで）')
   if(weigh()-(x?x.kg:0)+b.mass>60)return say('腰袋がいっぱいです（合計60 kgまで）')
   pouch[i]={s:packBody(b),touch:(hand.touch||O).map(milli),way:hand.way||0,kg:b.mass};release()
  }else pouch[i]=null
  if(x){let n=unpackBody(structuredClone(x.s));hold(n,x.touch,x.way)}
  on('pocket');return true
 }
 let home=meta.home||[0,0]
 const homeSpot=()=>[home[0],land.height(...home)+.1,home[1]]
 function settle(){home=[me.p[0],me.p[2]];on('home');say('ここを復活地点にしました')}
 // Changes the hold: end of the handle, middle, turned round.
 function regrip(){if(!hand.b||swing)return;hold(hand.b,hand.touch||O,((hand.way||0)+1)%3);say('持ち方：'+['柄の端','柄の中ほど','逆向き'][hand.way]);return true}
 function grab(dir){
  if(hand.b||me.ride)return
  let h=target(dir)
  if(!h?.b)return say('近づいて、物に照準を合わせてください')
  if(h.b.mob==='drone'||h.b.mob==='robot')return say('先に警備機の部品を外してください')
  if(h.b.fixed)return say(h.b.pieces.length>1&&h.b.pieces.some(q=>q.m===LEAF)?'根が張っています。先に切ってください':'地面に固定されています。「切り離す」で外せます')
  if(h.b.mass>LIFT)return say('重すぎます（'+round(h.b.mass)+' kg）。割って小さくしましょう')
  let b=recenter(lift(h.b)),grip=toLocal(b,h.p);b.mob=null
  grip=mul(grip,.97);hold(b,grip)
  return true
 }
 const say=t=>{on('say',t)}
 const release=()=>{let b=hand.b;hand.b=null;hand.stats=null;mode.join=false;swing=null;return b}
 // Pose for setting the held thing against whatever the crosshair is on.
 function pose(){
  if(!hand.b)return null
  let dir=forward(),h=axleNear(dir)||target()
  if(!h){
   let d=add(eye(),mul([sin(me.yaw),0,-cos(me.yaw)],1.5)),low=spanOf(hand.b.pieces.length?hand.b.pieces.flatMap(q=>q.f):[],Y)[0]
   let q=qMul(qAxis(Y,-me.yaw),mode.turn),e=spanOf(hand.b.pieces.flatMap(x=>x.f),qRot(qInv(q),Y)),g=cast(add(d,[0,.2,0]),[0,-1,0],6)
   return {free:true,p:[d[0],(g?g.p[1]:me.p[1])-e[0]+.03,d[2]],q,low}
  }
  let n=h.b?h.n:h.n[1]>.75?Y:h.n,frame=h.b?h.at.q:qAxis(Y,-me.yaw),lone=hand.b.pieces.length===1&&isDev(hand.b.pieces[0].m)?hand.b.pieces[0]:null,point=h.p
  if(lone)frame=qMul(deviceFrame(lone.m,n,frame),qInv(lone.o||qId))
  else frame=qMul(naturalFrame(hand.b,h,n,frame),qId)
  let q=qMul(frame,mode.turn)
  if(mode.snap&&h.b&&!h.axle)point=snap(h)
  let back=qInv(q),all=hand.b.pieces.flatMap(x=>x.f),e=spanOf(all,qRot(back,n)),t1=perp(n),t2=cross(n,t1),sink=.012
  let c1=spanOf(all,qRot(back,t1)),c2=spanOf(all,qRot(back,t2)),off=add(mul(t1,-(c1[0]+c1[1])/2),mul(t2,-(c2[0]+c2[1])/2))
  return {h,point,n,p:add(add(point,off),mul(n,-e[0]-sink)),q}
 }
 // Turning ends are small, so a crosshair that comes close to a free one takes hold of it.
 function axleNear(dir){
  if(!mode.snap)return null
  let e=eye(),best=null,near=.11,wall=target()
  for(let b of bodies.values()){
   if(!b.rb||!b.devs||b.mob||norm(sub(b.p,e))>7)continue
   b.pieces.forEach((q,i)=>{
    if(!hasHinge(q.m)||b.joints.some(j=>j.dev===i))return
    let k=poseOf(b,i),ax=qRot(k.q,devAxis(q)),s=spanOf(q.f,devAxis(q)),p=add(add(k.p,qRot(k.q,q.c)),mul(ax,-(s[1]-s[0])/2)),d=sub(p,e),L=norm(d)
    if(L>REACH||dot(ax,d)/L<-.25)return
    let a=Math.acos(clip(dot(d,dir)/L,-1,1));if(a>=near||wall&&wall.t<L-.45&&wall.b!==b)return
    near=a;best={b,i,p,n:mul(ax,-1),t:L,at:k,piece:q,local:toLocal(k,p),view:qRot(qInv(k.q),dir),axle:true}
   })
  }
  return best
 }
 // How a plain piece would naturally be set: a wheel flat on its axle, a board flat, a stick standing up, a beam lying across.
 function naturalFrame(b,h,n,base){
  if(b.pieces.length!==1)return base
  let q=b.pieces[0],disc=roundOf(q),ax=longAxis(q.f),aim=null,to=n
  if(disc&&disc.h<disc.r*1.2)aim=disc.axis
  else{
   let p=perp(ax.axis),c=cross(ax.axis,p),w=0,thin=1e9,dir=p,wide=0
   for(let k=0;k<12;k++){let d=qRot(qAxis(ax.axis,k*PI/12),p),e=spanOf(q.f,d),s=e[1]-e[0];if(s<thin){thin=s;dir=d}wide=max(wide,s)}
   if(wide>thin*2.2)aim=dir
   else if(ax.long){
    aim=ax.axis
    if(h.b){let t=longAxis(h.piece.f),l=qRot(h.at.q,t.axis);if(t.long&&abs(dot(l,n))<.5&&q.V>.004)to=unit(cross(n,l))}
   }else return base
  }
  // Turn the chosen axis onto its target by the shortest way, keeping the rest of the frame.
  let from=qRot(base,aim);if(dot(from,to)<0)to=mul(to,-1)
  let axis=cross(from,to),s=norm(axis);return s<1e-4?base:qMul(qAxis(mul(axis,1/s),Math.atan2(s,dot(from,to))),base)
 }
 // Machine parts sit with their base (or, for turning parts and rockets, their fixed end) on the surface, facing the way the player looks.
 function deviceFrame(m,n,base){
  let y=hasHinge(m)||m===ROCKET?mul(n,-1):n,f=forward(),best=null,top=-Infinity
  for(let a of [X,Y,Z])for(let s of [1,-1]){let v=qRot(base,mul(a,s));v=sub(v,mul(y,dot(v,y)));if(norm(v)<.5)continue;v=unit(v);let k=dot(v,f)+v[1]*.01;if(k>top){top=k;best=v}}
  let z=mul(best,-1);return qBasis(cross(y,z),y,z)
 }
 // Pull towards the middle line of the face under the crosshair.
 function snap(h){
  let n=qRot(qInv(h.at.q),h.n),face=null,top=.9
  for(let f of h.piece.f){let m=faceOut(f.p),k=dot(m,n);if(k>top&&abs(dot(n,sub(f.p[0],h.local)))<.02){top=k;face=f.p}}
  if(!face)return h.p
  let c=mean(face),e1=unit(face.reduce((a,p,i)=>{let d=sub(face[(i+1)%face.length],p);return norm(d)>norm(a)?d:a},O)),e2=cross(n,e1),d=sub(h.local,c)
  let half=max(...face.map(p=>abs(dot(sub(p,c),e2)))),long=max(...face.map(p=>abs(dot(sub(p,c),e1)))),a=dot(d,e1),b=dot(d,e2)
  if(abs(b)<max(half*.5,.03))b=0
  if(abs(a)<max(long*.14,.03))a=0
  // Align a thin wall to the rim of a larger face, using its rotated thickness.
  if(hand.b.pieces.length===1){
   let align=(x,limit,axis)=>{
    if(limit<.1||abs(x)<limit-.09)return x
    let [lo,hi]=spanOf(hand.b.pieces[0].f,qRot(qInv(mode.turn),axis))
    return hi-lo<.05?Math.sign(x)*(limit-(hi-lo)/2):x
   }
   a=align(a,long,e1);b=align(b,half,e2)
  }
  return add(h.at.p,qRot(h.at.q,add(c,add(mul(e1,a),mul(e2,b)))))
 }
 function join(){
  let s=pose();if(!s)return
  if(s.free)return say('くっつける相手に照準を合わせてください')
  let held=hand.b,before=[],keep={held:packBody(held),grip:hand.grip.slice()}
  if(held.pieces.length+(s.h.b?.pieces.length||0)>160)return say('部品が多すぎます（160個まで）')
  release()
  let made
  if(s.h.b){
   let b=lift(s.h.b);before.push(snapshot(b))
   made=joinBodies(b,s.h.i,held,s.p,s.q,s.point)
  }else{
   let local=qRot(qInv(s.q),sub(s.point,s.p)),best=0,far=Infinity
   held.pieces.forEach((q,i)=>{let d=norm(sub(q.c,local));if(d<far){far=d;best=i}})
   held.p=s.p;held.q=s.q;held.pieces[best].r=1;held.pieces[best].root=local;held.id=0;held.pieces[best].gr=0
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
  if(b.pieces.length===1&&throwIt)b.thrown=time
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
  let b=lift(h.b),before=[snapshot(b)]
  if(b.mob==='drone'||b.mob==='robot'){
   knock(b,h.i);history=[];on('detach',{p:h.p});return
  }
  let parts=detachPiece(b,h.i).map(x=>place(x))
  remember({before,after:parts.map(x=>x.id)});on('detach',{p:h.p})
 }
 function turn(axis,steps=1){
  // Turn about the axis nearest to the player's own left-right or up-down.
  let s=pose();if(!s)return
  let frame=qMul(s.q,qInv(mode.turn)),want=axis==='x'?[cos(me.yaw),0,sin(me.yaw)]:axis==='z'?[sin(me.yaw),0,-cos(me.yaw)]:Y,l=qRot(qInv(frame),want),k=[0,1,2].reduce((a,i)=>abs(l[i])>abs(l[a])?i:a,0)
  let n=[X,Y,Z][k];mode.turn=qNorm(qMul(qAxis(mul(n,Math.sign(l[k])),steps*(mode.snap?PI/4:PI/12)),mode.turn))
 }

 // ---- swinging and breaking
 function strike(){
  if(!hand.b||swing||mode.join)return
  swing={t:0,time:hand.stats.time,hit:false,struck:false,seed:(time*7|0)%3};on('swing')
 }
 // Pulls one piece off a construct; what is left of a machine keeps its will only while it is whole.
 function knock(b,i,push=O){
  let before=b.mob,list=detachPiece(b,i).map(x=>{
   let has=m=>x.pieces.some(q=>q.m===m)
   if(before&&(before==='drone'?has(CORE)&&has(GUN):has(ROBOT)&&x.pieces.length>1)){x.mob=before;x.post=b.post;x.ai=b.ai}
   return place(x,add(b.speed||O,x.mob?O:push))
  })
  if((before==='drone'||before==='robot')&&!list.some(x=>x.mob===before))life.defeated(b)
  return list
 }
 function land_(){
  let h=target()
  if(!h)return
  if(swing)swing.struck=true
  if(!h.b)return on('thud',{p:h.p,n:h.n,m:-1})
  let tool=hand.stats,q=h.piece,edge=hand.b.pieces[tool.piece],dir=forward(),hot=q.T||0
  if(q.m===LEAF){
   let b=lift(h.b),before=[snapshot(b)]
   let parts=components(b,new Set([h.i])).map(x=>place(x))
   remember({before,after:parts.map(x=>x.id)});return on('leaf',{p:h.p})
  }
  let hard=m=>matterList[m].hard>=.6&&!isDev(m),sparky=m=>m===3||m===4
  if((sparky(q.m)&&hard(edge.m))||(sparky(edge.m)&&hard(q.m))){sparks(h.p);if(!h.b.rb)return}
  if(edge.m===RESIN&&q.m!==RESIN){
   if(q.m!==4)return say('樹脂は鉄に塗ると、錆を防げます')
   let b=h.b.wild?wake(h.b):h.b;b.pieces[h.i].co=1;b.rev=(b.rev||0)+1;release();on('coat',{p:h.p});return say('樹脂を塗りました。もう錆びません')
  }
  if(edge.m===8&&q.m===ROCKET){let k=hand.b.mass*22;q.e=min(devFull[ROCKET]*3,(q.e||0)+k);release();on('coat',{p:h.p});return say('火薬を補給しました（燃料 '+round(q.e)+' 秒分）')}
  if((edge.m===8||q.m===8)&&tool.E>40&&hard(edge.m===8?q.m:edge.m)){return edge.m===8?life.light(hand.b,tool.piece):life.light(h.b.wild?wake(h.b):h.b,h.i)}
  if(q.m===4&&hot>650){
   // Forging: glowing iron is flattened along the blow instead of being cut.
   let b=wake(h.b);read(b);q=b.pieces[h.i];let l=mul(qRot(qInv(poseOf(b,h.i).q),h.n),-1),a=[X,Y,Z].map(v=>qRot(q.o||qId,v)).reduce((m,v)=>abs(dot(v,l))>abs(dot(m,l))?v:m),u=perp(a),e=spanOf(q.f,a),k=clip(1-tool.power*bite(tool,2)/520,.72,.97)
   if((e[1]-e[0])*k<.012)return say('これ以上は薄くできません')
   scalePiece(q,[a,u,cross(a,u)],[k,1/sqrt(k),1/sqrt(k)]);renew(b);on('forge',{p:h.p,m:4});return
  }
  if(isDev(q.m)){
   on('hit',{p:h.p,n:h.n,m:4});q.d=(q.d||0)+blow(tool,4)*1.6
   if(q.d<60||h.b.pieces.length<2){if(!h.b.fixed)shove(h.b,dir);return}
   let b=lift(h.b);b.pieces[h.i].d=0;knock(b,h.i,mul(dir,2.5));history=[];on('split',{p:h.p,m:4})
   return
  }
  let job=plan(h)
  if(!job){on('thud',{p:h.p,n:h.n,m:q.m});return say('これ以上は小さく割れません')}
  let b=wake(h.b);read(b);q=b.pieces[h.i]
  let force=blow(tool,q.m);q.at={...job.plane,mode:mode.cut};q.d=job.got+force
  on('hit',{p:h.p,n:h.n,m:q.m,weak:bite(tool,q.m)<.5,left:max(0,1-q.d/job.need)})
  if(b.fixed&&q.m===0){let i=b.pieces.findIndex(x=>x.m===LEAF);if(i>=0)on('shed',{p:spotOf(b,i),few:true})}
  wearTool(tool,q.m)
  if(q.d>=job.need){
   let tree=b.pieces.some(y=>y.m===LEAF)&&b.fixed,k=poseOf(b,h.i),n=qRot(k.q,job.plane.n);b=lift(b)
   let before=[snapshot(b)],parts=splitPiece(b,h.i,b.pieces[h.i].at)
   if(!parts){place(b);return}
   for(let x of parts){
    if(b.mob&&x.pieces.length===1&&slimeAlive(solidify(x)))x.mob=b.mob
    place(x,b.speed)
    if(!x.fixed){
     let side=Math.sign(dot(sub(x.p,h.p),n))||1,tall=x.mass>25&&tree,k=x.mass*(tall?.35:.8)
     let push=add(mul(n,side*k*(tall?.3:1)),[dir[0]*k,0,dir[2]*k])
     x.rb.applyImpulse({x:push[0],y:push[1],z:push[2]},true)
     if(tall)x.rb.applyTorqueImpulse({x:dir[2]*x.mass*.8,y:0,z:-dir[0]*x.mass*.8},true)
    }
   }
   remember({before,after:parts.map(x=>x.id)});on('split',{p:h.p,m:q.m,tree});if(tree)shed(b,parts)
   if(isSlime(q.m)&&!parts.some(x=>x.mob))on('kill',{p:h.p,mob:'slime'})
  }else if(b.live)shove(b,dir)
 }
 // A felled tree groans, sheds leaves, and sometimes the fruit that was in its crown.
 function shed(b,parts){
  let top=parts.find(x=>!x.fixed&&x.pieces.some(q=>q.m===LEAF));if(!top)return
  let i=top.pieces.findIndex(q=>q.m===LEAF),p=spotOf(top,i);on('creak',{p});on('shed',{p})
  if(top.pieces[i].pine)return
  for(let n=0,k=wildRandom(round(b.p[0]*7),round(b.p[2]*7),5)*3.4|0;n<k;n++)place(makeBody([{m:FRUIT,f:moveFaces(lumpFaces(n+2,12,.8),v=>mul(v,.068))}],[],add(p,[n*.5-.5,-1.2,.3*n]),qId))
 }
 const solidify=x=>x.pieces[0]
 const shove=(b,dir)=>{let k=min(b.mob?b.mass*2.4:3,b.mass*(b.mob?2.4:.2));b.rb.applyImpulse({x:dir[0]*k,y:b.mob?k*.5:0,z:dir[2]*k},true)}
 function wearTool(tool,m){
  let q=hand.b.pieces[tool.piece]
  q.w=(q.w||0)+tool.E*matterList[m].hard*(1+max(0,tool.sharp-1.6)*2)/max(.3,matterList[q.m].hard)
  if(q.w<wearLimit(q))return
  let b=hand.b,rest_=components(b,new Set([tool.piece]))
  on('worn',{m:q.m});history=[]
  if(isDev(q.m)){q.w=0;return}
  if(!rest_.length)return void release()
  let main=rest_.sort((a,c)=>c.mass-a.mass)[0];release();main.id=0;hold(main,mul(longAxis(main.pieces[0].f).axis,-spanOf(main.pieces[0].f,longAxis(main.pieces[0].f).axis)[1]*.7))
 }
 // A hard landing opens the weakest joint of a construct; a thrown thing knocks parts off machines.
 function shocks(){
  for(let b of [...bodies.values()]){
   if(!b.rb||!b.live)continue
   let k=b.isle[0]
   if(k.rb.isSleeping()){k.v=O;continue}
   let l=k.rb.linvel(),v=[l.x,l.y,l.z],jolt=norm(sub(v,k.v)),was=k.v;k.v=v
   if(b.fresh>time||b.links.length<1||k.fixed)continue
   if(b.mob==='drone'&&jolt>2.5){let c=lift(b),i=c.pieces.findIndex(q=>q.m===GUN);knock(c,i);continue}
   if(b.mob||jolt<(me.ride?.b===b?11:8.5))continue
   let w=b.links.reduce((a,x,i)=>{let s=min(b.pieces[x.a].mass,b.pieces[x.b].mass);return s>a[1]?[i,s]:a},[-1,-1])[0]
   if(b.pieces[b.links[w].b].m===LEAF||b.pieces[b.links[w].a].m===LEAF)continue
   if(me.ride?.b===b)hurt(jolt*1.6)
   let c=lift(b);c.links.splice(w,1);if(me.ride?.b===b)leave()
   for(let x of components(c)){x.fresh=time+.6;place(x,was===O?v:v)}
   history=[];on('snap',{p:b.p})
  }
 }
 // ---- one step back
 const recenterCopy=b=>recenter({...b,pieces:b.pieces.map(q=>({...q})),links:b.links.map(l=>({...l}))})
 const snapshot=b=>({s:packBody(recenterCopy(b)),from:b.from,d:b.pieces.map(q=>[q.d||0,q.at])})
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
 function spawn(m,kind='block'){
  if(hand.b)return say('先に、手に持っている物を置いてください')
  let q=stockPiece(m,kind)
  hold(makeBody([q],[],[0,0,0],qId),O);on('built');return hand.b
 }
 function blueprintSource(){
  if(hand.b)return hand.b
  let b=me.ride?.b||aim?.b
  return b?.rb&&!b.wild&&!b.mob?b:null
 }
 function register(name){
  let source=blueprintSource()
  if(!source)return say('手に持つか、作った物に照準を合わせてください')
  if(book.length>=24)return say('設計図は24枚までです')
  let carried=source===hand.b,s=carried?packBody(source):frozen(source)
  for(let q of s.s)for(let k of ['T','fu','r','o'])delete q[k]
  if(!carried){
   // Store orientation relative to the builder, independent of world heading.
   s.q=qNorm(qMul(qAxis(Y,me.yaw),s.q))
  }
  book.push({name:name||'設計図 '+(book.length+1),s,need:recipe(source),mass:source.mass,parts:source.pieces.length,grip:carried?hand.grip.map(milli):O,placed:!carried})
  on('book');return book[book.length-1]
 }
 // Only plain, single-piece things are used up, so nothing the player built is taken apart.
 function supplies(){
  let near=[]
  for(let b of bodies.values())if(!b.fixed&&b.pieces.length===1&&norm(sub(read(b).p,me.p))<9&&!b.mob)near.push(b)
  for(let c of chunks.values())for(let b of c.wild)if(!b.fixed&&b.pieces.length===1&&norm(sub(b.p,me.p))<9)near.push(b)
  return near
 }
 function stock(){let r={};if(rules.creative){matterList.forEach((x,m)=>r[m]=1e6);return r}
  for(let b of supplies())r[b.pieces[0].m]=(r[b.pieces[0].m]||0)+b.pieces[0].V;return r}
 // Cuts a one-piece body down to the given volume, keeping its shape on one side.
 function trim(b,V){
  let f=b.pieces[0].f,n=longAxis(f).axis,[lo,hi]=spanOf(f,n),best=f
  for(let i=0;i<18;i++){let h=(lo+hi)/2,k=carve(f,n,h);if(k){best=k;solid(k).V>V?hi=h:lo=h}else lo=h}
  return makeBody([{...b.pieces[0],f:best,at:null,d:0}],[],b.p,b.q)
 }
 function build(i){
  if(me.ride)return say('乗り物から降りて作ってください')
  let plan_=typeof i==='object'?i:book[i],have=stock()
  if(hand.b)return say('先に、手に持っている物を置いてください')
  for(let m in plan_.need)if((have[m]||0)<plan_.need[m]*.995)return say('近くの'+matterList[m].name+'が足りません')
  let pool=supplies().sort((a,b)=>a.mass-b.mass)
  if(!rules.creative)for(let m in plan_.need){
   let left=plan_.need[m]
   for(let b of pool.filter(b=>b.pieces[0].m==m)){
    if(left<=1e-9)break
    let V=b.pieces[0].V,used=min(V,left);left-=used
    let live=lift(b)
    if(V-used>4e-5&&!isDev(+m)){place(trim(live,V-used))}
   }
  }
  history=[]
  let b=unpackBody(structuredClone(plan_.s));b.id=0
  if(b.mass<=LIFT&&!b.pieces.some(q=>q.m===SEAT)){hold(b,plan_.grip)}
  else{
   // Large things stand ready in front of the player, nose away, clear of the ground on every side.
   if(plan_.sample||plan_.placed)b.q=qMul(qAxis(Y,-me.yaw),b.q)
   let all=b.pieces.flatMap(q=>q.f),e=spanOf(all,qRot(qInv(b.q),Y)),f=[sin(me.yaw),0,-cos(me.yaw)],back=spanOf(all,qRot(qInv(b.q),f))[0],d=2.1-back,x=me.p[0]+f[0]*d,z=me.p[2]+f[2]*d,top=-Infinity
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)top=max(top,land.height(x+i*.9,z+j*.9))
   b.p=[x,max(top,-.3)-e[0]+.06,z];for(let q of b.pieces)q.r=0;b.fixed=false;place(b)}
  on('built')
 }

 // ---- time
 const life=nature({R,world,land,me,hand,done,cover:(p,n,d,source)=>cast(p,n,d,source,true),bodies,chunks,rules,on,say,place,remove,lift,wake,renew,read,spotOf,poseOf,release,eye,forward,knock,detachAll:detachPiece,air,gravity,ck,forget:()=>{history=[]},now:()=>time,clock:()=>clock,record,origin:()=>o})
 const gear=machines({R,world,land,me,bodies,rules,on,say,read,poseOf,spotOf,air,gravity,now:()=>time,daylight:()=>daylight(),origin:()=>o,warmth:()=>land.warmth(me.p[0],me.p[2])})
 const {explode,sparks,hurt}=life
 const daylight=()=>clip(sin((clock/900)*PI*2)*1.6+.55,0,1)
 // Seat, camera behind it, and getting on and off.
 function sit(h=target()){
  if(!h?.b||h.piece.m!==SEAT||hand.b)return
  let b=wake(h.b);me.ride={b,id:b.id,i:h.b===b?h.i:h.i};capsule.setEnabled(false);mode.join=false
  let f=rideDir();me.yaw=Math.atan2(f[0],-f[2]);me.pitch=-.18;on('sit')
  return true
 }
 function rideDir(){let r=me.ride,q=r.b.pieces[r.i],k=poseOf(r.b,r.i);return qRot(k.q,qRot(q.o||qId,[0,0,-1]))}
 function rideSize(){let r=me.ride;if(r.size&&r.of===r.b)return r.size;let m=2;for(let q of r.b.pieces)m=max(m,norm(sub(q.c,r.b.pieces[r.i].c))+longAxis(q.f).size*.5);r.of=r.b;return r.size=m}
 function rideEye(){let r=me.ride,s=r.eye||spotOf(r.b,r.i),d=2.6+rideSize()*1.25,f=forward(),top=[0,.8+rideSize()*.22,0],to=add(mul(f,-d),top),hit=cast(add(s,top),unit(sub(to,top)),d,r.b);if(hit&&hit.t<d)to=add(top,mul(unit(sub(to,top)),max(1.2,hit.t-.3)));let e=add(s,to);e[1]=max(e[1],land.height(e[0],e[2])+.4);return e}
 function leave(){
  if(!me.ride)return
  let {b,i}=me.ride,s=b.rb?spotOf(b,i):b.p,f=forward(),side=[cos(me.yaw),0,sin(me.yaw)];me.ride=null
  me.p=add(s,mul(side,1.5));me.p[1]=max(me.p[1]+.2,land.height(me.p[0],me.p[2])+.05);me.vy=0;capsule.setEnabled(true);putMe();gear.ctl.f=gear.ctl.s=gear.ctl.u=0;on('sit')
 }
 // Sets an overturned vehicle back on its feet.
 function upright(){
  let b=me.ride?.b;if(!b)return
  let f=rideDir(),yaw=Math.atan2(f[0],-f[2]),c=lift(b),q=c.pieces[me.ride.i],want=qMul(qAxis(Y,-yaw),qInv(q.o||qId)),low=Infinity
  for(let x of c.pieces)low=min(low,spanOf(x.f,qRot(qInv(want),Y))[0])
  c.q=want;c.p=[c.p[0],max(land.height(c.p[0],c.p[2]),c.p[1]+low-.2)-low+.25,c.p[2]];place(c);me.ride.b=c
 }
 function setting(h=target()){
  if(!h?.b||!isDev(h.piece.m))return
  let b=wake(h.b),q=b.pieces[h.i],list=devModes[q.m];if(!list)return
  if(q.m===SWITCH)q.on=q.on?0:1;else q.mo=((q.mo||0)+1)%list.length
  b.rev=(b.rev||0)+1;on('switch');say(matterList[q.m].name+'：'+modeName(q));return true
 }
 function eat(){
  let b=hand.b,v=b&&life.food(b);if(!v)return
  release();me.hp=min(100,me.hp+v.hp);on('eat');say(v.text);return true
 }
 function respawn(){
  if(me.ride)leave()
  if(hand.b)put();me.p=homeSpot();me.hp=100;me.vy=0;mode.join=false;stream(true);putMe();on('respawn')
 }
 // Fast propellers turn a lot in one step; two half steps keep their axles true.
 function turns(q,h){if(!me.ride?.b?.joints?.length)return world.step(q,h);world.timestep=1/120;world.step(q,h);world.step(q,h);world.timestep=1/60}
 function tick(dt,input){
  let g=gravity(me.p[1]);if(world.gravity.y!==-g)world.gravity={x:0,y:-g,z:0}
  if(me.ride){
   let c=gear.ctl;c.f=(input.up||0)-(input.down||0);c.s=(input.right||0)-(input.left||0);c.u=input.jump?1:0;c.b=me.ride.b;c.i=me.ride.i
   let s=spotOf(me.ride.b,me.ride.i);me.p=[s[0],s[1]-.4,s[2]];putMe()
  }else{gear.ctl.b=null;walk(dt,input)}
  gear.tick(dt);life.tick(dt);turns(quiet,hooks);shocks()
  if(me.ride){let b=me.ride.b;if(!b.rb){let n=bodies.get(b.id);if(n&&n.pieces[me.ride.i]?.m===SEAT)me.ride.b=n;else leave()}}
  if(me.ride){read(me.ride.b);let l=me.ride.b.rb.linvel();me.speed=hypot(l.x,l.y,l.z);let r=me.ride,s=spotOf(r.b,r.i),v=[l.x,l.y,l.z];r.eye=r.eye&&norm(sub(r.eye,s))<12?add(r.eye,mul(sub(add(s,mul(v,-.05)),r.eye),min(1,dt*14))):s}
 }
 function step(dt,input={}){
  stream();time+=dt;clock+=dt;rest=min(rest+dt,.05)
  while(rest>=1/60){tick(1/60,input);rest-=1/60;if(input.jump&&!me.ride&&!rules.creative)input={...input,jump:0}}
  if(swing){
   swing.t+=dt
   if(!swing.hit&&swing.t>=swing.time*.5){swing.hit=true;land_()}
   if(swing&&swing.t>=swing.time)swing=null
  }
  for(let b of bodies.values())if(b.rb&&b.isle.some(k=>!k.rb.isSleeping()))read(b)
  if(me.hp<=0)respawn()
  aim=me.ride?null:target()
 }
 // Everything that has to be written since the last save.
 function pack(full=false){
  let now=new Map()
  for(let b of bodies.values()){if(b.mob)continue;let k=ck(...flat(read(b).p));if(!now.has(k))now.set(k,[]);now.get(k).push(frozen(b))}
  let keys=new Set([...(full?records.keys():[]),...unsaved,...liveIn,...now.keys()]),out={}
  for(let k of keys){let r=records.get(k)||{gone:[],b:[]};out[k]={gone:r.gone,b:r.b.concat(now.get(k)||[])}}
  if(!full){unsaved.clear();liveIn.clear();for(let k of now.keys())liveIn.add(k)}
  let pos=me.p.slice();if(me.ride)pos[1]=max(pos[1],land.height(pos[0],pos[2]))
  return {chunks:out,meta:{version:1,seed:land.seed,next:nextId,p:pos.map(milli),hp:round(me.hp),clock:round(clock),found:[...found],creative:rules.creative,peace:rules.peace,yaw:me.yaw,pitch:me.pitch,hand:hand.b?{s:packBody(hand.b),grip:hand.grip,touch:hand.touch,way:hand.way}:null,book,done,pouch,home}}
 }
 stream(true);putMe();world.step()
 if(meta.hand)hold(unpackBody(meta.hand.s),meta.hand.touch||meta.hand.grip,meta.hand.way||0)
 aim=target()
 return {blueprintSource,regrip,pouch,pocket,weigh,homeSpot,settle,home:()=>home,land,me,hand,mode,book,done,bodies,chunks,dirty,origin:o,step,grab,put,join,detach,turn,strike,undo,register,build,spawn,stock,sit,leave,upright,setting,eat,respawn,rules,found,gear,life,poseOf,spotOf,daylight,air,gravity,explode,hurt,place,lift,pose,target,plan,pack,scenery,eye,forward,ck,
  aim:()=>aim,swing:()=>swing,history:()=>history.length,time:()=>time,physics:world,warp(p){if(me.ride)leave();me.p=p;me.vy=0;stream(true);putMe();world.step()}}
}
