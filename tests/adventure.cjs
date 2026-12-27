const fs=require('node:fs'),assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas')
const adventure=new Function(fs.readFileSync('build/Forge.html','utf8').split('<script>')[1].split('</script>')[0]+';return adventure')()
let saved,screen=createCanvas(1080,700),host={canvas:createCanvas,touch:true,load:()=>saved,save:(k,v)=>saved=v}
let game=adventure(screen,host)
let draw=(dt=.016)=>game.frame(dt),click=t=>{
 let b=game.buttons().find(b=>b.t.startsWith(t));assert.ok(b,'missing '+t)
 game.down(1,b.x+b.w/2,b.y+b.h/2);game.up(1);draw()
}
let shot=n=>fs.writeFileSync('build/'+n+'.png',screen.toBuffer('image/png'))
draw();shot('wild')
game.resize(390,844);draw();shot('portrait')
game.down(1,78,715)
for(let i=0;i<10;i++)draw(.1)
game.up(1)
assert.ok(game.world().found>=3)
click('組立');shot('builder')
for(let i=0;i<3;i++)click('取付')
click('戻る');click('自動')
game.resize(844,390);draw();shot('driver')
game.press('w',true)
for(let i=0;i<40;i++)draw(.1)
game.press('w',false);shot('battle')
assert.ok(game.world().kills>=1)
click('メニュー');click('地図');shot('map')
game.save()
let copy=adventure(screen,host)
assert.deepEqual(copy.world(),game.world())
console.log('Adventure HUD inputs, portrait collection, fitting, landscape combat, map and save passed')
click('閉じる')
game.resize(667,375);draw();shot('compact')
click('組立');shot('sidefit');click('戻る')
game.world().bag=[10,10,10]
click('組立');click('取付');click('取付');click('戻る')
click('メニュー');click('空の輪')
game.press('w',true)
for(let i=0;i<74;i++)draw(.1)
shot('sky')
assert.ok(game.world().y>5)

// Heavy effects can be switched off, and the choice survives a reload.
game.press('w',false);click('メニュー');click('設定')
click('爆発');assert.equal(game.settings().explosion,0)
click('軽量モード')
for(let k of ['explosion','dust','muzzle','shake','shadow','grass'])assert.equal(game.settings()[k],0,k)
assert.equal(game.settings().bgm,1)
assert.equal(adventure(screen,host).settings().grass,0)
click('すべてON');assert.equal(game.settings().explosion,1)
// The suggested mounts keep a freshly fitted machine close to balanced.
let store,fresh=adventure(screen,{canvas:createCanvas,touch:true,load:()=>store,save:(k,v)=>store=v})
let tap=t=>{let b=fresh.buttons().find(b=>b.t.startsWith(t));assert.ok(b,'missing '+t);fresh.down(1,b.x+b.w/2,b.y+b.h/2);fresh.up(1);fresh.frame(.016)}
fresh.resize(390,844);fresh.frame(.016);fresh.world().bag=[60,60,60];tap('組立')
for(let i=0;i<5;i++)tap(fresh.buttons().some(b=>b.t.startsWith('取付'))?'取付':'交換')
let balance=new Function(fs.readFileSync('build/Forge.html','utf8').split('<script>')[1].split('</script>')[0]+';return wildBalance')()(fresh.world())
assert.ok(Math.hypot(balance.x,balance.z)<.2,JSON.stringify(balance))
console.log('Adventure settings and balanced mount suggestions passed')
// Phone sizes with browser bars and cut-outs: every control stays inside the safe area and none overlap.
for(let [w,h,t,r,b,l] of [[390,664,0,0,0,0],[393,852,59,0,34,0],[375,553,0,0,0,0],[320,454,0,0,0,0],[360,560,0,0,0,0],[844,390,0,47,21,47],[667,331,0,0,0,0],[852,300,0,59,21,59],[568,232,0,0,0,0]]){
 fresh.press('escape',true);if(fresh.page())fresh.press('escape',true)
 let o=fresh.world();Object.assign(o,{x:0,z:30,y:20,v:15,flight:true,race:null,dead:0,hp:100,enemies:[],shots:[]})
 fresh.resize(w,h,[t,r,b,l])
 let k=w<h?Math.min(1,(h-t-b)/530,w/350):Math.min(1,(h-t-b)/330,(w-l-r)/600)
 for(let page of ['','build','pause','settings','help','map']){
  if(page==='build')tapAt('組立');else if(page==='pause')tapAt('メニュー')
  else if(page)tapAt({settings:'設定',help:'操作と',map:'地図'}[page])
  fresh.frame(.016)
  let name=[w,h,page].join(),all=fresh.buttons().filter(q=>q.t!=='操縦')
  for(let q of all)assert.ok(q.x*k>=l-1&&q.y*k>=t-1&&(q.x+q.w)*k<=w-r+1&&(q.y+q.h)*k<=h-b+1,name+' off screen: '+q.t+JSON.stringify([q.x*k,q.y*k,q.w*k,q.h*k]))
  if(page!=='map')for(let i=0;i<all.length;i++)for(let j=0;j<i;j++){
   let p=all[i],q=all[j],ox=Math.min(p.x+p.w,q.x+q.w)-Math.max(p.x,q.x),oy=Math.min(p.y+p.h,q.y+q.h)-Math.max(p.y,q.y)
   assert.ok(ox<=9||oy<=9,name+' overlap: '+p.t+' / '+q.t+' '+[ox,oy].map(Math.round))
  }
  if(page==='build')tapAt('戻る')
  else if(['settings','help','map'].includes(page)){tapAt('閉じる');if(!fresh.page())tapAt('メニュー')}
 }
 function tapAt(t){fresh.frame(.016);let q=fresh.buttons().find(q=>q.t.startsWith(t));assert.ok(q,[w,h,'missing '+t,fresh.page()].join());fresh.down(1,(q.x+q.w/2)*k,(q.y+q.h/2)*k);fresh.up(1);fresh.frame(.016)}
}
console.log('Adventure phone layouts stay on screen without overlaps')
