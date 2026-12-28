// The sandbox screens on many phone sizes: controls stay in the safe area, do not overlap, and work by touch.
const fs=require('node:fs'),assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas')
const html=fs.readFileSync('build/Forge.html','utf8')
new Function(fs.readFileSync('vendor/rapier.min.js','utf8')).call(globalThis)
const {play,qRot,add,sub,packBody}=new Function(html.split('<script>')[1].split('</script>')[0]+';return {play,qRot,add,sub,packBody}')()
;(async()=>{
 await RAPIER.init()
 let packs=[],kept,screen=createCanvas(390,664),host={touch:true,title:true,seed:7,save:p=>packs.push(p),keep:s=>kept={...s}},g=play(screen,host,RAPIER),s=g.sim(),k=1
 let run=n=>{for(let i=0;i<n;i++)g.frame(1/60)}
 let find=t=>{g.frame(.001);let q=g.buttons().find(q=>q.t.startsWith(t));assert.ok(q,'missing '+t+' on '+(g.page()||'game')+': '+g.buttons().map(q=>q.t));return q}
 let press=(t,hold)=>{let q=find(t),x=(q.x+q.w/2)*k,y=(q.y+q.h/2)*k;g.down(1,x,y);if(hold)run(hold);g.up(1);g.frame(1/60)}
 let look=p=>{let d=sub(p,s.eye());s.me.yaw=Math.atan2(d[0],-d[2]);s.me.pitch=Math.atan2(d[1],Math.hypot(d[0],d[2]));g.frame(1/60)}
 g.resize(390,664);assert.equal(g.page(),'title');press('はじめる');assert.equal(g.page(),'')
 g.open('map')
 let mapArea=find('目的地を指定')
 g.down(33,mapArea.x+mapArea.w*.82,mapArea.y+mapArea.h*.21);g.up(33);run(1)
 assert.ok(s.done.pin&&Number.isFinite(s.done.pin.x)&&Number.isFinite(s.done.pin.z))
 assert.deepEqual(packs.at(-1).meta.done.pin,s.done.pin)
 let pin=structuredClone(s.done.pin);press('広く');assert.deepEqual(s.done.pin,pin)
 press('目的地を解除');assert.equal(s.done.pin,undefined);press('閉じる')
 // Stick forward walks north; sliding a finger up looks down, as asked for.
 let z=s.me.p[2];g.down(1,82,664-86-40);run(40);g.up(1);assert.ok(s.me.p[2]<z-1.5)
 let p0=s.me.pitch;g.down(2,200,300);g.move(2,200,285);g.move(2,200,240);g.up(2);assert.ok(s.me.pitch<p0-.1)
 // A pinch changes the lens only. Releasing a second finger must not pick
 // up anything or cancel an unrelated continuous action.
 {
  let yaw=s.me.yaw,pitch=s.me.pitch,aim=s.forward(),side=[Math.cos(yaw),0,Math.sin(yaw)]
  let dx=()=>g.project(add(add(s.eye(),aim),side))[0]-195,x=dx()
  g.down(7,145,300);g.down(8,245,300);g.move(8,345,300);g.up(8);g.up(7)
  assert.ok(Math.abs(dx()/x-2)<1e-6,'two finger optical zoom')
  assert.equal(s.me.yaw,yaw);assert.equal(s.me.pitch,pitch);assert.ok(!s.hand.b)
  press('×2.0');assert.ok(Math.abs(dx()-x)<.01)
  x=dx();g.zoom(20);assert.ok(Math.abs(dx()/x-3)<1e-6);g.press('0',true);g.press('0',false)
  let old=s.grab,n=0;s.grab=()=>n++
  g.down(7,200,270);g.up(7,true);assert.equal(n,0);s.grab=old
  g.press('w',true);let z=s.me.p[2];g.down(31,82,580);g.up(31);run(5);g.press('w',false)
  assert.ok(s.me.p[2]<z-.15,'keyboard still works after joystick release')
  let j=find('ジャンプ'),y=s.me.p[1];g.down(9,j.x+15,j.y+15);g.up(9);run(4)
  assert.ok(s.me.p[1]>y+.1,'jump tap between frames')
  run(42)
 }
 s.warp([0,s.land.height(0,-3)+.05,-3]);run(5)
 let peb=[...s.chunks.values()].flatMap(c=>c.wild).filter(b=>b.pieces[0].m===1&&b.mass<8).sort((a,b)=>Math.hypot(a.p[0],a.p[2]+3)-Math.hypot(b.p[0],b.p[2]+3))[0]
 // Tapping a thing picks it up.
 look(add(peb.p,[.25,.25,0]));let [u,v]=g.project(peb.p);g.down(3,u,v);g.up(3);run(1);assert.ok(s.hand.b,'tap picks up')
 {
  let v=find('振る'),a=v.x+v.w/2,b=v.y+v.h/2
  g.down(21,a,b);g.up(21);assert.ok(s.swing(),'quick tap starts a swing')
  s.me.pitch=1.3;run(Math.ceil(s.hand.stats.time*60)+3)
  g.down(21,a,b);g.down(22,202,260);g.move(22,230,258);g.up(22);g.release()
  run(Math.ceil(s.hand.stats.time*60)+3);assert.ok(s.swing(),'keep swinging after lifting camera finger')
  g.up(21);run(Math.ceil(s.hand.stats.time*60)+3);assert.ok(!s.swing())
 }
 assert.ok(s.done.stone)
 press('くっつける');assert.ok(s.mode.join);look([.3,s.land.height(.3,-4.6),-4.6]);run(1);press('決定');assert.ok(!s.hand.b&&[...s.bodies.values()].some(b=>b.fixed),'fixed to the ground')
 press('1手戻す');assert.ok(s.hand.b);press('設計図');press('手に');assert.equal(s.book.length,1);press('材料');assert.equal(g.page(),'materials');press('設計図に戻る');press('消す');assert.equal(g.page(),'removePlan');press('戻る');assert.equal(s.book.length,1);press('閉じる')
 press('メニュー');press('設定');press('軽量');assert.equal(kept.shadow,0);press('すべて');press('閉じる');press('ゲーム');assert.ok(packs.length)
 // Layout at every size, empty handed, holding, joining, and on each page.
 for(let [w,h,t,r,b,l] of [[390,664,0,0,0,0],[393,852,59,0,34,0],[375,553,0,0,0,0],[320,454,0,0,0,0],[844,390,0,47,21,47],[667,331,0,0,0,0],[568,232,0,0,0,0],[1280,720,0,0,0,0],[1024,768,0,0,20,0],[768,1024,20,0,20,0],[1366,1024,24,0,20,0]]){
  g.resize(w,h,[t,r,b,l]);k=Math.max(.45,w<h?Math.min(1,(h-t-b)/530,(w-l-r)/350):Math.min(1,(h-t-b)/330,(w-l-r)/600))
  let check=name=>{
   g.frame(.001);let all=g.buttons().filter(q=>q.t!=='操縦')
   for(let q of all)assert.ok(q.w>0&&q.h>0&&q.x*k>=l-1&&q.y*k>=t-1&&(q.x+q.w)*k<=w-r+1&&(q.y+q.h)*k<=h-b+1,[w,h,name,'off screen',q.t].join())
   for(let i=0;i<all.length;i++)for(let j=0;j<i;j++){let p=all[i],q=all[j],ox=Math.min(p.x+p.w,q.x+q.w)-Math.max(p.x,q.x),oy=Math.min(p.y+p.h,q.y+q.h)-Math.max(p.y,q.y);assert.ok(ox<=10||oy<=10,[w,h,name,'overlap',p.t,q.t,Math.round(ox),Math.round(oy)].join())}
  }
  check('holding');press('くっつける');check('joining');press('やめる');press('置く');check('empty')
  for(let p of ['pause','goals','settings','help','book','stock','map','backup','confirm','title']){g.open(p);check(p)}
  g.open('');s.undo();run(1);if(!s.hand.b){let q=[...s.bodies.values()].find(b=>!b.fixed&&b.pieces[0].m===1);s.warp([q.p[0],s.land.height(q.p[0],q.p[2]+1.2)+.05,q.p[2]+1.2]);run(3);look(q.p);run(1);assert.ok(s.grab(),'take it again')}
 }
 // Pouch: put away, take out, swap, and remember across a save.
 g.resize(390,664);k=1;s.warp([0,s.land.height(0,-3)+.05,-3]);run(3);if(s.hand.b){press('置く')}{let q=[...s.chunks.values()].flatMap(c=>c.wild).concat([...s.bodies.values()]).filter(b=>b.pieces.length===1&&b.pieces[0].m===1&&b.mass<8&&!b.fixed)[0];s.warp([q.p[0],s.land.height(q.p[0],q.p[2]+1.2)+.05,q.p[2]+1.2]);run(3);look(q.p);run(1);assert.ok(s.grab(),'stone for the pouch')}
 let kg=s.hand.b.mass;press('腰袋1');assert.ok(!s.hand.b&&Math.abs(s.weigh()-kg)<.01);g.save();assert.ok(packs.at(-1).meta.pouch[0]);press('腰袋1');assert.ok(s.hand.b&&!s.weigh());press('腰袋2');press('腰袋2');press('置く')
 // Driving, settings of parts, creative stock and the help pages.
 g.resize(390,664);k=1;press('メニュー');press('クリエイティブ');assert.ok(s.rules.creative);if(s.hand.b)s.put();run(2);press('素材');press('操縦席');assert.ok(s.hand.b,'seat from the stock');s.put();run(40)
 let seat=[...s.bodies.values()].find(b=>b.pieces[0].m===26);s.warp([seat.p[0],s.land.height(seat.p[0],seat.p[2]+1.5)+.05,seat.p[2]+1.5]);run(3);look(seat.p);run(1);press('乗る');assert.ok(s.me.ride)
 for(let [w,h] of [[390,664],[320,454],[667,331],[568,232]]){g.resize(w,h);k=Math.max(.45,w<h?Math.min(1,h/530,w/350):Math.min(1,h/330,w/600));g.frame(.001);let all=g.buttons().filter(q=>q.t!=='操縦');for(let q of all)assert.ok(q.w>0&&q.h>0&&q.x*k>=-1&&q.y*k>=-1&&(q.x+q.w)*k<=w+1&&(q.y+q.h)*k<=h+1,'drive '+q.t);for(let i=0;i<all.length;i++)for(let j=0;j<i;j++){let p=all[i],q=all[j],ox=Math.min(p.x+p.w,q.x+q.w)-Math.max(p.x,q.x),oy=Math.min(p.y+p.h,q.y+q.h)-Math.max(p.y,q.y);assert.ok(ox<=10||oy<=10,'drive overlap '+p.t+q.t)}for(let p of ['stock','help']){g.open(p);g.frame(.001);for(let q of g.buttons())assert.ok(q.x*k>=-1&&(q.x+q.w)*k<=w+1&&q.y*k>=-1&&(q.y+q.h)*k<=h+1,p+' '+w+' '+q.t)}g.open('')}
 g.resize(390,664);k=1;press('降りる');assert.ok(!s.me.ride);g.open('help');press('次の');press('次の');press('閉じる')
 console.log('Sandbox screens: touch play, undo, blueprint, settings and 11 screen sizes OK')
})().catch(e=>{console.error(e);process.exit(1)})
