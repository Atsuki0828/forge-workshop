let w=wildScene(),advance=(n,k)=>{for(let i=0;i<n;i++)wildStep(w,k,1/60)}
assert.throws(()=>installWild(w,7,0))
advance(50,{up:1})
assert.deepEqual(w.bag,[6,6,3])
for(let i=0;i<3;i++)installWild(w,[7,10,4][i],i)
assert.ok(wildStats(w).drive)
w.auto=true
advance(600,{up:1})
assert.ok(w.kills>0)
let flight=wildScene()
flight.bag=[50,50,50]
for(let i=0;i<5;i++)installWild(flight,i,i)
flight.flight=true;w=flight;advance(420,{up:1})
assert.ok(w.y>3&&w.air>0)
let light=wildStats(w).takeoff
installWild(w,8,5)
assert.ok(wildStats(w).takeoff>light)
installWild(w,8,-1)
assert.equal(wildStats(w).takeoff,light)
w.flight=false;advance(600,{})
assert.equal(w.y,0)
console.log('Adventure: gathering, build, combat, takeoff, mass penalty and landing OK')
