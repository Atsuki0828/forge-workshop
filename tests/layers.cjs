// Same game instances, one using the layered browser path and one single canvas.
// Compare the actual scene pixels underneath the Japanese controls.
const {createCanvas}=require('@napi-rs/canvas'),fs=require('node:fs'),assert=require('node:assert/strict')
const game=new Function(fs.readFileSync('build/Forge.html','utf8').split('<script>')[1].split('</script>')[0]+';return game')()
const create=()=>createCanvas(1280,800)
const surface=create(),overlay=create(),flat=create(),base=surface.getContext('2d')
let paints=0
const send=base.putImageData.bind(base)
base.putImageData=(...args)=>{paints++;send(...args)}
const apps=[game(overlay,{canvas:createCanvas,surface}),game(flat,{canvas:createCanvas})]
function render(){
 for(let app of apps)app.render(.016)
 let a=base.getImageData(160,240,600,220),b=flat.getContext('2d').getImageData(160,240,600,220)
 // HUD is transparent over most of this region
 let mask=overlay.getContext('2d').getImageData(160,240,600,220).data
 let count=0
 for(let i=0;i<mask.length;i+=4)if(!mask[i+3]){
  count++
  for(let j=0;j<4;j++)assert.equal(a.data[i+j],b.data[i+j])
 }
 assert.ok(count>60000)
}
function click(t){
 for(let app of apps){
  let b=app.buttons().find(b=>b.t===t)
  if(!b&&Number.isInteger(t))b={x:35,y:90+t*77}
  assert.ok(b,t)
  app.down(b.x+3,b.y+3);app.up()
 }
 render()
}
render();render();click('穴あけ')
assert.equal(paints,1)
click('穴あけする  Enter')
assert.equal(paints,2)
click('戻す')
assert.equal(paints,3)
click(4);click('＋ 配置')
assert.equal(paints,4)
click('抵抗');click('＋ 配置');click('端子を反転')
assert.equal(paints,6)
for(let app of apps)app.wheel(200)
render();render()
assert.equal(paints,7)
console.log('Layered 3D rendering, camera, pins, undo and cache invalidation OK')
