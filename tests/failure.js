let w=scene(),m=component('モーター',1,0,3)
for(let t of ['電池','AVR','無線'])mount(w,component(t))
mount(w,m)
w.rom=compile('pwm(3,radio(0))')
for(let i=0;i<50;i++)propagate(w,.001,{up:true},true)
assert.equal(w.car.travel,0)
axle(w,0,70,'駆動');axle(w,0,-70,'操舵')
w.channel=2
for(let i=0;i<50;i++)propagate(w,.001,{up:true},true)
assert.equal(w.car.travel,0)
w.channel=1
for(let i=0;i<200;i++)propagate(w,.001,{up:true},true)
assert.ok(w.car.travel>0)
let link={camera:component('カメラ'),radio:component('無線'),lcd:component('液晶')}
for(let d of Object.values(link))d.U=5
let stream={},shoot=(width,height)=>new Uint32Array(width*height)
transmit(w,link,stream,shoot)
let t=stream.delay
link.lcd.value*=2;stream={};transmit(w,link,stream,shoot)
assert.ok(abs((stream.delay-.04)*2-(t-.04))<1e-6)
w.channel=2;transmit(w,link,stream,shoot)
assert.equal(stream.next,null)
console.log('No axles, unmatched radio and doubled bandwidth checks passed')
