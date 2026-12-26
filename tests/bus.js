let w=scene()
for(let t of ['電池','AVR','I2C','UART','SPI','GPIO'])mount(w,component(t,t==='GPIO'?2:1,0,t==='GPIO'?6:1))
w.rom=compile('gpio(6,1);uart(0,77);i2c(0,42);spi(0,129);let a=uart(0);pwm(4,a);')
propagate(w,.001);propagate(w,.001)
assert.ok(!w.elec[3].transfers)
for(let i=0;i<10;i++)propagate(w,.001)
assert.deepEqual(w.elec.slice(2,5).map(e=>e.data),[42,77,129])
assert.ok(w.volts[2]>4.9&&w.io[4]>235)
console.log('UART I2C SPI ADC GPIO verified')
let l=component('コイル',2,0,0,100),r=component('抵抗',1,2,0,10),b=component('電池')
for(let i=0;i<100;i++)circuit([l,r,b],.0001)
assert.ok(abs(l.I/(5/10.25*(1-exp(-1.025)))-1)<.05)
let short=component('導線')
circuit([short,b],.001);assert.ok(short.I>18)
for(let op of ['>','<','==','!=','>=','<=']){
 let program=compile('gpio(3,0);if (adc(0) '+op+' 128) gpio(3,1);')
 for(let v of [0,127,128,129,255]){
  let io=[];io[20]=v
  let pass={'>':v>128,'<':v<128,'==':v===128,'!=':v!==128,'>=':v>=128,'<=':v<=128}[op]
  assert.equal(cpu(program,io)[3],+pass)
 }
}
console.log('AVR CP and conditional branches passed')
