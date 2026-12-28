// Transaction failures, full exports, a hand grip, a blueprint, the pouch,
// and a distant edited chunk which is no longer in the active physics scene.
const fs=require('node:fs'),assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas')
const read=f=>fs.readFileSync(f,'utf8')
new Function(read('vendor/rapier.min.js')).call(globalThis)
const {play,backupData,readBackup,sandbox,sampleBook}=new Function(read('build/Forge.html').split('<script>')[1].split('</script>')[0]+';return {play,backupData,readBackup,sandbox,sampleBook}')()
;(async()=>{
 await RAPIER.init()
 let tx=[]
 let host={seed:7,touch:true,save:p=>new Promise((resolve,reject)=>tx.push({p:structuredClone(p),resolve,reject}))}
 let g=play(createCanvas(390,664),host,RAPIER),s=g.sim()
 s.rules.creative=true
 s.spawn(4,'sheet');s.put();s.step(.02)
 let k=s.ck(...[...s.bodies.values()][0].p.filter((_,i)=>i!==1))
 s.warp([500,20,300])
 g.save();assert.ok(tx[0].p.chunks[k].b.length)
 tx[0].reject();await Promise.resolve()
 g.save();assert.ok(tx[1].p.chunks[k].b.length,'must retry inactive chunk')
 g.save();tx[1].resolve();tx[2].reject();await Promise.resolve()
 g.save();assert.ok(tx[3].p.chunks[k].b.length,'in-flight save cannot drop a dirty record')
 tx[3].resolve();await Promise.resolve()
 g.save();assert.equal(tx[4].p.chunks[k],undefined,'committed delta can be retired')
 s.spawn(0,'block');assert.ok(s.pocket(0))
 s.build(sampleBook()[0]);assert.ok(s.regrip());assert.ok(s.register('工具'))
 s.done.pin={x:123,z:456,name:'目的地'}
 let data=JSON.parse(JSON.stringify(backupData(s.pack(true))))
 let again=sandbox(RAPIER,{saved:readBackup(data)})
 assert.equal(again.hand.way,1);assert.equal(again.book.length,1);assert.ok(again.pouch[0])
 assert.deepEqual(again.done.pin,s.done.pin)
 again.warp([0,5,0]);assert.ok([...again.bodies.values()].some(b=>b.pieces[0].m===4))
 let bad=structuredClone(data);bad.v[bad.k.indexOf('c:'+k)].b[0].s[0].m=900
 assert.throws(()=>readBackup(bad),/FORGE/)
 assert.throws(()=>readBackup({forge:1,k:['meta','meta'],v:[data.v[0],data.v[0]]}),/FORGE/)
 let legacy=structuredClone(data);delete legacy.v[0].hand.touch;delete legacy.v[0].hand.way
 let old=sandbox(RAPIER,{saved:readBackup(legacy)});assert.ok(old.hand.b)
 for(let world of [old,again,s])world.physics.free()
 console.log('Recovery: interrupted writes, stale completions, full export, remote region, grip, pouch, blueprint, pin, invalid data and legacy restore OK')
})().catch(e=>{console.error(e);process.exit(1)})
