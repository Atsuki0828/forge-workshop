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
 // Stick forward walks north; sliding a finger up looks down, as asked for.
 let z=s.me.p[2];g.down(1,82,664-86-40);run(40);g.up(1);assert.ok(s.me.p[2]<z-1.5)
 let p0=s.me.pitch;g.down(2,200,300);g.move(2,200,285);g.move(2,200,240);g.up(2);assert.ok(s.me.pitch<p0-.1)
 s.warp([0,s.land.height(0,-3)+.05,-3]);run(5)
 let peb=[...s.chunks.values()].flatMap(c=>c.wild).filter(b=>b.pieces[0].m===1&&b.mass<8).sort((a,b)=>Math.hypot(a.p[0],a.p[2]+3)-Math.hypot(b.p[0],b.p[2]+3))[0]
 // Tapping a thing picks it up.
 look(add(peb.p,[.25,.25,0]));let [u,v]=g.project(peb.p);g.down(3,u,v);g.up(3);run(1);assert.ok(s.hand.b,'tap picks up')
 assert.ok(s.done.stone)
 press('くっつける');assert.ok(s.mode.join);look([.3,s.land.height(.3,-4.6),-4.6]);run(1);press('決定');assert.ok(!s.hand.b&&[...s.bodies.values()].some(b=>b.fixed),'fixed to the ground')
 press('1手戻す');assert.ok(s.hand.b);press('設計図');press('手に');assert.equal(s.book.length,1);press('閉じる')
 press('メニュー');press('設定');press('軽量');assert.equal(kept.shadow,0);press('すべて');press('閉じる');press('ゲーム');assert.ok(packs.length)
 // Layout at every size, empty handed, holding, joining, and on each page.
 for(let [w,h,t,r,b,l] of [[390,664,0,0,0,0],[393,852,59,0,34,0],[375,553,0,0,0,0],[320,454,0,0,0,0],[844,390,0,47,21,47],[667,331,0,0,0,0],[568,232,0,0,0,0],[1280,720,0,0,0,0]]){
  g.resize(w,h,[t,r,b,l]);k=Math.max(.45,w<h?Math.min(1,(h-t-b)/530,(w-l-r)/350):Math.min(1,(h-t-b)/330,(w-l-r)/600))
  let check=name=>{
   g.frame(.001);let all=g.buttons().filter(q=>q.t!=='操縦')
   for(let q of all)assert.ok(q.x*k>=l-1&&q.y*k>=t-1&&(q.x+q.w)*k<=w-r+1&&(q.y+q.h)*k<=h-b+1,[w,h,name,'off screen',q.t].join())
   for(let i=0;i<all.length;i++)for(let j=0;j<i;j++){let p=all[i],q=all[j],ox=Math.min(p.x+p.w,q.x+q.w)-Math.max(p.x,q.x),oy=Math.min(p.y+p.h,q.y+q.h)-Math.max(p.y,q.y);assert.ok(ox<=10||oy<=10,[w,h,name,'overlap',p.t,q.t,Math.round(ox),Math.round(oy)].join())}
  }
  check('holding');press('くっつける');check('joining');press('やめる');press('置く');check('empty')
  for(let p of ['pause','goals','settings','help','book','map','backup','confirm','title']){g.open(p);check(p)}
  g.open('');s.undo();run(1);if(!s.hand.b){let q=[...s.bodies.values()].find(b=>!b.fixed&&b.pieces[0].m===1);s.warp([q.p[0],s.land.height(q.p[0],q.p[2]+1.2)+.05,q.p[2]+1.2]);run(3);look(q.p);run(1);assert.ok(s.grab(),'take it again')}
 }
 // Pouch: put away, take out, swap, and remember across a save.
 g.resize(390,664);k=1;s.warp([0,s.land.height(0,-3)+.05,-3]);run(3);if(s.hand.b){press('置く')}{let q=[...s.chunks.values()].flatMap(c=>c.wild).concat([...s.bodies.values()]).filter(b=>b.pieces.length===1&&b.pieces[0].m===1&&b.mass<8&&!b.fixed)[0];s.warp([q.p[0],s.land.height(q.p[0],q.p[2]+1.2)+.05,q.p[2]+1.2]);run(3);look(q.p);run(1);assert.ok(s.grab(),'stone for the pouch')}
 let kg=s.hand.b.mass;press('腰袋1');assert.ok(!s.hand.b&&Math.abs(s.weigh()-kg)<.01);g.save();assert.ok(packs.at(-1).meta.pouch[0]);press('腰袋1');assert.ok(s.hand.b&&!s.weigh());press('腰袋2');press('腰袋2');press('置く')
 // Driving, settings of parts, creative stock and the help pages.
 g.resize(390,664);k=1;press('メニュー');press('クリエイティブ');assert.ok(s.rules.creative);if(s.hand.b)s.put();run(2);press('素材');press('操縦席');assert.ok(s.hand.b,'seat from the stock');s.put();run(40)
 let seat=[...s.bodies.values()].find(b=>b.pieces[0].m===26);s.warp([seat.p[0],s.land.height(seat.p[0],seat.p[2]+1.5)+.05,seat.p[2]+1.5]);run(3);look(seat.p);run(1);press('乗る');assert.ok(s.me.ride)
 for(let [w,h] of [[390,664],[320,454],[667,331],[568,232]]){g.resize(w,h);k=Math.max(.45,w<h?Math.min(1,h/530,w/350):Math.min(1,h/330,w/600));g.frame(.001);let all=g.buttons().filter(q=>q.t!=='操縦');for(let q of all)assert.ok(q.x*k>=-1&&q.y*k>=-1&&(q.x+q.w)*k<=w+1&&(q.y+q.h)*k<=h+1,'drive '+q.t);for(let i=0;i<all.length;i++)for(let j=0;j<i;j++){let p=all[i],q=all[j],ox=Math.min(p.x+p.w,q.x+q.w)-Math.max(p.x,q.x),oy=Math.min(p.y+p.h,q.y+q.h)-Math.max(p.y,q.y);assert.ok(ox<=10||oy<=10,'drive overlap '+p.t+q.t)}for(let p of ['stock','help']){g.open(p);g.frame(.001);for(let q of g.buttons())assert.ok(q.x*k>=-1&&(q.x+q.w)*k<=w+1&&q.y*k>=-1&&(q.y+q.h)*k<=h+1,p+' '+w+' '+q.t)}g.open('')}
 g.resize(390,664);k=1;press('降りる');assert.ok(!s.me.ride);g.open('help');press('次の');press('次の');press('閉じる')
 console.log('Sandbox screens: touch play, undo, blueprint, settings and 8 screen sizes OK')
})().catch(e=>{console.error(e);process.exit(1)})
