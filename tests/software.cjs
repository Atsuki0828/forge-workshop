const fs=require('node:fs'),assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas')
const read=f=>fs.readFileSync(f,'utf8')
new Function(read('vendor/rapier.min.js')).call(globalThis)
const {play,softwareView,sampleBook}=new Function(read('build/Forge.html').split('<script>')[1].split('</script>')[0]+';return {play,softwareView,sampleBook}')()
;(async()=>{
 await RAPIER.init()
 let world=createCanvas(800,480),ui=createCanvas(800,480),view=softwareView(world)
 let g=play(ui,{canvas:createCanvas,view,touch:true,seed:7,title:true},RAPIER),s=g.sim()
 function capture(name){
  g.frame(1/60)
  let w=world.width,h=world.height,c=createCanvas(w,h),p=c.getContext('2d')
  p.drawImage(world,0,0)
  let raw=p.getImageData(0,0,w,h).data
  assert.ok(new Set(new Uint32Array(raw.buffer)).size>24,'scene colours '+name)
  p.drawImage(ui,0,0,w,h)
  fs.writeFileSync('build/soft-'+name+'.png',c.toBuffer('image/png'))
 }
 capture('title');g.open('');s.me.pitch=-.25;capture('start')
 s.rules.creative=true;s.build(sampleBook()[0])
 for(let i=0;i<18;i++)g.frame(1/60)
 capture('axe');s.strike();for(let j=0;j<8;j++)g.frame(s.hand.stats.time/16);capture('swing')
 s.mode.join=true;capture('join');s.mode.join=false;s.put()
 g.resize(390,740);s.warp([26,1,-22]);s.me.pitch=-.35;s.me.yaw=0
 s.build(sampleBook().find(p=>p.name==='鉄の小舟'));for(let i=0;i<12;i++)g.frame(1/30);capture('water')
 g.resize(844,390);g.press('w',true)
 let times=[]
 for(let i=0;i<Number(process.argv[2]||40);i++){
  // The native test canvas retains every putImageData until its surface is
  // reset. Discard presented frames while keeping renderer and world alive.
  if(i%12===0)world.width=world.width
  let t=performance.now()
  g.look(3,Math.sin(i/40),.0024);g.frame(1/30)
  times.push(performance.now()-t)
  if(i%1000===999)console.log(i+1,Math.round(process.memoryUsage().rss/1048576),"MiB",s.bodies.size,"active bodies")
 }
 times.sort((a,b)=>a-b)
 console.log('Software view',times.length,'frames, median',times[times.length>>1].toFixed(2),'ms p95',times[Math.floor(times.length*.95)].toFixed(2))
 s.physics.free()
})().catch(e=>{console.error(e);process.exit(1)})
