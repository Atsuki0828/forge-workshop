// 5 V source, Rb feeding the base and Rc feeding collector. The active
// solution includes supply sag from BOTH branches.
function transistor(Rb,Rc){
 const b=component('電池'),r=component('抵抗',1,2,0,Rb),l=component('抵抗',1,3,0,Rc)
 const t=component('NPN',3,0,2,100),all=[b,r,l,t]
 let v=circuit(all,.001)
 assert.ok(abs(t.I-l.I)<1e-8&&abs(r.I-t.Ib)<1e-8)
 assert.ok(abs(t.I+t.Ib+b.I)<1e-8)
 return {b,t,v,all}
}
let {t}=transistor(100000,470)
const refI=(5-.65)*100/(100000+100+.25*101)
assert.ok(abs(t.I-refI)<1e-8)
let sat=transistor(1000,470)
assert.ok(abs(sat.t.U-.2*sat.t.I)<1e-8)
assert.ok(sat.t.I<100*sat.t.Ib)
let old=JSON.stringify(sat.all)
assert.throws(()=>circuit(sat.all,.001,[],{},1),/収束/)
assert.equal(JSON.stringify(sat.all),old)
let off=component('NPN',2,0,0)
circuit([off,component('電池',2,0)],.001)
assert.equal(off.I,0)
// Emitter degeneration with independent base and collector resistors.
let tr=component('NPN',2,4,3,65),Re=120,Rb=30000
let all=[component('電池'),component('抵抗',1,2,0,150),component('抵抗',1,3,0,Rb),component('抵抗',4,0,0,Re),tr]
circuit(all,.001)
let expected=(5-.65)*65/(Rb+100+66*(Re+.25))
assert.ok(abs(tr.I-expected)<1e-8)
let io=cpu(compile('let x=2;let y=3;x=x+y;pwm(1,x);pwm(2,y);x=y+x;gpio(3,x)'),[])
assert.deepEqual(io.slice(1,4),[5,3,8])
console.log('NPN active, saturation, cutoff, emitter feedback and convergence. Error A',abs(tr.I-expected),'AVR variable lifetime OK')
