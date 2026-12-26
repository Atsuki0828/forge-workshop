let plate={cells:[box(240,8,80)]},off=cut(plate,X,0)
assert.equal(measure(plate.cells).V,119.5*8*80)
let steel={rho:7870,uts:480,cp:480,mp:1420,latent:250}
let joint=weld(steel,85,8,0,30,8)
let rig={x:0,v:0,mass:(measure(plate.cells).V+measure(off.cells).V)*steel.rho*1e-9,motor:{pin:3,V:5},joint}
for(let i=0;i<100;i++){
 let io=cpu(compile('pwm(3, 180);'),[])
 let f=torque(rig.motor.V*io[3]/255,rig.v/.04,4,.03)/.04
 assert.ok(f<rig.joint.limit)
 drive(rig,f,.01)
}
assert.ok(rig.x>0)
console.log('slice / cut-weld-motor-AVR',rig.mass,rig.x)
