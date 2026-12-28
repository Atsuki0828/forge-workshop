// Continuous equipment, streaming and recovery check. Use a complete
// save/restore through the public backup format every minute of game time.
const fs=require('node:fs'),assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas')
const read=f=>fs.readFileSync(f,'utf8')
new Function(read('vendor/rapier.min.js')).call(globalThis)
const {play,backupData,readBackup}=new Function(read('build/Forge.html').split('<script>')[1].split('</script>')[0]+';return {play,backupData,readBackup}')()
;(async()=>{
 await RAPIER.init()
 const count=Number(process.argv[2]||4),seed=Number(process.argv[3]||7),screen=createCanvas(390,740)
 let disk={chunks:{}},transactions=0,ids=new Set(),distance=0,failures=0,restored
 function save(packet){
  // Simulate a rejected transaction without changing the durable data.
  if(++transactions%7===0){failures++;throw Error('simulated full storage')}
  let {meta,chunks}=structuredClone(packet)
  Object.assign(disk.chunks,chunks);disk.meta=meta
 }
 for(let n=0;n<count;n++){
  let g=play(screen,{touch:true,seed,canvas:createCanvas,save,saved:restored},RAPIER),s=g.sim()
  s.rules.creative=true;s.rules.peace=true
  if(n===0){s.spawn(0,'block');s.pocket(0);s.spawn(0,'beam');s.regrip();s.register('旅の杖');s.pocket(1)}
  assert.equal(s.pouch[1].way,1);assert.equal(s.book[0].name,'旅の杖')
  let [w,h]=[[390,740],[1024,768],[844,390],[360,620],[768,1024]][n%5]
  g.resize(w,h)
  g.open('map');g.frame(.02)
  let map=g.buttons().find(b=>b.t==='目的地を指定')
  map.fn(map.x+map.w*.8,map.y+map.h*.2)
  g.open('');g.press('w',true);g.press('shift',true)
  for(let i=0;i<1800;i++){
   if(i%15===0)g.press(' ',s.me.p[1]<40)
   if(i%450===175){
    let b=s.spawn(10,'block');s.put(true)
    assert.ok(b.id&&!ids.has(b.id));ids.add(b.id)
   }
   if(i%60===20){g.down(3,w*.4,h*.5);g.move(3,w*.4+(n%2?20:-20),h*.5);g.up(3)}
   if(i%240===0)g.zoom(i%480?1/2:2)
   let from=s.me.p.slice()
   g.frame(1/30)
   let travel=Math.hypot(s.me.p[0]-from[0],s.me.p[2]-from[2])
   assert.ok(travel<2&&s.me.p.every(Number.isFinite))
   distance+=travel
  }
  g.save();g.save()
  function validate(t){
   let found=new Set()
   for(let c of Object.values(t.chunks))for(let b of c.b)if(ids.has(b.i)){
    assert.ok(!found.has(b.i),'duplicate '+b.i);found.add(b.i)
   }
   assert.equal(found.size,ids.size,'missing cargo at epoch '+n)
   assert.deepEqual(t.meta.done.pin,s.done.pin)
  }
  validate(disk)
  restored=readBackup(JSON.parse(JSON.stringify(backupData(s.pack(true)))))
  validate(restored)
  s.physics.free()
  if(n%10===9||n===count-1)console.log('seed',seed,'minutes',n+1,'metres',Math.round(distance),'objects',ids.size,'failed writes',failures,'MiB',Math.round(process.memoryUsage().rss/1048576))
 }
 console.log('Endurance OK')
})().catch(e=>{console.error(e);process.exit(1)})
