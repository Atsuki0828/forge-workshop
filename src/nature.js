// Heat, fire, food, plants, explosions and the creatures of the sandbox.
function nature(S){
 const {R,world,land,me,hand,bodies,chunks,rules,on,say,place,remove,lift,wake,renew,read,spotOf,poseOf,eye,forward}=S,{floor}=Math
 let hotClock=0,spawnClock=6,bolts=[],fires=[],home=(x,z)=>hypot(x,z)
 const near=(a,b)=>norm(sub(a,b)),warmth=()=>land.warmth(me.p[0],me.p[2])
 const heldSpot=()=>add(eye(),add(mul(forward(),.85),[0,-.25,0]))
 const where=(b,i)=>b===hand.b?heldSpot():spotOf(b,i)
 const wetAt=p=>p[1]<0&&land.height(p[0],p[2])<0

 function hurt(n,from){
  if(rules.creative||n<=0||me.hp<=0)return
  me.hp=max(0,me.hp-n);me.hurt=S.now();on('hurt',{n,from})
  if(me.hp<=0)say('倒れました。拠点に戻ります（作った物は残っています）')
 }
 // ---- fire
 function light(b,i){
  let q=b.pieces[i];if(q.fu||!matterList[q.m].burn)return
  if(q.m===8){let p=where(b,i),kg=q.mass,mixed=b.pieces.some(x=>x.m===ACID);drop(b,i);return explode(p,kg*(mixed?2.2:1))}
  q.fu=(q.m===LEAF?7:q.m===RESIN?60:22)+75*q.mass**.6*(q.m===LEAF?.1:1);q.T=max(q.T||0,560);b.rev=(b.rev||0)+1;on('ignite',{p:where(b,i),m:q.m})
 }
 function drop(b,i){
  if(b===hand.b){let l=components(b,new Set([i]));S.release();if(l.length){l.sort((a,c)=>c.mass-a.mass);l.forEach(x=>{x.id=0;x.p=add(x.p,O)});let k=l[0];k.p=add(eye(),mul(forward(),1));place(k)}return}
  let c=lift(b);for(let x of components(c,new Set([i])))place(x,c.speed);S.forget()
 }
 function sparks(p){
  on('spark',{p})
  for(let c of chunks.values())for(let b of [...c.wild])if(!b.fixed&&near(b.p,p)<1.5&&[HAY,8].includes(b.pieces[0].m))wake(b)
  for(let b of [...bodies.values()]){
   // A previous effect may already have split and replaced this body.
   if(!b.rb)continue
   let i=b.pieces.findIndex((q,i)=>(q.m===HAY||q.m===LEAF||q.m===8)&&!q.fu&&near(spotOf(b,i),p)<(q.m===LEAF?1.2:1.5))
   if(i>=0&&Math.random()<(b.pieces[i].m===LEAF?.2:.7))light(b,i)
  }
 }
 // What enough heat turns a material into.
 const change={2:[600,5,4,.75,'赤鉄鉱が鉄になりました'],5:[600,8,BRICK,.96,'粘土がレンガに焼けました'],6:[880,6,GLASS,.9,'珪砂がガラスに溶けました']}
 function warm(dt){
  let base=warmth(),src=[],list=[...bodies.values()];if(hand.b)list.push(hand.b)
  for(let b of list)b.pieces.forEach((q,i)=>{if(q.fu||q.T>300)src.push({p:where(b,i),T:q.T,q,b,i,fire:!!q.fu,r:max(.12,q.V**(1/3)*.5),k:q.fu?1:.5})})
  for(let c of chunks.values())for(let b of c.wild)if(b.fumarole)src.push({p:add(b.p,[0,.35,0]),T:540,fire:true,vent:true,r:.7,k:1})
  fires=src.filter(f=>f.fire)
  // Stone, brick or clay around a fire keeps the heat in.
  for(let f of fires)if(!f.vent){
   let walls=0
   let count=(p,m)=>{if(!matterList[m].burn&&!isSlime(m)&&m!==2&&m!==FRUIT&&near(p,f.p)<.95+f.r)walls++}
   for(let b of list)if(near(b.p,f.p)<4)b.pieces.forEach((q,i)=>count(where(b,i),q.m))
   for(let c of chunks.values())for(let b of c.wild)if(near(b.p,f.p)<1.8)count(b.p,b.pieces[0].m)
   f.want=640+min(5,walls)*78;f.walls=walls;f.q.T+=(f.want-f.q.T)*min(1,dt*.5);f.T=f.q.T
  }
  for(let f of fires)for(let c of chunks.values())for(let b of [...c.wild])if(!b.fixed&&near(b.p,f.p)<1.25+f.r&&[0,2,5,6,8,HAY,FRUIT,RESIN].includes(b.pieces[0].m))list.push(wake(b))
  for(let b of list){
   if(!src.length&&!b.hot&&!(b.pieces[0].m===FRUIT&&b.pieces[0].r)||b!==hand.b&&!b.rb)continue
   let fresh=false,gone=-1,far=b===hand.b?0:near(b.p,me.p);b.hot=false
   for(let i=0;i<b.pieces.length;i++){
    let q=b.pieces[i],mat=matterList[q.m],p=where(b,i),T=q.T??base,flow=(.35+.65*mat.heat)/sqrt(q.mass+.5),size=q.V**(1/3)*.5,was=floor(T/90),wet=wetAt(p)
    for(let s of src)if(s.q!==q){let d=near(p,s.p);if(d<2.4&&s.T>T){d=max(0,d-size-s.r);T+=(s.T-T)*min(.5,.15*s.k/(1+(d/.4)**2)*flow*dt)}}
    if(wet){if(q.fu){q.fu=0;b.rev=(b.rev||0)+1}if(T>110)on('steam',{p});T+=(12-T)*min(1,dt*1.6)}
    else if(!q.fu)T+=(base-T)*min(1,.012*flow*dt)
    if(abs(T-base)<1.5&&!q.fu)q.T=undefined;else{q.T=T;b.hot=true}
    if(floor(T/90)!==was&&T>300||(was*90>300&&T<300))b.rev=(b.rev||0)+1
    if(!q.fu&&ignition[q.m]&&T>ignition[q.m]&&!wet){light(b,i);if(q.m===8){gone=-2;break}}
    if(q.fu){q.fu-=dt;if(q.fu<=0){gone=i;break}}
    let c=change[q.m]
    if(c&&T>=c[0]){q.ck=(q.ck||0)+dt;if(q.ck>=c[1]){q.m=c[2];q.ck=0;if(c[3]!==1)scalePiece(q,[X,Y,Z],[c[3],c[3],c[3]]);fresh=true;on('smelt',{p,m:q.m});say(c[4])}}
    if((q.m===FRUIT||q.m===BLUE)&&T>75){let k=q.ck||0;q.ck=k+dt*(T>280?6:1);if((k<4)!==(q.ck<4)||(k<30)!==(q.ck<30))b.rev=(b.rev||0)+1}
    if(isSlime(q.m)&&q.m!==BLUE&&T>200&&slimeAlive(q)){gone=i;break}
    // Unprotected iron slowly turns back into ore in water.
    if(q.m===4&&!q.co&&wet){q.ru=(q.ru||0)+dt;if(q.ru>300){q.m=2;q.ru=0;q.T=undefined;scalePiece(q,[X,Y,Z],[1.3,1.3,1.3]);fresh=true;say('鉄が錆びて赤鉄鉱に戻りました')}else if(q.ru>150&&q.ru-dt<=150)say('水の中の鉄が錆びてきました。樹脂を塗ると防げます')}
    // A fruit set in the ground becomes a tree.
    if(q.m===FRUIT&&q.r){q.gr=(q.gr||0)+dt;b.hot=true;if(q.gr>120){let p=b.p;remove(b);let t=land.make({kind:'tree',seed:floor(p[0]*31+p[2]*17+1e5)%1e6,x:p[0],z:p[2],h:land.height(p[0],p[2]),b:0});place(t);S.forget();on('grow',{p});gone=-2;break}}
   }
   if(gone>=0)drop(b,gone);else if(fresh&&gone!==-2)renew(b)
  }
  if(!rules.creative){let d=min(9,...fires.map(f=>near(f.p,add(me.p,[0,.6,0]))-f.r));if(d<.75)hurt(3*dt)}
 }
 function food(b){
  if(b.pieces.length!==1)return null
  let q=b.pieces[0];if(q.m!==FRUIT&&q.m!==BLUE)return null
  if(b.mass>3)return null
  let k=q.ck||0,v=(q.m===FRUIT?14:10+b.mass*6)*(k>30?.3:k>4?2.4:1)
  return {hp:round(v),text:(k>30?'焦げている…':k>4?'こんがり焼けておいしい！':q.m===BLUE?'ぷるぷるしている。焼くともっと良さそう':'甘ずっぱい。')+'　体力 +'+round(v)}
 }
 // ---- explosions
 function explode(p,kg){
  let r=2.2+2.1*Math.cbrt(kg);on('explode',{p,k:clip(.5+Math.cbrt(kg)*.55,.6,2.4)});S.forget()
  for(let c of chunks.values())for(let b of [...c.wild])if(near(b.p,p)<r*.75&&!b.pieces.every(q=>q.r))wake(b)
  for(let b of [...bodies.values()]){
   if(!b.rb)continue
   read(b);let hits=b.pieces.map((q,i)=>[near(spotOf(b,i),p),i]).filter(v=>v[0]<r)
   if(!hits.length)continue
   hits.sort((a,c)=>a[0]-c[0]);let [d,i]=hits[0],q=b.pieces[i],parts=[b]
   if(d<r*.55&&!(me.ride?.b===b&&d>r*.3)){
    let c=lift(b)
    if(c.mob==='robot'||c.mob==='drone')parts=S.knock(c,i)
    else if(b.pieces.length>1&&(isDev(q.m)||!q.r))parts=detachPiece(c,i).map(x=>place(x,c.speed))
    else{let pl=isDev(q.m)?null:cutPlane(c,i,c.pieces[i].c,[0,0,1],0),l=pl&&splitPiece(c,i,pl);parts=(l||[c]).map(x=>place(x,c.speed))}
   }
   for(let x of parts)if(x.live&&x.rb)for(let k of x.isle)if(!k.fixed){
    let v=sub(k.p,p),d=norm(v),s=min(15,46*kg**.55*max(.1,1-d/(r*1.2))/(sqrt(k.m)*.5+1)),n=d>.05?unit(v):Y
    k.rb.applyImpulse({x:n[0]*s*k.m,y:(n[1]*.7+.5)*s*k.m,z:n[2]*s*k.m},true);x.fresh=S.now()+.7
   }
   for(let x of parts)if(x.rb)x.pieces.forEach((q,j)=>{if(q.m===8)q.T=300;if(matterList[q.m].burn>.7&&q.m!==LEAF&&near(spotOf(x,j),p)<r*.4)q.T=320});for(let x of parts)x.hot=true
  }
  let d=near(add(me.p,[0,.9,0]),p);if(d<r)hurt(70*min(1.4,kg**.4)*(1-d/r))
 }
 // ---- creatures
 function mobs(){return [...bodies.values()].filter(b=>b.mob)}
 function spawnSlime(m,x,z){
  let k=.42+Math.random()*.1,f=moveFaces(carve(lumpFaces(floor(Math.random()*5)+40,46,.93),[0,-1,0],.55,0),v=>[v[0]*k,v[1]*k*.92,v[2]*k]),b=makeBody([{m,f,o:qId}],[],[x,land.height(x,z)+.32,z],qId)
  b.mob='slime';b.ai={t:0,fuse:0};return place(b)
 }
 const joinAll=(list,p)=>{let P=[],L=[];for(let [m,at,q] of list){let x=movePiece(makeDevice(m),q||qId,at);if(P.length)L.push({a:0,b:P.length,p:mul(at,.6)});P.push(x)}return makeBody(P,L,p,qId)}
 function spawnDrone(x,z,post){
  let b=joinAll([[CORE,O],[GUN,[0,-.12,-.3],qAxis(X,-PI/2)],[BEARING,[.3,.02,0],qAxis(Z,PI/2)],[BEARING,[-.3,.02,0],qAxis(Z,-PI/2)]],[x,land.height(x,z)+6,z])
  b.mob='drone';b.post=post||{x,z};b.ai={t:2+Math.random()*2,a:Math.random()*6};return place(b)
 }
 function spawnRobot(x,z,post){
  let pool=[MOTOR,GATE,BATTERY,SWITCH,LAMP],r=()=>pool[floor(Math.random()*pool.length)]
  let b=joinAll([[ROBOT,O],[LAMP,[0,.42,0]],[r(),[.34,.12,0],qAxis(Z,PI/2)],[r(),[-.34,.12,0],qAxis(Z,PI/2)],[GATE,[0,-.05,-.24],qAxis(X,PI/2)]],[x,land.height(x,z)+.9,z])
  b.mob='robot';b.post=post||{x,z};b.ai={t:1};return place(b)
 }
 // Keep a finite garrison per site, including guards not yet spawned.
 const keyOf=m=>m.cx+','+m.cz
 function remaining(site){
  let total=site.guard==='drone'?3:site.guard==='robot'?2:0
  return max(0,total-(S.done.guards?.[keyOf(site)]||0))
 }
 function defeated(b){
  let site=b.post,left=null
  if(site?.guard===b.mob&&Number.isInteger(site.cx)&&remaining(site)>0){
   let key=keyOf(site),log=S.done.guards??={}
   log[key]=(log[key]||0)+1;left=remaining(site)
  }
  on('kill',{p:b.p,mob:b.mob,left,site})
 }
 function populate(dt){
  if((spawnClock-=dt)>0)return
  spawnClock=5+Math.random()*5
  for(let b of mobs())if(near(b.p,me.p)>62)remove(b)
  let list=mobs()
  if(rules.peace||me.p[1]>max(0,land.height(me.p[0],me.p[2]))+60)return
  // Drones and robots only ever appear inside the ancient places they guard.
  for(let site of land.landmarks(me.p[0],me.p[2])){
   if(!site.guard||hypot(site.x-me.p[0],site.z-me.p[2])>58||list.filter(b=>b.mob===site.guard&&b.post.x===site.x&&b.post.z===site.z).length>=remaining(site))continue
   for(let n=0;n<8;n++){
    let a=Math.random()*6.28,x=site.x+cos(a)*RING,z=site.z+sin(a)*RING
    if(!chunks.has(S.ck(x,z))||land.height(x,z)<.4&&site.guard==='robot'||hypot(x-me.p[0],z-me.p[2])<9)continue
    return site.guard==='drone'?spawnDrone(x,z,site):spawnRobot(x,z,site)
   }
  }
  if(list.length>=7)return
  let a=Math.random()*6.28,d=22+Math.random()*14,x=me.p[0]+cos(a)*d,z=me.p[2]+sin(a)*d,h=land.height(x,z)
  if(h<.4||!chunks.has(S.ck(x,z)))return
  let far=home(x,z),bio=land.biome(x,z),r=Math.random()
  let m=far<60||bio===2?BLUE:bio===0?(r<.6?BLUE:RED):bio===3?(r<.55?GREEN:BLUE):bio===1?(r<.55?YELLOW:RED):(r<.55?RED:YELLOW)
  spawnSlime(m,x,z)
 }
 // Nearest thing a slime likes to eat.
 function bait(b,i,p){
  let best=null,far=9
  for(let x of bodies.values())if(!x.mob)x.pieces.forEach((q,j)=>{if(q.m===FRUIT&&!q.r){let s=spotOf(x,j),d=near(s,p);if(d<far){far=d;best=s}}})
  if(hand.b?.pieces.some(q=>q.m===FRUIT)&&near(heldSpot(),p)<far)best=heldSpot()
  return best
 }
 const push=(k,v)=>k.rb.applyImpulse({x:v[0],y:v[1],z:v[2]},true)
 function slimes(b,dt){
  for(let i of b.slimes){
   let k=poseOf(b,i),q=b.pieces[i],p=spotOf(b,i),to=sub(me.p,p),d=hypot(to[0],to[2])
   if(k.fixed)continue
   if(!b.ai)b.ai={t:0,fuse:0}
   let ai=b.ai;if((ai.look=(ai.look||0)-dt)<=0){ai.look=.35;ai.food=bait(b,i,p)}
   let free=b.pieces.length===1,dir=null,strong=1
   if(ai.food){dir=sub(ai.food,p);if(free&&norm(dir)<.7)dir=null}
   else if(free&&b.mob&&!me.ride&&!rules.creative){
    if(q.m===BLUE&&d<8)dir=mul(to,-1)
    if(q.m===RED&&d<15){dir=to;strong=1.35}
    if(q.m===GREEN&&d<13)dir=to
   }
   if(b.mob&&free&&!rules.creative&&!me.ride){
    let touch=d<1.15&&abs(to[1])<1.4
    if(q.m===RED&&touch&&S.now()-me.hurt>1.1){hurt(12,p);push(k,mul(unit([to[0],0,to[2]]),-b.mass*3))}
    if(q.m===GREEN&&(d<2.1||ai.fuse)){ai.fuse+=dt;if(floor(ai.fuse*6)!==floor((ai.fuse-dt)*6))on('fuse',{p});if(ai.fuse>1.4){remove(b);explode(p,1.1);return}}
   }
   if(!free){
    // Built into something: a steady pull towards the food.
    if(ai.food){let v=unit([dir[0],0,dir[2]]),f=q.mass*13*dt;k.rb.applyImpulseAtPoint({x:v[0]*f,y:0,z:v[2]*f},scenePoint(p),true)}
    continue
   }
   if((ai.t-=dt)<=0&&abs(k.rb.linvel().y)<.7){
    ai.t=(dir?.55:1.6)+Math.random()*(dir?.3:1.8)
    let a=Math.random()*6.28,v=dir?unit([dir[0],0,dir[2]]):[cos(a),0,sin(a)],s=(dir?3.1*strong:1.4)*b.mass
    push(k,[v[0]*s,b.mass*(dir?2.9:2.1),v[2]*s]);on('hop',{p})
    let yaw=qAxis(Y,Math.atan2(-v[0],-v[2]));k.rb.setRotation({x:yaw[0],y:yaw[1],z:yaw[2],w:yaw[3]},true)
   }
  }
 }
 const scenePoint=p=>{let t=S.origin();return {x:p[0]-t[0],y:p[1],z:p[2]-t[2]}}
 // A guard fights only on its own ground. Once it or the intruder leaves, it goes back to its post.
 const GROUND=26,RING=8.5
 function duty(b,k,dt){
  let ai=b.ai,post=b.post||(b.post={x:k.p[0],z:k.p[2]}),dx=k.p[0]-post.x,dz=k.p[2]-post.z,out=hypot(dx,dz),inside=hypot(me.p[0]-post.x,me.p[2]-post.z)<GROUND
  if(out>GROUND||!inside)ai.back=true
  else if(out<GROUND*.75)ai.back=false
  // The nearest point of a ring around the building, so the way home never leads through its walls.
  let u=out>.5?[dx/out,dz/out]:[1,0],spot=[post.x+u[0]*RING,0,post.z+u[1]*RING],away=out>RING+3
  ai.lost=ai.back&&away?(ai.lost||0)+dt:0
  // Stuck behind something for too long and out of reach: a fresh guard takes its place.
  if(ai.lost>30&&near(k.p,me.p)>14){remove(b);return null}
  return {free:!ai.back,away:ai.back&&away,spot,post}
 }
 function drone(b,dt){
  let k=b.isle[0],ai=b.ai||(b.ai={t:2,a:0}),l=k.rb.linvel(),eye_=add(me.p,[0,1.1,0]),d=near(k.p,me.p),job=duty(b,k,dt);if(!job)return
  let alert=job.free&&d<32&&!me.ride&&!rules.creative,fast=job.away?5.5:3.2
  ai.a+=dt*.45
  let goal=alert?add(me.p,[cos(ai.a)*5.5,0,sin(ai.a)*5.5]):job.away?job.spot:[job.post.x+cos(ai.a*.5)*RING,0,job.post.z+sin(ai.a*.5)*RING],h=max(0,land.height(k.p[0],k.p[2]))+(alert?2.3:3.4)+sin(ai.a*3)*.3
  let want=[clip((goal[0]-k.p[0])*.9,-fast,fast),clip((h-k.p[1])*2,-3,3),clip((goal[2]-k.p[2])*.9,-fast,fast)],g=S.gravity(k.p[1])
  push(k,[(want[0]-l.x)*b.mass*2.2*dt,((want[1]-l.y)*4+g)*b.mass*dt,(want[2]-l.z)*b.mass*2.2*dt])
  let to=sub(eye_,k.p),yaw=qAxis(Y,Math.atan2(-to[0],-to[2]));if(alert)k.rb.setRotation({x:yaw[0],y:yaw[1],z:yaw[2],w:yaw[3]},true)
  if(alert&&(ai.t-=dt)<=0){ai.t=2.6+Math.random();let from=add(k.p,add(mul(unit(to),.6),[0,-.1,0]));bolts.push({p:from,source:b,from,v:mul(unit(sub(eye_,from)),13),t:3});on('beam',{p:from})}
 }
 function robot(b,dt){
  let k=b.isle[0],ai=b.ai||(b.ai={t:1}),l=k.rb.linvel(),to=sub(me.p,k.p),d=hypot(to[0],to[2]),job=duty(b,k,dt);if(!job)return
  let alert=job.free&&d<17&&!me.ride&&!rules.creative
  if(!alert&&job.away){to=sub(job.spot,k.p);to[1]=0;d=hypot(to[0],to[2])}
  if(alert||job.away){
   let v=unit([to[0],0,to[2]]),s=d>1.2?2.7:0;push(k,[(v[0]*s-l.x)*b.mass*15*dt,0,(v[2]*s-l.z)*b.mass*15*dt])
   let yaw=qAxis(Y,Math.atan2(-to[0],-to[2]));k.rb.setRotation({x:yaw[0],y:yaw[1],z:yaw[2],w:yaw[3]},true)
   if(d>1.5&&hypot(l.x,l.z)<.6&&abs(l.y)<.2&&(ai.t-=dt)<0){ai.t=1;push(k,[0,b.mass*4,0])}
   if(alert&&d<1.35&&abs(to[1])<1.8&&S.now()-me.hurt>1.2){hurt(16,k.p);on('thud',{p:k.p,m:4})}
  }
 }
 function tick(dt){
  hotClock+=dt;if(hotClock>=.2){warm(hotClock);hotClock=0}
  populate(dt)
  for(let b of [...bodies.values()]){
   if(!b.rb)continue
   if(b.slimes.length)slimes(b,dt)
   else if(b.mob==='drone')drone(read(b),dt)
   else if(b.mob==='robot')robot(read(b),dt)
  }
  for(let s of bolts){
   // Sweep the full step. A thin plate can intercept a shot even if
   // neither endpoint is inside it. Compare the first contacts in metres.
   let n=unit(s.v),reach=norm(s.v)*dt,hit=S.cover(s.p,n,reach,s.source)
   let rel=sub(add(me.p,[0,.95,0]),s.p),a=dot(rel,n),disc=.49-dot(rel,rel)+a*a
   let first=disc>=0&&a+sqrt(disc)>=0?max(0,a-sqrt(disc)):Infinity
   s.t-=dt
   if(!me.ride&&first<=reach&&first<(hit?.t??Infinity)){
    s.t=0;hurt(9,s.from||s.p)
   }else if(hit){
    s.t=0;on('thud',{p:hit.p,n:hit.n,m:hit.b?.pieces[hit.i]?.m??-1})
   }else s.p=add(s.p,mul(n,reach))
  }
  bolts=bolts.filter(s=>s.t>0)
  if(S.now()-me.hurt>9&&me.hp<100)me.hp=min(100,me.hp+dt*.7)
 }
 return {remaining,defeated,tick,hurt,explode,sparks,light,food,mobs,spawnSlime,spawnDrone,spawnRobot,bolts:()=>bolts,fires:()=>fires,warm}
}
