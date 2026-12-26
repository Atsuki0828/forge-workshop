let p=stock(0,200,10,40),m=materials[p.mat]
let sensible=stats(p).mass*m.cp*(m.mp-20),fusion=stats(p).mass*m.latent*1000
assert.ok(abs(heat(p,m.mp)-(sensible+fusion))<1e-6)
assert.equal(p.liquid[0],1)
addHeat(p,0,-fusion/32)
assert.ok(abs(p.liquid[0]-.5)<1e-9)
assert.equal(p.T[0],m.mp)
let before=storedHeat(p)
thermal(p,1)
assert.ok(storedHeat(p)<before&&p.liquid[0]<.5&&p.T[0]===m.mp)
addHeat(p,1,-fusion/8)
before=storedHeat(p)
thermal(p,3,0)
assert.ok(abs(storedHeat(p)-before)<1e-6)
let w=scene();w.parts=[stock(0,160,10,50),stock(0,160,10,50)]
let [a,b]=w.parts,j={a:0,b:1,anchor:O,Jmm:40,length:50,depth:5}
heat(a,100)
let original=storedHeat(a)
let total=exchange(w,j,2)
assert.ok(total>0&&abs(storedHeat(a)+storedHeat(b)-original)<1e-6)
let C=stats(a).mass*m.cp/16,G=.00025*m.k/.01
let expected=80*exp(-2*G*2/C)
assert.ok(abs((a.T[8]-b.T[8])-expected)<1e-8)
j.broken=true;assert.equal(exchange(w,j,2),0)
console.log('latent plateau, heat conservation, sound vs broken weld OK. Q/J',total)
let whole=stock(1,240,8,30)
heat(whole,900,12)
let splitWorld=scene();splitWorld.parts=[whole]
let energy=storedHeat(whole)
dividePart(splitWorld,0,X,0,0)
assert.ok(abs(splitWorld.parts.reduce((sum,p)=>sum+storedHeat(p),0)-energy)<1e-6)

