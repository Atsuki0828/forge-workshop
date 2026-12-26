let w=scene()
w.parts.push(stock(0,50,10,10,[200,0,0]))
let j={a:0,b:1,type:'ばね',k:100,length:70,width:4,angle:0}
w.links.push(j);jointSetup(w,j);w.friction=0
w.parts[1].pos[0]+=10
let period=2*PI*sqrt(stats(w.parts[1]).mass/j.k)
for(let k=0;k<1000;k++)mechanics(w,period/1000)
assert.ok(abs(center(w.parts[1])[0]-210)<.01)
j.type='歯車';j.k=3;jointSetup(w,j)
w.parts[0].a=PI/2;mechanics(w,.001)
assert.ok(abs(j.angle+PI/6)<1e-6)
j.type='関節';j.angle=0;jointSetup(w,j);j.omega=1;mechanics(w,.01);assert.ok(j.angle>0)
j.type='軸受';jointSetup(w,j);j.omega=2000;mechanics(w,.01);assert.ok(j.broken)
let p=w.parts[0],V=stats(p).V
heat(p,1600);meltStep(w,3);assert.ok(p.pool);assert.ok(abs(stats(p).V-V)<.001)
let q=stock(0,120,6,50);thread(q,O,5,1)
assert.ok(stats(q).V<120*6*50-PI*25*6&&stats(q).V>120*6*50-PI*36*6)
console.log('spring, gears, hinge, bearing failure, casting volume, thread OK')
