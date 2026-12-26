const {createCanvas}=require('@napi-rs/canvas'),fs=require('node:fs'),assert=require('node:assert/strict')
const game=new Function(fs.readFileSync('build/Forge.html','utf8').split('<script>')[1].split('</script>')[0]+';return game')()
const screen=createCanvas(1360,800),db={},host={canvas:createCanvas,save:(k,v)=>db[k]=v,load:k=>db[k],ask:(t,v,f)=>f(input),edit:(s,f)=>f(input)}
let layered=process.argv.includes('--layers')
if(layered)host.surface=createCanvas(1360,800)
console.log(layered?'Layered canvases (excludes browser compositing)':'Single canvas')
let app=game(screen,host),input
let draw=()=>app.render(.016),click=(x,y)=>{app.down(x,y);app.up();draw()}
let tap=t=>{let b=app.buttons().find(b=>b.t===t);assert.ok(b,'Missing '+t);click(b.x+b.w/2,b.y+b.h/2)}
let tab=i=>click(36,95+i*77)
function shot(n){fs.writeFileSync('build/'+n+'.png',screen.toBuffer('image/png'))}
function sample(label,n=60){
 for(let i=0;i<5;i++)draw()
 let times=[]
 for(let i=0;i<n;i++){
  let t=performance.now();draw();times.push(performance.now()-t)
 }
 times.sort((a,b)=>a-b)
 console.log(label,(1000*n/times.reduce((a,b)=>a+b)).toFixed(1),'fps, p95 ms',times[Math.floor(n*.95)].toFixed(2))
}
sample('idle')
tab(4);for(let t of ['電池','AVR','モーター','サーボ','無線','カメラ','液晶']){tap(t);tap('＋ 配置')}
tab(5);tap('コンパイルして書込み');tap('▶  通電');sample('powered')
tab(6);tap('＋ 駆動軸');input=-80;tap(80);tap('＋ 操舵軸');tap('走行開始   ↑ ← →');sample('FPV',30)
tap('液晶で操縦  V');sample('FPV receiver',30);tap('追走視点に戻る  V')
tap('作業台に戻る');tab(1);tap('ねじ切り');tap('ねじ切りする  Enter')
assert.ok(app.world().parts[0].cells.length>500)
sample('thread',30)
tap('戻す');tap('ねじ切り')
let costs=[]
for(let i=0;i<10;i++){
 const t=performance.now()
 tap('ねじ切りする  Enter')
 costs.push(performance.now()-t)
 tap('戻す')
}
console.log('thread operation + first paint ms',costs.map(x=>x.toFixed(1)).join(' '))
