let opts={length:100,amps:60,speed:12,tilt:0}
function join(a,b){return fitWeld(a,b,connection('MIG',a,b,opts))}
let a=stock(0,240,10,100),b=cut(a,X,0)
let j=join(a,b)
assert.equal(j.length,100)
assert.ok(abs(j.gap-1)<1e-7)
assert.equal(j.anchor[1],13)
a=stock(0,240,10,100)
bore(a,O,20)
b=cut(a,X,0)
let gap=join(a,b)
assert.ok(gap.length<=30.1&&abs(gap.anchor[2])>=20)
assert.ok(gap.limit<j.limit*.31)
let angle=PI/5
a.a=b.a=angle
let angled=join(a,b)
assert.ok(abs(angled.length-gap.length)<1e-5)
let s=stock(0,260,10,30),t=stock(0,260,10,30,rot([0,0,42],angle))
s.a=t.a=angle
assert.ok(intersectsBox(placedBounds(s),placedBounds(t)))
assert.throws(()=>join(s,t),/接合面/)
t.pos=rot([0,0,30],angle)
assert.ok(abs(join(s,t).length-100)<1e-6)
let q=stock(0,160,15,90),r=cut(q,unit([1,.25,.2]),10)
assert.ok(abs(join(q,r).gap-1)<1e-6)
console.log('Weld actual contact length, gap, cavity avoidance and skew false positive OK',gap.length)
