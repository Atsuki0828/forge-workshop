// Random play: nothing may throw, no body may get a broken position, and every save must load again.
const fs=require('node:fs'),assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas')
new Function(fs.readFileSync('vendor/rapier.min.js','utf8')).call(globalThis)
const {play,sandbox}=new Function(fs.readFileSync('build/Forge.html','utf8').split('<script>')[1].split('</script>')[0]+';return {play,sandbox}')()
;(async()=>{
 await RAPIER.init();const rounds=+process.argv[2]||4,steps=+process.argv[3]||2500
 for(let n=0;n<rounds;n++){
  let x=n*7919+13,rnd=()=>{x=Math.imul(x^x>>>15,2246822519)+n|0;x^=x>>>13;return (x>>>0)/4294967296}
  let real=Math.random;Math.random=rnd
  let last=null,g=play(createCanvas(390,664),{touch:true,seed:n+3,save:p=>last=p},RAPIER),s=g.sim(),names=new Set(),worst=0
  g.resize(390,664);s.rules.creative=n%2===0
  if(n%2===0){let m=s.land.landmarks(0,0)[n%5];s.warp([m.x,Math.max(m.ground,m.kind==='sky'?m.h:0)+2,m.z+4])}
  for(let i=0;i<steps;i++){
   let t=performance.now()
   if(rnd()<.35){let l=g.buttons().filter(b=>!/精密|作り直|拠点|軽量|爆発|火・|砂|画面|影|草|BGM|効果/.test(b.t));if(l.length){let b=l[Math.floor(rnd()*l.length)];names.add(b.t.split(/[ ：　]/)[0]);g.down(1,b.x+b.w*rnd(),b.y+b.h*rnd());if(rnd()<.7){g.frame(1/30);g.up(1)}}}
   if(rnd()<.3){let near=[...s.bodies.values(),...[...s.chunks.values()].flatMap(c=>c.wild)].filter(b=>Math.hypot(b.p[0]-s.me.p[0],b.p[2]-s.me.p[2])<4);if(near.length){let b=near[Math.floor(rnd()*near.length)],e=s.eye(),d=[b.p[0]-e[0],b.p[1]-e[1],b.p[2]-e[2]];s.me.yaw=Math.atan2(d[0],-d[2]);s.me.pitch=Math.atan2(d[1],Math.hypot(d[0],d[2]))}}
   if(rnd()<.03){g.press(rnd()<.5?'w':'d',rnd()<.7);g.press(' ',rnd()<.3)}
   if(rnd()<.004)s.explode([s.me.p[0]+rnd()*4-2,s.me.p[1],s.me.p[2]+rnd()*4-2],.5+rnd())
   if(rnd()<.01){let l=[...s.bodies.values()];if(l.length)s.life.sparks(l[Math.floor(rnd()*l.length)].p)}
   if(g.page()==='title'||g.page()==='confirm')g.open('')
   g.frame(1/30);worst=Math.max(worst,performance.now()-t)
   for(let b of s.bodies.values())for(let k of b.isle)assert.ok(k.p.every(isFinite),'broken position')
  }
  Math.random=real;g.save();let again=sandbox(RAPIER,{saved:JSON.parse(JSON.stringify({meta:last.meta,chunks:s.pack().chunks}))});for(let i=0;i<30;i++)again.step(1/30)
  console.log('  round',n,'buttons',names.size,'bodies',s.bodies.size,'worst frame',worst.toFixed(0)+'ms')
 }
 console.log('Random play: no failures')
})().catch(e=>{console.error(e);process.exit(1)})
