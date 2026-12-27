const fs=require('node:fs'),assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas')
let {game,gestures}=new Function(fs.readFileSync('build/Forge.html','utf8').split('<script>')[1].split('</script>')[0]+';return {game,gestures}')()
let canvas=createCanvas(390,360),app=game(canvas,{canvas:createCanvas,touch:true}),mode='orbit'
let ui=gestures(app,()=>mode),draw=()=>app.render(.016),world=()=>JSON.stringify(app.world(),(k,v)=>v&&v.constructor===Object?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v)
let click=t=>{
 let c=app.controls(),item=c.items.find(o=>o.t===t&&o.fn)
 assert.ok(item,t);item.fn();draw()
}
draw()
let p=world(),before=canvas.toBuffer('image/png')
ui.start(1,190,180);ui.move(1,240,130);ui.end(1);draw()
assert.equal(world(),p);assert.ok(!before.equals(canvas.toBuffer('image/png')))
app.controls().home();draw()
ui.start(1,150,180);ui.start(2,240,180);ui.move(2,280,200);ui.end(1);ui.move(2,200,300);ui.end(2);draw()
assert.equal(world(),p);assert.ok(!before.equals(canvas.toBuffer('image/png')))
app.controls().home();draw()
mode='move';app.controls().setGrab(true);draw();ui.start(1,195,180);ui.move(1,245,180);ui.end(1);draw()
assert.notEqual(world(),p);app.controls().back();draw();assert.equal(world(),p)
mode='orbit';app.controls().setGrab(false);draw();ui.start(1,190,180);ui.end(1);draw();click('穴あけ');click('穴あけする')
assert.ok(app.world().parts[0].cells.length>1)
let changed=world()
for(let size of [[844,250],[820,860],[1024,620],[375,310]]){
 app.resize(...size);draw();assert.equal(world(),changed)
 for(let i=0;i<8;i++){app.controls().select(i);assert.ok(app.controls().items.some(x=>x.fn))}
}
app.controls().start(1);draw();assert.ok(app.controls().advice);app.controls().leaveLab();draw();assert.equal(world(),changed)
console.log('Touch: orbit, two-finger zoom/pan, move, Undo, tap machining, resize, eight panels and practice bench OK')
