// End-to-end game input replay. Only the displayed control labels, coordinates
// and keyboard instructions drive these runs. No direct writes to game state.
const fs=require('node:fs'),{createCanvas}=require('@napi-rs/canvas'),assert=require('node:assert/strict')
const game=new Function(fs.readFileSync('build/Forge.html','utf8').split('<script>')[1].split('</script>')[0]+';return game')()
const width=1280,H=800,screen=createCanvas(width,H),ctx=screen.getContext('2d')
const labels=new Map(),text=ctx.fillText.bind(ctx)
ctx.fillText=(t,x,y,...args)=>{labels.set(String(t),{x,y});text(t,x,y,...args)}
let input='',app=game(screen,{canvas:createCanvas,ask:(label,val,submit)=>submit(String(input)),edit:(s,f)=>f(input)})
let traces=[],current
function render(dt=.016){
 labels.clear();app.render(dt)
 for(let [s,{x,y}] of labels)if(x===119&&(y===H-54-192+73||y===H-54-295+73)){
  if(s!==current){traces.push(s);current=s}
 }
}
function click(x,y){app.down(x,y);app.up();render()}
function tap(s){
 let p=labels.get(s)
 assert.ok(p,'Missing '+s+'; advice '+current)
 click(p.x,p.y)
}
function field(s,v){
 let p=labels.get(s);assert.ok(p,'Missing '+s+'; advice '+current)
 input=v;click(width-80,p.y)
}
function start(i){
 tap('課題');if(i)tap('次へ  ›')
 tap('専用の練習台で開始')
 assert.ok([...labels.keys()].some(s=>s.startsWith('次の操作')))
}
function finish(letter){
 assert.ok([...labels.keys()].some(s=>s.startsWith('達成！')),letter+' incomplete: '+current)
 fs.writeFileSync('build/lesson-'+letter+'.png',screen.toBuffer('image/png'))
 console.log('Guided task',letter,current)
 tap('元の作業台へ')
 assert.equal(JSON.stringify(app.world()),saved)
}
function stock(l,d,h){
 field('長さ X  mm',l);field('幅 Z  mm',d);field('厚さ Y  mm',h);tap('＋   作業台に追加')
}
function add(type,a=1,b=0){tap(type);field('＋ 節点',a);field('− 節点',b);tap('＋ 配置')}
function program(src){tap('コードを開く');input=src;tap('エディタを開く');tap('コンパイルして書込み')}
render();tap('穴あけ');tap('穴あけする  Enter')
render(.2)
let saved=JSON.stringify(app.world())
start(0)
stock(320,81,12);tap('#01');tap('撤去')
tap('加工を開く');field('方向  °',90);field('加工点 Z  mm',0);tap('切断する  Enter')
for(let i of [1,2]){
 tap('#0'+i);field('基準 Z  mm',i===1?-59.5:59.5)
}
for(let i of [1,2]){
 tap('#0'+i);tap('曲げ');field('方向  °',0);field('加工点 X  mm',110);field('曲げ角  °',8);tap('曲げする  Enter')
}
for(let i of [3,4]){
 tap('材料を開く');stock(120,40,12);tap('加工を開く')
 tap('右へ 90°');field('基準 Z  mm',0);field('基準 X  mm',i===3?-140:140)
}
for(let amps of [10,80]){
 tap('接合を開く')
 if(amps===80)for(let i=0;i<4;i++)tap('最後の接合を外す')
 tap('TIG');field('接合長  mm',5);field('電流  A',amps);field('送り  mm/s',20)
 for(let i of [1,2])for(let j of [3,4]){
  tap('#0'+i);field('接合相手  #',j);tap('接合する')
 }
 tap('試験を開く');field('端部荷重  N',1000);tap('荷重試験')
 assert.ok([...labels.keys()].some(s=>s.startsWith(amps===10?'破断    限界':'保持    限界')))
 if(amps===10)tap('戻す')
}
finish('A')
start(1);tap('炭素鋼 1045');stock(260,30,8)
tap('熱処理を開く');tap('先端を加熱')
tap('加工を開く');tap('鍛造');field('加工点 X  mm',60);tap('鍛造する  Enter')
tap('熱処理を開く');tap('水冷・焼入れ');tap('焼戻し');finish('B')
start(2);add('電池');add('スイッチ',1,2);add('抵抗',2,3);add('LED',3,0)
tap('▶  通電');tap('2 スイッチ  1→2');tap('開く');tap('閉じる');tap('Ⅱ  停止')
tap('3 抵抗  2→3');tap('素子を撤去')
tap('3 LED  3→0');field('＋ 節点',2);tap('選択を更新');tap('▶  通電')
for(let i=0;i<8;i++)render(.04)
finish('C')
start(3);for(let t of ['電池','AVR','モーター','サーボ'])add(t)
program('pwm(3,150);servo(4,200);');tap('▶  通電');render(.05);finish('D')
start(4);tap('穴あけ');tap('穴あけする  Enter');tap('回路を開く')
for(let t of ['電池','AVR','無線','カメラ','液晶','モーター','サーボ'])add(t)
program('pwm(3,radio(0));servo(4,radio(1));')
tap('試験を開く');field('車軸 X  mm',80);tap('＋ 駆動軸')
field('車軸 X  mm',-80);tap('＋ 操舵軸');tap('走行開始   ↑ ← →');tap('液晶で操縦  V')
app.press('ArrowUp',true)
for(let i=0;i<70;i++)render(.05)
app.press('ArrowUp',false);finish('E')
fs.writeFileSync('build/lessons.txt',traces.join('\n')+'\n')
console.log('All five guided replays passed. No human observation is implied.')
