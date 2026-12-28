// Optional long run: continuously fly across terrain while rotating the
// screen, saving, and resuming in an independently created physics world.
const fs=require('node:fs'),assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas')
const read=f=>fs.readFileSync(f,'utf8')
new Function(read('vendor/rapier.min.js')).call(globalThis)
const {play}=new Function(read('build/Forge.html').split('<script>')[1].split('</script>')[0]+';return {play}')()
;(async()=>{
 await RAPIER.init()
 let saved={chunks:{}},seed=Number(process.argv[3])||379,frames=Number(process.argv[2])||1800
 let screen=createCanvas(390,740),writes=0,journey=0,restarts=0
 function save({meta,chunks}){
  saved.meta=structuredClone(meta)
  Object.assign(saved.chunks,structuredClone(chunks));writes++
 }
 function start(){
  let g=play(screen,{touch:true,seed,canvas:createCanvas,save,saved:saved.meta?structuredClone(saved):null},RAPIER)
  g.sim().rules.creative=true;g.sim().rules.peace=true
  return g
 }
 let g=start(),s=g.sim()
 s.done.pin={x:420,z:360,name:'目的地'}
 for(let i=0;i<frames;i++){
  if(i%1200===0){
   let [w,h]=[[390,740],[1024,768],[844,390],[360,620],[768,1024]][i/1200%5]
   g.resize(w,h);g.open('map');g.frame(1/60)
   for(let q of g.buttons())assert.ok(q.w>0&&q.h>0,q.t)
   g.open('');g.press('w',true);g.press('shift',true)
  }
  if(i%10===0)g.press(' ',s.me.p[1]<42)
  let from=s.me.p.slice()
  g.frame(1/30)
  let travel=Math.hypot(s.me.p[0]-from[0],s.me.p[2]-from[2])
  assert.ok(travel<2&&s.me.p.every(Number.isFinite),'continuous motion '+i)
  journey+=travel;assert.ok(s.chunks.size<=16,'bounded loaded terrain')
  if(i%300===299){g.save();assert.equal(saved.meta.done.pin.x,420)}
  if(i%6000===5999){
   let point=s.me.p.slice()
   s.physics.free();g=start();s=g.sim();restarts++
   assert.ok(Math.hypot(...s.me.p.map((x,j)=>x-point[j]))<.002,'position after reload')
   console.log(i+1,Math.round(journey)+' m',writes+' saves',restarts+' reloads',Math.round(process.memoryUsage().rss/1048576)+' MiB')
  }
 }
 assert.ok(journey>frames*.15)
 s.physics.free()
 console.log('Journey OK',seed,frames,Math.round(journey),'m')
})().catch(e=>{console.error(e);process.exit(1)})
