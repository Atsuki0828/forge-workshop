function frame(amps){
 let w=scene(),a=stock(0,320,12,81),b=cut(a,Z,0)
 let c=stock(0,241,12,40),d=cut(c,X,0)
 w.parts=[a,b,c,d]
 a.pos[2]=-59.75;b.pos[2]=59.75
 c.pos[0]=-79.75;d.pos[0]=79.75;c.a=d.a=PI/2
 c.pos[2]=60.5;d.pos[2]=-60.5
 // crossmembers run from z=-60 to +60, inner faces at x=+-120
 c.pos[0]=-140;d.pos[0]=140
 bend(a,X,0,8);bend(b,X,0,8)
 for(let i of [0,1])for(let j of [2,3])w.links.push({a:i,b:j,...connection('TIG',w.parts[i],w.parts[j],{amps,speed:20,tilt:0,length:5})})
 return w
}
let lo=frame(10),hi=frame(80),a=stressTest(lo,0,0),b=stressTest(hi,0,0)
console.log('A limits N',a.limit,b.limit)
assert.ok(a.limit<b.limit)
let F=(a.limit+b.limit)/2
assert.ok(stressTest(lo,0,F).broken)
assert.ok(!stressTest(hi,0,F).broken)
assert.ok(stressTest(hi,0,b.limit+1).broken)
