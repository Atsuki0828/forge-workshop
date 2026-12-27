// The sandbox rules with the real physics engine, without a screen.
const fs=require('node:fs'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(f,'utf8')
new Function(read('vendor/rapier.min.js')).call(globalThis)
const api=new Function(['core','wild','matter','terra','nature','machines','samples','sandbox'].map(n=>read('src/'+n+'.js')).join('\n')+';return {sandbox,terra,toolStats,extent:spanOf,add,sub,mul,norm,qRot,packBody,LEAF,bodyMass}')()
const {sandbox,sub,norm,add,mul,qRot,LEAF}=api
;(async()=>{
 await RAPIER.init()
 let log=[],s=sandbox(RAPIER,{seed:7,event:(k,o)=>log.push([k,o]),saved:{meta:{seed:7,peace:true}}})
 let run=(t,input={})=>{for(let i=0;i<t*60;i++)s.step(1/60,input)}
 let look=p=>{let d=sub(p,s.eye());s.me.yaw=Math.atan2(d[0],-d[2]);s.me.pitch=Math.atan2(d[1],Math.hypot(d[0],d[2]))}
 let near=(b,d=1.6)=>{let a=Math.atan2(s.me.p[0]-b.p[0],s.me.p[2]-b.p[2]),x=b.p[0]+Math.sin(a)*d,z=b.p[2]+Math.cos(a)*d;s.warp([x,s.land.height(x,z)+.05,z]);run(.2)}
 let wild=f=>[...s.chunks.values()].flatMap(c=>c.wild).filter(f).sort((a,b)=>norm(sub(a.p,s.me.p))-norm(sub(b.p,s.me.p)))[0]
 run(1);assert.ok(Math.abs(s.me.p[1]-s.land.height(s.me.p[0],s.me.p[2]))<.12,'stands on the ground '+s.me.p[1]+' '+s.land.height(s.me.p[0],s.me.p[2]))
 // The physics ground matches the height function everywhere, so the picture and the collisions agree.
 for(let i=0;i<30;i++){
  let x=-28+i*2,z=((i*14)%60)-28,h=s.physics.castRay(new RAPIER.Ray({x,y:60,z},{x:0,y:-1,z:0}),200,true,undefined,undefined,undefined,undefined,c=>c.shape.type===RAPIER.ShapeType.HeightField)
  assert.ok(h&&Math.abs(60-h.timeOfImpact-s.land.height(x,z))<.02,'ground '+[x,z])
 }
 let z0=s.me.p[2];run(1,{up:1});assert.ok(z0-s.me.p[2]>3.5,'walks '+(z0-s.me.p[2]))
 // Trees cannot be picked up; a pebble can.
 let tree=wild(b=>b.fixed);near(tree);look([tree.p[0],s.me.p[1]+1.1,tree.p[2]]);run(.1)
 let dbg=()=>{let a=s.aim();return a?[a.t.toFixed(2),a.b?.mass,a.i,a.p.map(x=>+x.toFixed(2)),s.eye().map(x=>+x.toFixed(2))]:null}
 assert.ok(!s.grab());let count=s.bodies.size
 let peb=wild(b=>b.pieces[0].m===1&&b.mass<8);near(peb);look(peb.p);run(.1);assert.ok(s.grab(),'grab pebble '+log.filter(e=>e[0]==='say').at(-1))
 let bare=s.hand.stats.power,mass=s.hand.b.mass
 // Attach it to a branch, then hold the branch by its other end: that is an axe.
 let br=wild(b=>b.pieces.length===1&&b.pieces[0].m===0);near(br,1.3);let end=add(br.p,qRot(br.q,[0,api.extent(br.pieces[0].f,[0,1,0])[1]-.06,0]))
 look(end);run(.1);s.mode.join=true;let axe=s.join();assert.ok(axe,'join '+log.filter(e=>e[0]==='say').at(-1))
 assert.equal(axe.pieces.length,2);assert.ok(Math.abs(axe.mass-mass-br.mass)<.02,'mass is kept '+[axe.mass,mass,br.mass])
 run(1);assert.ok(s.bodies.has(axe.id))
 s.undo();assert.ok(s.hand.b&&s.hand.b.pieces.length===1,'undo gives the stone back');s.mode.join=true;look(end);run(.1);axe=s.join();assert.ok(axe,'join again');run(1)
 let grip=add(axe.p,qRot(axe.q,mul(sub(axe.pieces[1].c,axe.pieces[0].c),0))),far=axe.pieces[0],lo=api.extent(far.f,[0,1,0]),tail=add(axe.p,qRot(axe.q,[far.c[0],far.c[1]-Math.sign(axe.pieces[1].c[1]-far.c[1])*(lo[1]-lo[0])*.4,far.c[2]]))
 near({p:tail},1.2);look(tail);run(.1);assert.ok(s.grab(),'grab axe '+log.filter(e=>e[0]==='say').at(-1))
 assert.ok(s.hand.stats.lever>.3&&s.hand.stats.power>bare*1.5,'a handle makes it stronger '+[bare,s.hand.stats.power,s.hand.stats.lever])
 // Fell the tree.
 near(tree,1.5);look([tree.p[0],s.land.height(tree.p[0],tree.p[2])+.7,tree.p[2]]);run(.1)
 let hits=0;while(!log.some(e=>e[0]==='split')&&hits<12){s.strike();run(s.hand.stats.time+.05);hits++}
 assert.ok(hits<=5,'axe fells a tree in '+hits)
 let parts=[...s.bodies.values()].filter(b=>b.pieces.some(q=>q.m===0)),stump=parts.find(b=>b.fixed),top=parts.find(b=>!b.fixed&&b.pieces.some(q=>q.m===LEAF))
 assert.ok(stump&&top,'stump and falling part');let y0=top.p[1];run(4);assert.ok(top.p[1]<y0-.5,'it falls')
 for(let b of s.bodies.values())assert.ok(b.p.every(isFinite)&&b.p[1]>s.land.height(b.p[0],b.p[2])-1,'nothing sinks '+b.p)
 // Save, reload, and find the same things.
 let saved=structuredClone(s.pack()),again=sandbox(RAPIER,{saved:JSON.parse(JSON.stringify(saved))})
 assert.equal(again.bodies.size,s.bodies.size);assert.ok(Math.abs(again.hand.b.mass-s.hand.b.mass)<.01)
 let sum=x=>[...x.bodies.values()].reduce((a,b)=>a+b.mass,0);assert.ok(Math.abs(sum(again)-sum(s))<.2)
 // Leaving and returning keeps the felled tree.
 let home=s.me.p.slice(),n=s.bodies.size;s.warp([300,s.land.height(300,0)+1,0]);run(.3);assert.equal(s.bodies.size,0);s.warp(home);run(.3);assert.equal(s.bodies.size,n)
 // Far away the physics origin follows.
 s.warp([50000,s.land.height(50000,-30000)+.2,-30000]);run(1);assert.ok(Math.hypot(s.me.p[0]-s.origin[0],s.me.p[2]-s.origin[2])<1100);assert.ok(Math.abs(s.me.p[1]-Math.max(-1.2,s.land.height(s.me.p[0],s.me.p[2])))<.4,'far ground')
 s.warp(home);run(.3)
 // Blueprint: rebuilt from loose material, total matter kept.
 assert.ok(s.register('石斧'));s.put();run(.5)
 s.book.push({...s.book[0],need:{1:.0004,0:.0006}}) // less than what lies around: the rest must stay in the world
 let axeNow=[...s.bodies.values()].find(b=>b.pieces.length===2&&!b.fixed);near(axeNow,1.2);look(axeNow.p);run(.1)
 if(!s.hand.b)s.grab();s.put();run(.3)
 let all=()=>[...s.bodies.values(),...[...s.chunks.values()].flatMap(c=>c.wild)].reduce((a,b)=>a+b.mass,0),logs=[...s.bodies.values()].filter(b=>!b.fixed&&b.pieces.length===1).length
 s.warp([0,s.land.height(0,-7)+.05,-7]);run(.3);let have=s.stock(),before=all();assert.ok(have[0]>.0006&&have[1]>.0004,'loose wood and stone near the start '+JSON.stringify(have))
 s.build(1);assert.ok(s.hand.b,'built into the hand');let used=.0004*2500+.0006*550;assert.ok(Math.abs(before-all()-used)<.05,'only the needed matter is used '+[before-all(),used])
 run(.5);for(let b of s.bodies.values())assert.ok(b.p.every(isFinite))
 let t=performance.now();run(3,{up:1});console.log('  step ms',((performance.now()-t)/180).toFixed(2))
 console.log('Sandbox: walking, grabbing, joining, undo, axe, felling, saving, streaming and far origin OK; axe hits '+hits)
})().catch(e=>{console.error(e);process.exit(1)})
