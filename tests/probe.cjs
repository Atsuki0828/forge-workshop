const assert=require('node:assert')
for(const step of [2,1,.5]){
 const start=performance.now()
 let vol=0
 for(let x=step/2;x<240;x+=step)for(let y=step/2;y<8;y+=step)for(let z=step/2;z<80;z+=step)
 if((x-100)**2+(z-40)**2>=25)vol+=step**3
 console.log('voxel',step, vol,performance.now()-start)
}
console.log('analytic',240*8*80-200*Math.PI)
for(const dt of [.01,.001]){
 let u=0,v=0,a=.1
 for(let i=0;i<Math.round(1/dt);i++){
  u=(u+dt)/(1+dt)
  v-=dt*9.81*Math.sin(a);a+=v*dt
 }
 console.log('RC',u,'pendulum',a)
 assert(Math.abs(u-1+Math.exp(-1))<.005)
}
let word=0xea05
assert.equal((word&15)|((word>>4)&240),165)
console.log('LDI r16,165 OK')
