// Direct manipulation geometry: what is touched is what gets machined.
let near=(a,b,t=1e-6)=>assert.ok(norm(sub(a,b))<t,a+' / '+b)
let o={x:0,z:0,rise:0,angle:0,tilt:0,r:12,deep:6,deg:30,len:20,wide:20,joule:80,step:1}
let p=stock(0,320,16,150,[20,0,-40]);p.a=.7;heat(p,400)
near(fromBench(p,toBench(p,[31,-4,17])),[31,-4,17])
let v=stats(p).V;operate(p,1,o)
assert.ok(abs((v-stats(p).V)/(PI*144*16)-1)<1e-6)
near(features(p).find(f=>f.name==='穴の中心').q,[0,8,0])
let bent=stock(0,320,16,150);operate(bent,2,{...o,x:60})
v=stats(bent).V;operate(bent,3,{...o,x:-100,r:10})
assert.ok(abs((v-stats(bent).V)/(PI*100*6)-1)<1e-6)
near(faceNormal(bent,[-50,8,0],[0,-1,0]),Y)
let slope=faceNormal(bent,[120,chords(bent.cells,[120,0,0],Y).at(-1)[1],0],[0,-1,0])
assert.ok(abs(Math.acos(slope[1])/rad-30)<.01)
let edge=stock(0,100,20,60),e=toolPose(edge,1,{...o,x:10,z:30,angle:90,tilt:90})
assert.ok(e.side);near(e.P,[10,0,30]);operate(edge,1,{...o,x:10,z:30,angle:90,tilt:90,r:4})
assert.ok(abs((120000-stats(edge).V)/(PI*16*60)-1)<1e-6)
let ring=crossSection(stock(0,100,20,60).cells,X,10)
assert.equal(ring.length,1);assert.equal(ring[0].length,4)
let w=scene();for(let i=0;i<4;i++){let q=freeSpot(w,120,40);w.parts.push(stock(0,120,12,40,q))}
for(let i=0;i<5;i++)for(let j=0;j<i;j++){let a=footprint(w.parts[i]),b=footprint(w.parts[j]);assert.ok(a.lo[0]>=b.hi[0]||b.lo[0]>=a.hi[0]||a.lo[2]>=b.hi[2]||b.lo[2]>=a.hi[2])}
w.parts=[stock(0,100,10,40),stock(0,100,10,40,[0,0,57])]
near(alignTo(w,new Set([1]),[2,0,-13],6).delta,[0,0,-17])
w.parts[1].pos=add(w.parts[1].pos,flushOffset(w,1,0));near(w.parts[1].pos,[0,0,40])
assert.throws(()=>operate(stock(0,100,10,40),4,{...o,x:80}))
console.log('Pointer to surface, equal-area bore, pocket on bent plate, side drilling, snapping and free placement OK')
