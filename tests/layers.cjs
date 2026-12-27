// Same game instances, one using the layered browser path and one single canvas.
// Compare the actual scene pixels underneath the Japanese controls.
const {createCanvas}=require('@napi-rs/canvas'),fs=require('node:fs'),assert=require('node:assert/strict')
const game=new Function(fs.readFileSync('build/Forge.html','utf8').split('<script>')[1].split('</script>')[0]+';return game')()
const create=()=>createCanvas(1280,800)
const surface=create(),overlay=create(),flat=create(),base=surface.getContext('2d')
let paints=0
const send=base.putImageData.bind(base)
base.putImageData=(...args)=>{paints++;send(...args)}
const apps=[game(overlay,{canvas:createCanvas,surface,steady:true}),game(flat,{canvas:createCanvas})]
function render(){
 for(let app of apps)app.render(.016)
 let a=base.getImageData(160-90,240-66,600,220),b=flat.getContext('2d').getImageData(160,240,600,220)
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
render();render();let step=(name,n)=>{let at=paints;click(name);assert.equal(paints-at,n,String(name))}
step('穴あけ',1);step('穴あけする  Enter',1);step('戻す',1)
step(4,1);step('＋ 配置',1);step('抵抗',0);step('＋ 配置',1);step('端子を反転',1)
let at=paints
for(let app of apps)app.wheel(200)
render();render()
assert.equal(paints-at,1)
console.log('Layered 3D rendering, camera, pins, undo and cache invalidation OK')
