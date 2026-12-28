// Start with no inventory or camera preparation, then use the same focus
// and grab controls a first-time visitor sees in the normal world.
const fs=require('node:fs'),assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas')
const read=f=>fs.readFileSync(f,'utf8')
new Function(read('vendor/rapier.min.js')).call(globalThis)
const {play}=new Function(read('build/Forge.html').split('<script>')[1].split('</script>')[0]+';return {play}')()
;(async()=>{
 await RAPIER.init()
 let failures=[],bad=[],n=Number(process.argv[2]||6)
 for(let i=0;i<n;i++){
  let seed=i*73+7,touch=!(i%2),w=touch?390:1024,h=touch?740:768
  let g=play(createCanvas(w,h),{seed,touch},RAPIER),s=g.sim()
  g.resize(w,h);g.frame(.02)
  function tap(name){
   let b=g.buttons().find(b=>b.t===name)
   if(!b)return false
   g.down(1,b.x+b.w/2,b.y+b.h/2);g.up(1);return true
  }
  if(touch)tap('目標を見る');else g.press('l',true)
  for(let j=0;j<16;j++)g.frame(1/30)
  if(touch)tap('持つ');else g.press('e',true)
  if(!s.done.stone||s.hand.b?.pieces[0].m!==1)bad.push(seed)
  function waitFrames(n){for(let k=0;k<n;k++)g.frame(1/30)}
  function focus(){
   g.frame(1/30)
   if(touch)tap('目標を見る')
   else{g.press('l',true);g.press('l',false)}
   waitFrames(20)
  }
  function grab(){if(touch)tap('持つ');else{g.press('e',true);g.press('e',false)}}
  focus()
  for(let k=0;k<10&&!s.done.chip;k++){
   if(touch)tap('振る')
   else{g.click(0);g.release()}
   waitFrames(18)
  }
  if(s.done.chip){
   focus()
   if(touch)tap('くっつける');else g.press('e',true)
   g.frame(1/30)
   if(touch)tap('決定');else g.click(0)
   waitFrames(40)
   focus();grab()
  }
  if(!s.done.chip||!s.done.axe||!s.done.grip)failures.push([seed,!!s.done.chip,!!s.done.axe,!!s.done.grip])
  s.physics.free()
  if(i%50===49)console.log(i+1,"runs",failures.length,"failed",failures.slice(0,2))
 }
 console.log('First pickup',n-bad.length,'/',n,'missed',bad.slice(0,12))
 assert.equal(bad.length,0)
 console.log("Stone axe pickup",n-failures.length,"/",n,failures.slice(0,10))
 assert.equal(failures.length,0)
})().catch(e=>{console.error(e);process.exit(1)})
