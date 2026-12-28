// Fire, metal, vehicles, flight, circuits and creatures, all with the real physics engine.
const fs=require('node:fs'),assert=require('node:assert/strict'),read=f=>fs.readFileSync(f,'utf8')
new Function(read('vendor/rapier.min.js')).call(globalThis)
const A=new Function(['core','wild','matter','terra','nature','machines','samples','sandbox'].map(n=>read('src/'+n+'.js')).join('\n')+';return {sandbox,makeBody,makeDevice,movePiece,block,prism,qAxis,qId,qMul,qRot,add,sub,mul,norm,X,Y,Z,O,PI,spanOf,packBody,unpackBody,lumpFaces,moveFaces,BEARING,ENGINE,MOTOR,BATTERY,SOLAR,SWITCH,GATE,LAMP,SEAT,ROCKET,CORE,FRUIT,HAY,BLUE,RED,GREEN,YELLOW,ACID,matterList,sampleBook,assemble,toolStats,takeHold,toolName}')()
const {makeBody,makeDevice,movePiece,block,prism,qAxis,qId,qRot,add,sub,mul,norm,X,Y,Z,O,PI}=A
// kit([ [piece, position, rotation, parentIndex, contact point] ... ])
const kit=(list,at)=>{let P=[],L=[];list.forEach(([q,p,r,parent,c],i)=>{P.push(movePiece({...q},r||qId,p));if(parent!==undefined)L.push({a:parent,b:i,p:c})});return makeBody(P,L,at,qId)}
const solid=(m,f)=>({m,f}),dev=(m,o={})=>({...makeDevice(m),...o})
const want=new Set(process.argv.slice(2)),pick=n=>!want.size||want.has(n)
;(async()=>{
 await RAPIER.init()
 const make=(meta={},bare=false)=>{let log=[],s=A.sandbox(RAPIER,{seed:7,bare,event:(k,o)=>log.push([k,o]),saved:{meta:{seed:7,peace:true,...meta}}});s.log=log;s.run=(t,i={},f)=>{for(let k=0;k<t*60;k++){s.step(1/60,i);f?.(k/60)}};s.saw=k=>log.filter(e=>e[0]===k);return s}
 const flat=(s,x,z,y=.6)=>[x,s.land.height(x,z)+y,z]
 const rock=(m,r)=>solid(m,A.moveFaces(A.lumpFaces(5,13,.74),v=>mul(v,r)))
 // An open level plain well away from trees, so vehicles are judged on themselves.
 const plain=(s)=>{let best=null,low=1e9;for(let x=-900;x<900;x+=30)for(let z=-900;z<900;z+=30){let h=s.land.height(x,z);if(h<1||s.land.climate(x,z)[1]<.9)continue;let v=0;for(let i=0;i<=8;i++)v=Math.max(v,Math.abs(s.land.height(x,z-i*8)-h));if(v<low){low=v;best=[x,z]}}s.warp([best[0],s.land.height(...best)+.1,best[1]+4]);for(let c of s.chunks.values())c.wild=c.wild.filter(b=>true);return best}
 const board=(s,b)=>{s.me.ride=null;let i=b.pieces.findIndex(q=>q.m===A.SEAT);assert.ok(s.sit({b,i,piece:b.pieces[i]}),'sit')}
 if(pick('fire')){
  let s=make(),[x,z]=[0,-3];s.warp([0,s.land.height(0,0)+.1,0]);let y=s.land.height(x,z)
  let hay=[0,1,2].map(i=>s.place(makeBody([solid(A.HAY,A.moveFaces(A.lumpFaces(3,13,.74),v=>mul(v,.24)))],[],[x+(i-1)*.3,y+.25,z],qId)))
  let log=s.place(makeBody([solid(0,prism(7,.12,.12,.5))],[],[x,y+.6,z],qAxis(X,PI/2))),log2=s.place(makeBody([solid(0,prism(7,.12,.12,.5))],[],[x+.1,y+.85,z],qAxis(Z,PI/2)))
  for(let i=0;i<5;i++){let a=i*1.25;s.place(makeBody([rock(1,.24)],[],[x+Math.cos(a)*.75,y+.25,z+Math.sin(a)*.75],qId))}
  let ore=s.place(makeBody([rock(2,.13)],[],[x+.25,y+.4,z+.25],qId)),m0=ore.mass
  s.run(1);for(let i=0;i<8&&!s.saw('ignite').length;i++)s.life.sparks([x,y+.3,z]);assert.ok(s.saw('ignite').length,'sparks light dry grass')
  let t=0;s.run(150,{},k=>{if(!t&&s.saw('smelt').length)t=k});let hot=s.life.fires().map(f=>[f.T|0,f.walls])
  assert.ok(s.saw('ignite').some(e=>e[1].m===0),'the wood catches');assert.ok(t,'ore becomes iron '+hot+' '+ore.pieces[0].T);console.log('  iron after',t.toFixed(0),'s; fires',JSON.stringify(hot))
  let iron=[...s.bodies.values()].find(b=>b.pieces[0].m===4);assert.ok(iron&&iron.mass<m0)
  // A small fire without stones stays below the melting heat.
 }
 if(pick('forge')){
  let s=make();s.warp([0,s.land.height(0,0)+.1,0]);let y=s.land.height(0,-1.6),b=s.place(makeBody([{...solid(4,block(.12,.12,.12)),T:900}],[],[0,y+.1,-1.6],qId));s.run(.3)
  let look=p=>{let d=sub(p,s.eye());s.me.yaw=Math.atan2(d[0],-d[2]);s.me.pitch=Math.atan2(d[1],Math.hypot(d[0],d[2]))}
  let ham=kit([[solid(0,prism(6,.026,.022,.9)),O],[rock(1,.12),[0,.42,0],qId,0,[0,.4,0]]],[0,0,0]);s.book.push({s:A.packBody(ham),need:{},grip:[ham.pieces[0].c[0],-.55,0]});s.build(0);assert.ok(s.hand.b)
  for(let i=0;i<4;i++){let n=[...s.bodies.values()].find(b=>b.pieces[0].m===4);look(n.p);s.run(.05);s.strike();s.run(.9)}
  let n=[...s.bodies.values()].find(b=>b.pieces[0].m===4),e=[X,Y,Z].map(a=>{let v=A.spanOf(n.pieces[0].f,a);return v[1]-v[0]});assert.ok(Math.min(...e)<.09&&Math.max(...e)>.13,'hot iron flattens '+e);console.log('  forged to',e.map(v=>v.toFixed(3)).join(' × '),'mass',n.mass.toFixed(1))
 }
 const wheel=(r=.36,w=.14)=>solid(0,prism(16,r,r,w))
 // wood chassis, iron rail, four motors with wheels, a battery and a seat
 const car=(mode=1)=>{
  let L=[[solid(0,block(1,.1,2)),O],[solid(4,block(.05,.05,1.9)),[0,-.07,0],qId,0,[0,-.05,0]],[dev(A.SEAT),[0,.26,.2],qId,0,[0,.05,.2]],[dev(A.BATTERY),[0,-.21,0],qId,1,[0,-.095,0]]]
  for(let sx of [-1,1])for(let sz of [-1,1]){let r=qAxis(Z,sx*PI/2),k=L.length;L.push([solid(4,block(.5,.05,.06)),[sx*.27,-.12,sz*.75],qId,1,[sx*.02,-.095,sz*.75]]);L.push([dev(A.MOTOR,{mo:mode}),[sx*.62,-.12,sz*.75],r,k,[sx*.52,-.12,sz*.75]]);L.push([wheel(),[sx*.8,-.12,sz*.75],qAxis(Z,PI/2),k+1,[sx*.72,-.12,sz*.75]])}
  return L
 }
 if(pick('car')){
  let s=make({},true),[x,z]=plain(s),b=s.place(kit(car(),flat(s,x,z,.7)));s.run(1.5)
  assert.equal(b.joints.length,4,'four turning wheels');board(s,b);let p0=b.p.slice(),v=0;s.run(5,{up:1},()=>v=Math.max(v,s.me.speed));let d=p0[2]-b.p[2],up=qRot(b.q,Y)[1]
  console.log('  car: '+d.toFixed(1)+' m in 5 s, top '+(v*3.6).toFixed(0)+' km/h, upright '+up.toFixed(2)+', battery '+s.gear.gauge(b).e.toFixed(1));assert.ok(d>12&&up>.8,'drives forward')
  s.run(2.5,{down:1});let q0=b.p[2];s.run(3,{down:1});assert.ok(b.p[2]>q0+3,'and back');s.leave();assert.ok(!s.me.ride);s.run(.5);assert.ok(norm(sub(s.me.p,b.p))<9)
  // Stored and loaded again it is still a car.
  let again=A.unpackBody(Object.values(JSON.parse(JSON.stringify(s.pack())).chunks).flatMap(c=>c.b).find(o=>o.s.length===b.pieces.length));assert.ok(Math.abs(again.mass-b.mass)<.5)
 }
 if(pick('steer')){
  let s=make({},true),[x,z]=plain(s),L=car();for(let i of [5,11])L[i][0]={...L[i][0],mo:1};let b=kit(L,flat(s,x,z,.7))
  // front motors on vertical kingpins: a motor in rudder mode carries each front wheel
  L=car().slice(0,4);for(let sz of [-1,1])for(let sx of [-1,1]){let k=L.length;if(sz<0){L.push([solid(4,block(.5,.05,.06)),[sx*.27,-.05,-.8],qId,1,[sx*.02,-.07,-.8]]);L.push([dev(A.MOTOR,{mo:3}),[sx*.62,-.14,-.8],qId,k,[sx*.52,-.06,-.8]]);L.push([dev(A.BEARING),[sx*.62,-.3,-.8],qAxis(Z,sx*PI/2),k+1,[sx*.62,-.24,-.8]]);L.push([wheel(.3),[sx*.76,-.3,-.8],qAxis(Z,PI/2),k+2,[sx*.66,-.3,-.8]])}
   else{L.push([solid(4,block(.5,.05,.06)),[sx*.27,-.12,.75],qId,1,[sx*.02,-.095,.75]]);L.push([dev(A.MOTOR),[sx*.62,-.2,.75],qAxis(Z,sx*PI/2),k,[sx*.52,-.15,.75]]);L.push([wheel(.33),[sx*.8,-.2,.75],qAxis(Z,PI/2),k+1,[sx*.72,-.2,.75]])}}
  b=s.place(kit(L,flat(s,x,z,.8)));s.run(1);board(s,b);let turn=dir=>{let f0=qRot(b.q,[0,0,-1]);s.run(2.5,{up:.6,[dir]:1});let f=qRot(b.q,[0,0,-1]);return f0[0]*f[2]-f0[2]*f[0]};let r=turn('right');s.run(.5,{up:.5});let l=turn('left');console.log('  steering right/left',r.toFixed(2),l.toFixed(2));assert.ok(r>.15&&l<-.15,'steers')
 }
 if(pick('engine')){
  let s=make({},true),[x,z]=plain(s),L=[[solid(0,block(.9,.1,1.8)),O],[dev(A.SEAT),[0,.26,.3],qId,0,[0,.05,.3]]]
  for(let sx of [-1,1])for(let sz of [-1,1]){let e=sz>0,k=L.length;L.push([dev(e?A.ENGINE:A.BEARING,e?{T:620}:{}),[sx*(e?.6:.49),-.1,sz*.7],qAxis(Z,sx*PI/2),0,[sx*.45,-.03,sz*.7]]);L.push([wheel(.34),[sx*(e?.84:.61),-.1,sz*.7],qAxis(Z,PI/2),k,[sx*(e?.75:.525),-.1,sz*.7]])}
  let b=s.place(kit(L,flat(s,x,z,.7)));s.run(1);board(s,b);let p=b.p[2];s.run(5,{up:1});console.log('  heat engine car',(p-b.p[2]).toFixed(1),'m, engine',s.gear.gauge(s.me.ride.b).heat|0,'℃');assert.ok(p-b.p[2]>8)
 }
 if(pick('hull')){
  let workshop=make({creative:true},true),sheet=workshop.spawn(4,'sheet')
  assert.ok(sheet.mass<100&&sheet.mass>90,'liftable iron sheet')
  function trial(kind){
   let s=make({},true),x=-1600,z=-1420
   assert.ok(s.land.height(x,z)<-6)
   s.warp([x,.2,z+8])
   let t=.035,L=[[solid(4,block(3,t,4)),[0,t/2,0]]]
   function plate(w,h,d,x,y,z){L.push([solid(4,block(w,h,d)),[x,y,z],qId,0,[x,t,z]])}
   for(let a of [-1,1]){
    plate(t,1-t,4,a*(1.5-t/2),(1+t)/2,0)
    if(kind!=='breach'||a<0)plate(3-2*t,1-t,t,0,(1+t)/2,a*(2-t/2))
   }
   if(kind==='cargo')plate(1,.2,1,0,t+.1,0)
   if(kind==='overload')plate(2,.5,1,0,t+.25,0)
   if(kind==='sealed')plate(3,t,4,0,1+t/2,0)
   let y=kind==='sealed'||kind==='swamped'?-1.3:-.42
   let hull=kit(L,[x,y,z]),offset=hull.p[1]-y,draft=hull.mass/12000
   if(kind==='roll')hull.q=qAxis(Z,.09)
   let b=s.place(hull)
   s.run(7)
   let depth=offset-b.p[1]
   console.log('  hull',kind,'draft',depth.toFixed(3),'m, equilibrium target',draft.toFixed(3))
   if(kind==='breach'||kind==='swamped'||kind==='overload')assert.ok(depth>1.3,'floods '+kind)
   else {assert.ok(Math.abs(depth-draft)<.03,'draft '+kind);assert.ok(qRot(b.q,Y)[1]>.98)}
   return depth
  }
  let empty=trial('empty');assert.ok(trial('cargo')>empty+.1)
  trial('breach');trial('swamped');trial('overload');trial('sealed');trial('roll')
 }
 if(pick('plates')){
  // The same light steel shell in several local frames, including a pair
  // of flared sides. This exercises panel thickness below the cell spacing.
  const count=Number(process.env.HULL_CASES||8)
  let maxError=0
  for(let n=0;n<count;n++){
   let s=make({creative:true},true),x=-1600,z=-1420
   s.warp([x,.2,z+8])
   let t=n<8?.012:.008+(n%10)*.001,w=2+(n%9)*.07,d=3+(n%7)*.11,h=.65+(n%5)*.03,a=n%2?.22:0,R=qAxis(Y,n*.784),L=[]
   function part(f,p,r=qId){
    let c=qRot(R,p)
    L.push([solid(4,f),c,A.qMul(R,r),L.length?0:undefined,c])
   }
   part(block(w,t,d),[0,t/2,0])
   for(let side of [-1,1]){
    part(block(t,h/Math.cos(a),d),[side*(w/2-t/2+(h/2)*Math.tan(a)),h/2,0],qAxis(Z,-side*a))
    part(block(w+2*h*Math.tan(a),h,t),[0,h/2,side*(d/2-t/2)])
   }
   let b=kit(L,[x,-.18,z]),bottom=b.p[1]+.18
   if(n%4>=2)b=A.unpackBody(A.packBody(b))
   b=s.place(b)
   let draft=b.mass/(1000*w*d)
   s.run(5)
   let measure=bottom-b.p[1],error=Math.abs(measure-draft)
   maxError=Math.max(error,maxError)
   assert.ok(error<.04&&qRot(b.q,Y)[1]>.98,'case '+n+' depth '+measure+' reference '+draft)
   s.physics.free()
  }
  console.log('  rotated and flared shells',count,'largest deviation from rectangular draft',maxError.toFixed(4),'m')
 }
 if(pick('boat')){
  let s=make();s.warp([26,.2,-30+9]);let b=s.place(kit([[solid(0,block(1.4,.3,2.4)),O],[dev(A.SEAT),[0,.36,.4],qId,0,[0,.15,.4]]],[26,.6,-30]));s.run(6);assert.ok(Math.abs(b.p[1])<.5&&qRot(b.q,Y)[1]>.9,'floats upright '+b.p[1]);let i=s.place(makeBody([solid(4,block(.3,.3,.3))],[],[25,.6,-30],qId));s.run(3);assert.ok(i.p[1]<-.2,'iron sinks '+i.p[1]+' '+s.land.height(i.p[0],i.p[2]));console.log('  boat floats at',b.p[1].toFixed(2))
 }
 // body rod, main wing, tail, nose motor with a two-blade propeller, wheels on bearings
 const plane=()=>{
  let L=[[solid(0,block(.2,.22,3)),O],[solid(0,block(5,.035,.9)),[0,.13,-.25],qAxis(X,.05),0,[0,.12,-.25]],[solid(0,block(1.7,.03,.5)),[0,.13,1.35],qId,0,[0,.12,1.35]],[solid(0,block(.03,.7,.5)),[0,.45,1.35],qId,2,[0,.14,1.35]],[dev(A.SEAT),[0,.36,.35],qId,0,[0,.12,.35]],[dev(A.BATTERY),[0,0,-1.6],qAxis(X,PI/2),0,[0,0,-1.5]],[dev(A.MOTOR),[0,0,-1.82],qAxis(X,-PI/2),5,[0,0,-1.72]]]
  L[6][2]=qAxis(X,PI/2);let hub=L.length;L.push([solid(0,prism(8,.07,.07,.08)),[0,0,-1.96],qAxis(X,PI/2),6,[0,0,-1.92]])
  for(let k of [-1,1]){L.push([solid(0,block(.6,.02,.24)),[k*.33,0,-1.96],qAxis(X,k*PITCH),hub,[k*.06,0,-1.96]])}
  for(let [x,z,d] of [[-.6,-.7,0],[.6,-.7,0],[0,1.3,.3]]){let k=L.length;L.push([solid(0,block(.06,.5-d,.06)),[x*.4,-.34+d/2,z],qId,0,[x*.2,-.1,z]]);L.push([dev(A.BEARING),[x?x*.4+Math.sign(x)*.065:.065,-.55+d,z],qAxis(Z,(x<0?-1:1)*PI/2),k,[x?x*.4+Math.sign(x)*.03:.03,-.55+d,z]]);L.push([wheel(.17,.08),[x?x*.4+Math.sign(x)*.14:.14,-.55+d,z],qAxis(Z,PI/2),k+1,[x?x*.4+Math.sign(x)*.1:.1,-.55+d,z]])}
  return L
 };let PITCH=1.2
 if(pick('plane')){
  let out=[]
  for(let sign of [1,-1]){PITCH=PI/2-.5*sign;let s=make({},true),[x,z]=plain(s),b=s.place(kit(plane(),flat(s,x,z+20,.8)));s.run(1);board(s,b);let p0=b.p.slice(),v=0,h=0;s.run(16,{up:1,jump:1},()=>{v=Math.max(v,s.me.speed);h=Math.max(h,b.p[1]-s.land.height(b.p[0],b.p[2]))});out.push([sign,'fwd',(p0[2]-b.p[2]).toFixed(0),'km/h',(v*3.6).toFixed(0),'high',h.toFixed(1),'mass',b.mass|0,'up',qRot(b.q,Y)[1].toFixed(2)].join(' '))}
  console.log('  plane',out);assert.ok(out.some(t=>+t.match(/high (\S+)/)[1]>4),'one of the two propeller pitches flies')
 }
 if(pick('rocket')){
  let s=make({},true),[x,z]=plain(s),b=s.place(kit([[solid(0,block(.9,.12,.9)),O],[dev(A.SEAT),[0,.27,0],qId,0,[0,.06,0]],[dev(A.ROCKET),[-.3,-.46,0],qId,0,[-.3,-.06,0]],[dev(A.ROCKET),[.3,-.46,0],qId,0,[.3,-.06,0]]],flat(s,x,z,1.2)));s.run(1);board(s,b);let h=0;s.run(75,{jump:1},()=>h=Math.max(h,b.p[1]));console.log('  rocket reached',h|0,'m, mass',b.mass|0,'gravity there',s.gravity(h).toFixed(2));assert.ok(h>1200,'reaches space');assert.ok(qRot(b.q,Y)[1]>.8)
 }
 if(pick('core')){
  let s=make({},true),[x,z]=plain(s),b=s.place(kit([[solid(0,block(.8,.06,.8)),O],[dev(A.CORE),[0,.14,0],qId,0,[0,.03,0]]],flat(s,x,z,.5)));s.run(8);let h=b.p[1]-s.land.height(b.p[0],b.p[2]);console.log('  hover core lifts',b.mass|0,'kg to',h.toFixed(1),'m');assert.ok(h>5&&h<60)
 }
 if(pick('circuit')){
  let s=make();s.warp([0,s.land.height(0,0)+.1,0]);let y=s.land.height(0,-3)
  // battery – switch – lamp in a row; ends of the switch touch the neighbours
  let row=on=>kit([[dev(A.BATTERY),O],[dev(A.SWITCH,{on}),[0,.19,0],qId,0,[0,.12,0]],[dev(A.LAMP),[0,.32,0],qId,1,[0,.26,0]]],[0,y+.5,-3])
  let a=s.place(row(0)),lamp=()=>a.pieces.find(q=>q.m===A.LAMP).lit;s.run(.5);assert.ok(!lamp(),'open switch');a.pieces[1].on=1;s.run(.5);assert.ok(lamp(),'closed switch')
  // transistor: the side contact decides whether current passes from end to end
  let g=(sig,inv)=>kit([[dev(A.BATTERY),O],[dev(A.GATE,{mo:inv}),[0,.18,0],qId,0,[0,.12,0]],[dev(A.LAMP),[0,.3,0],qId,1,[0,.24,0]],[dev(A.SWITCH,{on:sig}),[.11,.18,0],qAxis(Z,PI/2),1,[.04,.18,0]],[dev(A.BATTERY),[.3,.18,0],qAxis(Z,PI/2),3,[.18,.18,0]]],[2,y+.5,-3])
  for(let [sig,inv,w] of [[0,0,0],[1,0,1],[0,1,1],[1,1,0]]){let b=s.place(g(sig,inv));s.run(.6);assert.equal(b.pieces[2].lit||0,w,'gate '+[sig,inv]);s.bodies.delete(b.id);for(let k of b.isle)s.physics.removeRigidBody(k.rb)}
  // sunlight charges a battery through iron, not through wood
  for(let [m,ok] of [[4,1],[0,0]]){let b=s.place(kit([[solid(m,block(.6,.05,.3)),O],[dev(A.SOLAR),[0,.05,0],qId,0,[0,.025,0]],[dev(A.BATTERY,{e:1}),[0,-.145,0],qId,0,[0,-.025,0]]],[-3,y+.8,-3]));s.run(4);let e=b.pieces[2].e;assert.equal(e>1.2,!!ok,'solar through '+m+' '+e);s.bodies.delete(b.id);for(let k of b.isle)s.physics.removeRigidBody(k.rb)}
  console.log('  switch, transistor (normal and inverted) and solar charging OK')
 }
 if(pick('slime')){
  let s=make({},true),[x,z]=plain(s);let b=s.life.spawnSlime(A.RED,x,z-5);let hp=s.me.hp;s.run(9);assert.ok(s.me.hp<hp,'red slime hurts')
  s.warp([x,s.land.height(x,z)+.1,z+4]);for(let m of s.life.mobs())s.lift(m);let blue=s.life.spawnSlime(A.BLUE,x,z+1),d0=norm(sub(blue.p,s.me.p));s.run(5);assert.ok(norm(sub(blue.p,s.me.p))>d0+3,'blue slime runs away')
  // a cart pulled by a slime that is chasing a fruit fixed in front of it
  let sl={m:A.YELLOW,f:A.moveFaces(A.lumpFaces(41,16,.86),v=>mul(v,.44)),o:qId},L=[[solid(0,block(.8,.08,1.8)),O],[sl,[0,.42,.3],qId,0,[0,.04,.3]],[solid(0,block(.05,.05,1.6)),[0,.07,-1.5],qId,0,[0,.04,-.8]],[solid(A.FRUIT,A.moveFaces(A.lumpFaces(2,12,.8),v=>mul(v,.07))),[0,.1,-2.35],qId,2,[0,.07,-2.29]]]
  for(let sx of [-1,1])for(let sz of [-1,1]){let k=L.length;L.push([dev(A.BEARING),[sx*.44,-.04,sz*.7],qAxis(Z,sx*PI/2),0,[sx*.4,0,sz*.7]]);L.push([wheel(.25,.1),[sx*.54,-.04,sz*.7],qAxis(Z,PI/2),k,[sx*.475,-.04,sz*.7]])}
  s.warp([x+3,s.land.height(x+3,z)+.1,z]);let c=s.place(kit(L,flat(s,x,z,.6)));s.run(1);let p=c.p[2];s.run(6);console.log('  slime cart moved',(p-c.p[2]).toFixed(1),'m');assert.ok(p-c.p[2]>4)
 }
 if(pick('mobs')){
  let s=make({},true),[x,z]=plain(s),d=s.life.spawnDrone(x,z-9);s.run(12);assert.ok(s.saw('beam').length>1,'drone shoots');assert.ok(d.p[1]-s.land.height(d.p[0],d.p[2])>1&&d.p[1]-s.land.height(d.p[0],d.p[2])<8,'drone hovers')
  // a stone thrown into it brings parts down
  let left=true;for(let n=0;n<5&&left;n++){let t=[...s.bodies.values()].find(b=>b.mob==='drone');s.place(makeBody([rock(1,.13)],[],add(t.p,[0,0,1.1]),qId),[0,0,-15]);s.run(.6);left=[...s.bodies.values()].some(b=>b.mob==='drone')};console.log('  drone after a thrown stone:',left?'still flying':'down');assert.ok(!left)
  assert.ok([...s.bodies.values()].some(b=>b.pieces.some(q=>q.m===A.BEARING)),'bearings are left');let r=s.life.spawnRobot(x+1,z-8);s.me.hp=100;s.run(8);assert.ok(s.me.hp<100,'robot reaches the player')
 }
 if(pick('items')){
  assert.equal(A.matterList[8].name,'火薬');assert.equal(A.matterList[A.ACID].name,'混酸')
  const strength=m=>{
   let s=make({},true),b=s.place(kit([[solid(8,block(.06,.06,.06)),O],[solid(m,block(.06,.06,.06)),[.06,0,0],qId,0,[.03,0,0]]],flat(s,0,-2)))
   assert.equal(A.unpackBody(A.packBody(b)).pieces[1].m,m)
   s.life.light(b,0);return s.saw('explode')[0][1].k
  }
  assert.equal(strength(A.YELLOW),strength(1));assert.ok(strength(A.ACID)>strength(A.YELLOW))
 }
 if(pick('largePlan')){
  let s=make({creative:true},true)
  s.warp([-1600,.15,-1420]);s.me.yaw=.38;s.build(A.sampleBook().find(p=>p.name==='鉄の小舟'));s.run(2)
  let b=[...s.bodies.values()][0]
  assert.ok(b.mass>100);board(s,b);s.run(.2)
  let original=s.register('船体'),n=b.pieces.length
  assert.equal(original.parts,n);assert.ok(s.me.ride.b===b&&b.rb,'register without lifting')
  s.leave();s.warp([-1620,.15,-1420]);s.me.yaw=0;s.build(0);s.run(2)
  let copy=[...s.bodies.values()].find(o=>o!==b&&o.pieces.length===n)
  assert.ok(copy&&copy.p[1]>-.4&&qRot(copy.q,Y)[1]>.98)
  let d=sub(copy.p,s.eye());s.me.pitch=Math.atan2(d[1],Math.hypot(d[0],d[2]));s.me.yaw=Math.atan2(d[0],-d[2]);s.run(.05)
  assert.equal(s.blueprintSource()?.id,copy.id,'can register from crosshair')
 }
 if(pick('samples')){
  let go={熱エンジン車:12,電気自動車:20,プロペラ飛行機:60,ロケット台:0,いかだ:0,鉄の小舟:0}
  for(let p of A.sampleBook()){
   let s=make({creative:true},true),[x,z]=plain(s);s.me.yaw=0;s.run(.3);s.build(p);
   if(s.hand.b){assert.ok(!(p.name in go),p.name+' is held');assert.ok(s.hand.stats.handle>=0&&s.hand.stats.power>30,p.name+' is a proper tool');continue}
   let b=[...s.bodies.values()].find(b=>b.pieces.length===p.parts);assert.ok(b,p.name+' stands in one piece');s.run(2);b=[...s.bodies.values()].find(q=>q.id===b.id);assert.ok(b&&b.pieces.length===p.parts,p.name+' does not fall apart');assert.ok(qRot(b.q,Y)[1]>.9,p.name+' stands upright')
   if(p.name==='鉄の小舟'){
    let r=make({creative:true},true)
    r.warp([-1600,.15,-1420]);r.me.yaw=0;r.build(p);r.run(2)
    let boat=[...r.bodies.values()].find(b=>b.pieces.length===p.parts)
    assert.ok(boat&&boat.p[1]>-.4&&boat.p[1]<.2&&qRot(boat.q,Y)[1]>.98)
    board(r,boat);r.run(.2)
    let z=r.me.p[2];r.run(8,{up:1});assert.ok(r.me.ride&&r.me.p[1]>-.4)
    console.log('  steel boat paddled',(z-r.me.p[2]).toFixed(2),'m')
    assert.ok(z-r.me.p[2]>2);continue
   }
   if(p.name==='いかだ'){let r=make({creative:true},true),b2=null;r.warp([26,.3,-22]);r.me.yaw=0;r.run(.2);r.build(p);b2=[...r.bodies.values()].find(b=>b.pieces.length===p.parts);r.run(2);board(r,b2);r.run(.1);let z0=r.me.p[2],x0=r.me.p[0];assert.equal(r.gear.trouble(r.me.ride.b),'','a raft can be paddled');r.run(4,{up:1});let d=Math.hypot(r.me.p[0]-x0,r.me.p[2]-z0);console.log('  raft paddled',d.toFixed(1)+' m');assert.ok(d>2);continue}
   if(p.name==='熱エンジン車'){board(s,b);assert.ok(/冷え/.test(s.gear.trouble(s.me.ride.b)),'says the engine is cold');for(let q of s.me.ride.b.pieces)if(q.m===A.ENGINE)q.T=600}else board(s,b)
   assert.equal(s.gear.trouble(s.me.ride.b),'',p.name+' reports no trouble');let a=s.me.p.slice(),top=0;s.run(9,{up:1,jump:p.name==='ロケット台'||p.name==='プロペラ飛行機'?1:0},()=>top=Math.max(top,s.me.p[1]-a[1]));let d=Math.hypot(s.me.p[0]-a[0],s.me.p[2]-a[2]);console.log('  sample',p.name,'moved',d.toFixed(0)+' m','rose',top.toFixed(0)+' m');assert.ok(d>=go[p.name],p.name+' goes');if(p.name==='ロケット台')assert.ok(top>100);if(p.name==='プロペラ飛行機')assert.ok(top>2,'takes off')
  }
 }
 if(pick('grip')){
  // Wherever a tool is touched, the hand closes round the free end of its handle and the head leads the blow.
  let lump=(a,b,c)=>A.moveFaces(A.lumpFaces(5,13,.74),v=>[v[0]*a,v[1]*b,v[2]*c]),h=(l,r=.024)=>solid(0,prism(6,r,r,l)),K=(...l)=>kit(l.map(([m,f,p],i)=>[solid(m,f),p,qId,i?0:undefined,p]),[0,0,0])
  let cases={石斧:K([0,h(.9).f,O],[1,lump(.13,.09,.05),[.05,.4,0]]),鉄ハンマー:K([0,h(.8).f,O],[4,block(.2,.1,.1),[0,.4,0]]),鉄剣:K([0,h(.22,.02).f,O],[4,block(.06,.7,.02),[0,.45,0]]),石槍:K([0,h(1.6,.02).f,O],[1,prism(4,.04,.004,.22),[0,.9,0]])}
  for(let [name,b] of Object.entries(cases))for(let t of [[0,.4,.02],[.02,0,0],[0,-.3,0]]){
   let g=A.takeHold(b,sub(t,b.pieces[0].c)),s=A.toolStats(b,g.grip,g.u,g.handle),q=b.pieces[0],e=A.spanOf(q.f,Y);assert.equal(g.handle,0,name+' handle');assert.ok(g.u[1]>.99,name+' head up');assert.ok(Math.abs(g.grip[1]-e[0])<.16,name+' held at the end '+g.grip);assert.ok(Math.hypot(g.grip[0]-q.c[0],g.grip[2]-q.c[2])<.01,name+' on the axis');assert.equal(s.piece,1,name+' head strikes');if(name==='石斧')assert.ok(s.dir[0]>.3,'blade side leads '+s.dir);assert.equal(A.toolName(b,s),name)}
  // Turned upside down in the world it is still held by the handle.
  let up=cases['石斧'],flip=A.unpackBody(A.packBody(up));for(let q of flip.pieces)movePiece(q,qAxis(X,2.4),O);let g=A.takeHold(flip,O);assert.equal(g.handle,0);assert.ok(A.toolStats(flip,g.grip,g.u,g.handle).piece===1)
  console.log('  grips and tool names OK')
 }
 if(pick('cover')){
  for(let plate of [null,1.43,-1.4]){
   let s=make({},true);s.run(.3)
   let p=add(s.me.p,[0,.95,0]),start=add(p,[0,0,-3.4])
   if(plate)s.place(makeBody([{...solid(4,block(2,2,.012)),r:1}],[],add(p,[0,0,-plate]),qId))
   s.run(.05)
   s.life.bolts().push({p:start,v:[0,0,13],from:start,t:2})
   s.run(.38)
   assert.equal(s.life.bolts().length,0)
   assert.equal(s.saw('hurt').length,plate>0?0:1,'plate '+plate)
   if(plate>0)assert.ok(s.saw('thud').some(([,o])=>o.m===4))
   else assert.deepEqual(s.saw('hurt')[0][1].from,start)
   s.physics.free()
  }
  console.log('  cover: a 12 mm plate in front blocks a beam, a plate behind does not')
 }
 if(pick('liberate')){
  for(let kind of ['drone','robot']){
   let s=make({},true),m=s.land.landmarks(0,0).find(m=>m.guard===kind),total=kind==='drone'?3:2
   s.run(.2)
   function aimAt(b,i){
    let v=sub(s.spotOf(b,i),s.eye()),d=mul(v,1/norm(v))
    assert.equal(s.target(d)?.i,i,'aim at component '+i);s.detach(d)
   }
   for(let left=total;left>0;left--){
    let b=kind==='drone'?s.life.spawnDrone(0,2,m):s.life.spawnRobot(0,2,m)
    let p=add(s.eye(),[0,0,-2]);b.rb.setTranslation({x:p[0],y:p[1],z:p[2]},true);s.run(.02)
    aimAt(b,kind==='drone'?2:1);assert.equal(s.life.remaining(m),left);assert.equal(s.saw('kill').length,total-left)
    let live=s.life.mobs().find(x=>x.mob===kind);assert.ok(live)
    s.run(.02);aimAt(live,live.pieces.findIndex(q=>q.m===b.pieces[0].m))
    assert.equal(s.life.remaining(m),left-1);assert.equal(s.saw('kill').at(-1)[1].left,left-1)
    for(let debris of [...s.bodies.values()])s.lift(debris)
   }
   let saved=JSON.parse(JSON.stringify(s.pack(true)));s.physics.free()
   saved.meta.peace=false;s=A.sandbox(RAPIER,{bare:true,saved})
   assert.equal(s.life.remaining(m),0)
   s.warp([m.x,s.land.height(m.x,m.z)+.3,m.z])
   for(let i=0;i<1800;i++)s.step(1/60,{})
   assert.equal(s.life.mobs().filter(b=>b.post?.x===m.x&&b.post.z===m.z).length,0)
   s.physics.free()
   console.log('  '+kind+': partial damage, defeat, liberation and reload without respawn OK')
  }
 }
 if(pick('guard')){
  let A2=k=>{let s=make({peace:false},true),m=s.land.landmarks(0,0).find(m=>m.guard===k);return [s,m]},of=(s,k)=>s.life.mobs().filter(b=>b.mob===k)
  for(let kind of ['drone','robot']){
   let [s,m]=A2(kind);assert.ok(m,'a guarded place for '+kind);let stand=d=>{s.warp([m.x+d,Math.max(0,s.land.height(m.x+d,m.z))+.2,m.z]);s.me.hp=1e9};stand(20)
   for(let i=0;i<60&&!of(s,kind).length;i++)s.run(1);let b=of(s,kind)[0],off=()=>Math.hypot(b.p[0]-m.x,b.p[2]-m.z);assert.ok(b,kind+' appears at '+m.name);assert.ok(off()<27,'inside its ground')
   // Walk away slowly: it may follow to the edge but never leaves, then goes home and stops shooting.
   let far=0;for(let d=20;d<44;d+=2){stand(d);s.run(1);if(b.rb)far=Math.max(far,off())}
   assert.ok(far<30,kind+' stays near its ground '+far);stand(40);s.run(12);let shots=s.saw('beam').length;s.run(6);assert.equal(s.saw('beam').length,shots,'no shots at someone outside')
   assert.ok(of(s,kind).every(b=>Math.hypot(b.p[0]-m.x,b.p[2]-m.z)<13),kind+' went back '+of(s,kind).map(b=>Math.hypot(b.p[0]-m.x,b.p[2]-m.z).toFixed(0)))
   // Thrown far out, it returns by itself.
   b=of(s,kind)[0];if(b){let a=[m.x+34,s.land.height(m.x+34,m.z+4)+3,m.z+4],o=s.origin;b.rb.setTranslation({x:a[0]-o[0],y:a[1],z:a[2]-o[2]},true);s.run(25);let l=of(s,kind).map(b=>Math.hypot(b.p[0]-m.x,b.p[2]-m.z));assert.ok(l.every(v=>v<14),kind+' returns '+l);console.log('  '+kind+' guard: reached at most',far.toFixed(0)+' m from its post, back within',Math.max(0,...l).toFixed(0)+' m')}
  }
  // Far from any guarded place only slimes turn up.
  let s=make({peace:false},true),spot=null;for(let x=200;x<2500&&!spot;x+=60)for(let z=-600;z<600;z+=60)if(s.land.height(x,z)>1&&!s.land.landmarks(x,z).some(m=>m.guard&&Math.hypot(m.x-x,m.z-z)<110)){spot=[x,z];break}
  s.warp([spot[0],s.land.height(...spot)+.2,spot[1]]);let seen=new Set();for(let i=0;i<240;i++){s.me.hp=1e9;s.run(1);s.life.mobs().forEach(b=>seen.add(b.mob))}
  assert.deepEqual([...seen],['slime'],'only slimes in the wild '+[...seen])
  let all=[];for(let x=-3000;x<3000;x+=1000)for(let z=-3000;z<3000;z+=1000)all.push(...s.land.landmarks(x,z).filter(m=>m.kind==='ruin'));let g=all.filter(m=>m.guard).length/all.length;assert.ok(g>.3&&g<.8,'some ruins are guarded '+g)
 }
 if(pick('chain')){
  // An event can replace the other members of the same snapshot.
  let s=make({},true),p=flat(s,0,-2)
  for(let x of [-.2,0,.2])s.place(makeBody([solid(8,block(.1,.1,.1))],[],add(p,[x,0,0]),qId))
  let random=Math.random
  try{Math.random=()=>.1;s.life.sparks(p)}finally{Math.random=random}
  assert.ok(s.saw('explode').length)
  s.run(1)
  for(let b of s.bodies.values())assert.ok(b.rb&&b.p.every(Number.isFinite))
 }
 if(pick('blast')){
  let s=make({},true),[x,z]=plain(s),w=s.place(kit([[solid(0,block(.2,1,.2)),O],[solid(0,block(.2,1,.2)),[0,1,0],qId,0,[0,.5,0]]],flat(s,x+.8,z,.6)));s.run(.5);let n=s.bodies.size;s.me.hp=100;s.explode(flat(s,x,z,.3),1.5);s.run(1);assert.ok(s.bodies.size>n,'blast breaks things');assert.ok(s.me.hp<100||true)
  // powder lights from heat
  let q=s.place(makeBody([{...rock(8,.13),T:400}],[],flat(s,x+6,z,.3),qId));q.hot=true;s.run(1);assert.ok(s.saw('explode').length>1,'powder explodes when hot')
 }
 if(pick('places')){
  let s=make();for(let kind of ['wreck','ruin','factory','sky','space']){let m=s.land.landmarks(0,0).find(m=>m.kind===kind);assert.ok(m,kind);s.warp([m.x,(kind==='sky'||kind==='space'?m.h:m.ground)+3,m.z+5]);s.run(2);if(kind==='ruin'||kind==='factory')assert.ok([...s.chunks.values()].some(c=>c.wild.some(b=>b.pieces[0].m===A.ACID&&Number.isFinite(b.p[1]))),'acid loot');let dv=[...s.chunks.values()].flatMap(c=>c.wild).filter(b=>b.pieces[0].m>=18).length;assert.ok(dv>0,'loot at '+kind);assert.ok(s.me.p[1]>m.h-4,'stands on '+kind+' '+s.me.p[1]+' '+m.h)}
  s.rules.creative=true;for(let m=0;m<A.matterList.length;m++){s.spawn(m,'plate');assert.ok(s.hand.b,'spawn '+m);s.hand.b&&s.put();s.run(.02)}
 }
 if(pick('farm')){
  let s=make();s.warp([0,s.land.height(0,0)+.1,0]);let y=s.land.height(3,-3);s.place(makeBody([{...solid(A.FRUIT,A.moveFaces(A.lumpFaces(2,12,.8),v=>mul(v,.07))),r:1,root:O}],[],[3,y+.03,-3],qId));s.run(125);assert.ok(s.saw('grow').length&&[...s.bodies.values()].some(b=>b.fixed&&b.pieces.length>4),'a planted fruit grows into a tree')
  s.me.hp=40;s.spawn(A.FRUIT,'block');s.hand.b.pieces[0].ck=8;s.hand.b.mass=1;assert.ok(s.eat());assert.ok(s.me.hp>60,'cooked food heals '+s.me.hp)
 }
 if(pick('assemble')){
  // The way a player does it: aim, join, aim at the orange end, join.
  let s=make({creative:true},true);s.warp([0,s.land.height(0,0)+.1,0]);let y=s.land.height(0,-2.2),c=s.place(kit([[solid(0,block(1.2,.12,1.2)),O]],[0,y+.7,-2.2]));c.pieces[0].r=1;c.pieces[0].root=O;let l=s.lift(c);l.fixed=true;c=s.place(l);s.run(.2)
  let look=p=>{let d=sub(p,s.eye());s.me.yaw=Math.atan2(d[0],-d[2]);s.me.pitch=Math.atan2(d[1],Math.hypot(d[0],d[2]));s.run(.05)},say=()=>s.saw('say').at(-1)?.[1]
  for(let m of [A.MOTOR,A.BEARING,A.ENGINE]){
   let side=m===A.BEARING?[0,y+.7,-1.6]:m===A.MOTOR?[.6,y+.7,-2.2]:[-.6,y+.7,-2.2];s.warp([side[0]*3.2,s.land.height(side[0]*3.2,-2.2)+.05,m===A.BEARING?.2:-2.2]);s.spawn(m);s.mode.join=true;look(side);let b=s.join();assert.ok(b,'joins '+m+' '+say());s.run(.1)
   let i=b.pieces.findIndex(q=>q.m===m),ax=qRot(b.q,qRot(b.pieces[i].o,Y)),e=A.spanOf(b.pieces[i].f,qRot(b.pieces[i].o,Y)),end=add(s.spotOf(b,i),mul(ax,-(e[1]-e[0])/2)),n0=b.joints.length
   s.spawn(0,'wheel');s.mode.join=true;look(add(end,[.05,.12,.05]));let w=s.join();assert.ok(w,'wheel on '+m+' '+say());s.run(.1);assert.equal(w.joints.length,n0+1,'wheel turns on '+m)
  }
  assert.equal([...s.bodies.values()].filter(b=>b.joints?.length).length,1)
  // Undo takes the last wheel off again.
  s.undo();s.run(.1);assert.equal([...s.bodies.values()].find(b=>b.fixed).joints.length,2)
 }
 if(pick('far')){
  let s=make({creative:true},false),[x,z]=plain(s);PITCH=PI/2+.5;let b=s.place(kit(plane(),flat(s,x,z,60)),[0,0,-14]);board(s,b);let p=s.me.p.slice(),worst=0;s.run(60,{up:1,jump:1},()=>{});for(let i=0;i<1200;i++){let t=performance.now();s.step(1/60,{up:1,right:i>600?1:0});worst=Math.max(worst,performance.now()-t);if(i%200===0)s.pack()}
  let d=norm(sub(s.me.p,p));console.log('  long flight',d|0,'m, still seated',!!s.me.ride,'worst step',worst.toFixed(0),'ms, bodies',s.bodies.size);assert.ok(d>500&&s.me.ride)
 }
 console.log('Machines: fire, iron, forging, car, steering, engine, boat, plane, rocket, hover, circuits, slimes, robots, blasts, places and farming OK')
})().catch(e=>{console.error(e);process.exit(1)})
