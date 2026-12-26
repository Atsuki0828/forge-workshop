let w=scene(),p=w.parts[0]
p.cells=[box(260,6,120)]
bore(p,[70,0,30],10)
for(let t of ['電池','AVR','無線','モーター','サーボ','カメラ','液晶'])mount(w,component(t,1,0,t==='モーター'?3:t==='サーボ'?4:0))
w.code='pwm(3, radio(0));servo(4, radio(1));'
axle(w,0,80,'駆動');axle(w,0,-80,'操舵')
w.rom=compile(w.code)
let stream=w.video,g=raster(128,72),first
for(let i=0;i<900;i++){
 let link=propagate(w,.001,{up:true,right:i<100},true)
 if(i%20===0)transmit(w,link,stream,()=>cameraView(g,w))
 if(i===40)assert.ok(!stream.image)
 if(stream.image&&!first)first=stream.image
}
assert.ok(w.car.travel>.1&&w.car.a>0)
assert.ok(w.frames>0&&new Set(first.bytes).size>10)
assert.ok(first.bytes.some((b,i)=>b!==stream.image.bytes[i]))
console.log('E',w.car,w.frames,stream.delay)
let saved=serialize(w),copy=restore(saved)
assert.equal(serialize(copy),saved)
for(let i=0;i<100;i++){propagate(w,.001,{},true);propagate(copy,.001,{},true)}
assert.equal(serialize(w),serialize(copy))
console.log('H state roundtrip and replay',saved.length)
assert.ok(copy.video.image.bytes instanceof Uint16Array)
assert.equal(copy.video.next.bytes.length,w.video.next.bytes.length)
let oldFrames=copy.frames
let link=propagate(copy,.001,{},true)
transmit(copy,link,copy.video,()=>cameraView(g,copy))
assert.equal(copy.frames,oldFrames+1)
console.log('H in-flight camera frame restored')
