const {createCanvas}=require('@napi-rs/canvas'),fs=require('node:fs'),assert=require('node:assert/strict')
const game=new Function(fs.readFileSync('build/Forge.html','utf8').split('<script>')[1].split('</script>')[0]+';return game')()
const screen=createCanvas(1360,800),db={},host={canvas:createCanvas,save:(k,v)=>db[k]=v,load:k=>db[k],ask:(t,v,f)=>f(input),edit:(s,f)=>f(input)}
const labels=new Map(),canvasContext=screen.getContext("2d"),paint=canvasContext.fillText.bind(canvasContext);canvasContext.fillText=(t,x,y,...args)=>{labels.set(t,y);paint(t,x,y,...args)}
let app=game(screen,host),input
let draw=()=>app.render(.016),click=(x,y)=>{app.down(x,y);app.up();draw()}
let tap=t=>{let b=app.buttons().find(b=>b.t===t);assert.ok(b,'Missing '+t);click(b.x+b.w/2,b.y+b.h/2)}
let tab=i=>click(36,95+i*77)
function shot(n){fs.writeFileSync('build/'+n+'.png',screen.toBuffer('image/png'))}
draw();shot('Forge')
tap('穴あけ');tap('穴あけする  Enter');shot('hole')
assert.ok(app.world().parts[0].cells.length>1)
tap('切断');tap('切断する  Enter')
assert.equal(app.world().parts.length,2)
tab(3);tap('接合する');shot('joint')
assert.equal(app.world().links.length,1)
tab(4);tap('＋ 配置');tap('AVR');tap('＋ 配置')
for(let t of ['モーター','サーボ','無線','カメラ','液晶']){tap(t);tap('＋ 配置')}
tab(5);input='pwm(3,radio(0));\nservo(4,radio(1));';tap('エディタを開く');tap('コンパイルして書込み')
tab(4);tap('▶  通電');draw();shot('wired')
tab(6);input=20;tap(80);tap('＋ 駆動軸');input=-80;tap(20);tap('＋ 操舵軸');tap('走行開始   ↑ ← →');app.press('ArrowUp',true)
for(let i=0;i<25;i++)draw()
shot('FPV')
tap('液晶で操縦  V');draw();shot('camera');app.press('v',true);draw()
assert.ok(app.world().frames>0&&app.world().car.travel>0)
app.press('Escape',true);draw();tap('保存');tab(7);tap('新しい作業台');tap('設計を読み込む')
assert.equal(app.world().elec.length,7)
tap('ガイド');shot('guide')
console.log('UI OK')
// Operate only through screen coordinates. Text entry comes through the numeric dialog callback.
const reset=()=>{app=game(screen,host);draw()}
function setField(label,value){
 const f=labels.get(label);assert.ok(f,'no label '+label)
 input=String(value);click(1360-16-65,f)
}
const addStock=(l,b,h)=>{tab(0);setField('長さ X  mm',l);setField('幅 Z  mm',b);setField('厚さ Y  mm',h);tap('＋   作業台に追加')}
reset()
addStock(320,81,12);tap('#01');tap('撤去');tab(1)
setField('方向  °',90);setField('加工点 Z  mm',0);tap('切断する  Enter')
for(let a of [1,2]){
 tap('#0'+a);setField('基準 Z  mm',a===1?-59.5:59.5)
 tap('曲げ');setField('方向  °',0);setField('加工点 X  mm',110);setField('曲げ角  °',8);tap('曲げする  Enter')
}
for(let a of [3,4]){
 addStock(120,40,12);tab(1);tap('右へ 90°');setField('基準 Z  mm',0);setField('基準 X  mm',a===3?-140:140)
}
tab(3);setField('接合長  mm',4);setField('電流  A',15)
for(let i of [1,2])for(let j of [3,4]){
 tap('#0'+i);setField('接合相手  #',j);tap('接合する')
}
shot('frame');assert.equal(app.world().links.length,4)
tab(6);setField('端部荷重  N',3000);tap('荷重試験');assert.ok(app.world().lastTest.broken)
tap('戻す');assert.ok(!app.world().lastTest)
console.log('A GUI frame joints and overload passed')
reset()
tab(0);tap('炭素鋼 1045');addStock(260,30,8);tab(2);tap('先端を加熱')
tab(1);tap('鍛造');setField('加工点 X  mm',60);tap('鍛造する  Enter')
tab(2);tap('水冷・焼入れ');assert.equal(app.world().parts[1].hard.at(-1),595)
tap('焼戻し');shot('temper');assert.ok(app.world().parts[1].hard.at(-1)<595)
console.log('B GUI heat treatment passed')
reset()
tab(4)
for(let [t,a,b] of [['電池',1,0],['スイッチ',1,2],['抵抗',2,3],['LED',3,0]]){
 tap(t);setField('＋ 節点',a);setField('− 節点',b);tap('＋ 配置')
}
tap('▶  通電');draw();assert.ok(app.world().elec[3].I>.012)
tap('2 スイッチ  1→2');tap('開く');assert.ok(app.world().elec[3].I<.0001);tap('閉じる')
tap('Ⅱ  停止');tap('3 抵抗  2→3');tap('素子を撤去')
tap('3 LED  3→0');setField('＋ 節点',2);tap('選択を更新');tap('▶  通電')
for(let i=0;i<10;i++)draw()
assert.ok(app.world().elec[2].T>130&&!app.world().elec[2].burn)
for(let i=0;i<6;i++)draw()
shot('burn');assert.ok(app.world().elec[2].burn)
console.log('C GUI switch, wire change, LED burnout passed')
reset()
app.press('w',true)
for(let i=0;i<5;i++)draw()
app.press('w',false);app.down(600,370,true);app.move(680,400);app.up();draw();shot('walk')
app.press('f',true);draw()
tap('ガイド');tap('試してみる');draw();shot('step')
tap('自由工作');tab(5);input='pwm(3, 180);\nservo(4, 200);';tap('エディタを開く');tap('コンパイルして書込み')
tab(4)
for(let t of ['電池','AVR','モーター','サーボ']){tap(t);tap('＋ 配置')}
tap('▶  通電')
for(let i=0;i<12;i++)draw()
let [battery,board,motor,servo]=app.world().elec
assert.ok(motor.omega>0&&servo.angle>45)
tap('Ⅱ  停止');shot('servo')
console.log('D GUI custom code, PWM and servo passed')
reset();tap('2点計測  M');click(490,380);click(691,410);shot('measure');tap('計測を終了')
tap('切断する  Enter');tab(3);tap('接合する');tab(7);tap('接合した一式を部品登録');tap('登録した部品を追加')
assert.equal(app.world().parts.length,4);assert.equal(app.world().links.length,2)
tap('戻す');assert.equal(app.world().links.length,1)
console.log('GUI ruler, linked module and Undo passed')
reset();tab(0);tap('樹脂 ABS');addStock(140,80,6);tab(1);tap('3Dプリント')
setField('長さ  mm',20);setField('幅  mm',20);setField('深さ・積層厚  mm',2)
tap('3Dプリントする  Enter')
tap('傾き・高さの数値 ▼');setField('上面から Y  mm',-2);setField('加工点 X  mm',10);tap('3Dプリントする  Enter')
assert.equal(app.world().parts[1].cells.length,3)
tap('視点を戻す  F');shot('print')
reset();tap('ねじ切り');tap('傾き・高さの数値 ▼');setField('傾斜  °',25);tap('ねじ切りする  Enter')
assert.ok(app.world().parts[0].cells.length>500)
shot('thread')
console.log('GUI overlapping ABS paths and inclined thread passed')
