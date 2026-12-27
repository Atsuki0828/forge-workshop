// Pointer coordinates are converted from CSS pixels into the live scene buffer.
function gestures(app,mode){
 let fingers=new Map(),multi=false,drag=false
 function pair(){
  let [a,b]=fingers.values()
  return [(a.x+b.x)/2,(a.y+b.y)/2,max(1,hypot(a.x-b.x,a.y-b.y))]
 }
 function start(id,x,y){
  fingers.set(id,{x,y,x0:x,y0:y})
  if(fingers.size>1){app.up(true);multi=true;drag=false}
  else if(app.grip?.(x,y)){drag=true;app.down(x,y)}
 }
 function move(id,x,y,scale=1){
  let p=fingers.get(id);if(!p)return
  if(multi){
   if(fingers.size===2){
    let a=pair();p.x=x;p.y=y
    let b=pair();app.pan(b[0]-a[0],b[1]-a[1],b[2]/a[2],...b)
   }
   return
  }
  if(!drag&&hypot(x-p.x0,y-p.y0)>5*scale){
   drag=true;app.down(p.x0,p.y0,mode()!=='move')
  }
  if(drag)app.move(x,y)
 }
 function end(id,cancel=false){
  let p=fingers.get(id);if(!p)return
  if(!cancel&&!drag&&!multi)app.down(p.x0,p.y0)
  app.up(cancel);fingers.delete(id)
  if(!fingers.size)multi=drag=false
 }
 return {start,move,end,clear(){fingers.clear();multi=drag=false;app.up(true)}}
}
function mountTouch(app,canvas,surface){
 const el=(tag,parent,cls='',label='')=>{
  let a=document.createElement(tag);a.className=cls;a.textContent=label;parent.append(a);return a
 }
 let root=el('main',document.body,'mobile')
 el('style',root,'',`
 .mobile{--bg:#101922;--mint:#7be6d3;position:fixed;inset:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);color:#f4f8fb;font:14px/1.45 system-ui,sans-serif;background:var(--bg);display:grid;grid-template:"head" 50px "scene" minmax(0,1fr) "bar" 48px "tabs" 48px "panel" min(40dvh,380px)/minmax(0,1fr);user-select:none;-webkit-user-select:none}
 .mobile.closed{grid-template-rows:50px minmax(0,1fr) 48px 48px 0}
 .mobile button{font:600 14px system-ui;color:#eef6fa;background:#263746;border:0;border-radius:9px;min-height:44px;padding:0 10px;touch-action:manipulation;white-space:nowrap}
 .mobile button.active{background:#ff9c52;color:#192028}
 .mobile button:active{background:var(--mint);color:#132729}
 .mobile .rail{display:flex;align-items:center;gap:5px;padding:0 7px;overflow:auto;scrollbar-width:none}
 .head{grid-area:head}.head b{color:var(--mint);letter-spacing:1px;padding:0 6px}
 .stage{grid-area:scene;position:relative;overflow:hidden}
 .stage canvas{position:absolute!important;inset:0;width:100%;height:100%;touch-action:none}
 .stage output,.stage aside{position:absolute;left:9px;background:#101922e8;border-radius:9px;padding:6px 10px;pointer-events:none;max-width:calc(100% - 38px);font-size:13px}
 .stage output{top:9px;color:var(--mint)}.stage aside{bottom:9px}.stage aside.high{bottom:auto;top:46px}
 .bar{grid-area:bar}.tabs{grid-area:tabs;background:#172531}
 .tabs button{flex:1;padding:0 8px}
 .panel{grid-area:panel;overflow-y:auto;background:#192633;overscroll-behavior:contain}
 .panel section{padding:8px 10px 28px}
 .panel article{display:flex;gap:5px;align-items:center;margin:5px 0;flex-wrap:wrap}
 .panel article button{flex:1;min-width:44px;padding:0 6px}
 .panel article span{flex:1;min-width:100px;overflow-wrap:anywhere}
 .panel article span~button{flex:0 0 auto;min-width:44px}
 .panel article span~button:nth-child(3){min-width:68px}
 .mobile .drive{display:flex;position:absolute;bottom:10px;left:10px;right:10px;justify-content:space-between;gap:5px}
 .drive button{touch-action:none;min-width:50px;font-size:21px;background:#142737e8}
 .drive button:nth-child(3){margin-left:auto}
 .mobile [hidden]{display:none!important}
 .mobile .scope{width:100%;height:96px;background:#0c1d28}
 @media (orientation:landscape) and (min-width:640px),(min-width:900px){
 .mobile{grid-template:"head head" 50px "scene panel" minmax(0,1fr) "bar panel" 48px "tabs tabs" 48px/minmax(0,1fr) clamp(300px,34vw,390px)}
 .mobile.closed{grid-template-rows:50px minmax(0,1fr) 48px 48px;grid-template-columns:minmax(0,1fr) 0}
 }
 @media(max-width:400px){.mobile button{font-size:13px;padding:0 7px}.head b{font-size:12px;padding:0}.mobile .rail{gap:4px}}
 `)
 let head=el('header',root,'head rail'),stage=el('div',root,'stage')
 stage.append(surface,canvas)
 let readout=el('output',stage),hint=el('aside',stage),drive=el('div',stage,'drive')
 let bar=el('div',root,'bar rail'),tabs=el('nav',root,'tabs rail'),pane=el('div',root,'panel'),box=el('section',pane)
 let state=app.controls(),guide=false,closed=false,oldKey='',rows=[],lastRoll=false
 function action(fn){state.invoke(fn);refresh()}
 function button(parent,text,fn){
  let b=el('button',parent,'',text)
  b.onclick=()=>action(fn)
  return b
 }
 function show(v){
  closed=!v;root.classList.toggle('closed',closed);pane.hidden=closed
 }
 el('b',head,'','FORGE')
 let panel=button(head,'全画面',()=>show(closed))
 button(head,'戻す',()=>state.back())
 button(head,'やり直し',()=>state.forward())
 button(head,'保存',()=>state.save())
 let power=button(head,'通電',()=>state.run())
 let help=button(head,'ガイド',()=>{guide=!guide;show(true);pane.scrollTop=0})
 function chooseTab(i){
  state.select(i);guide=false;show(true);pane.scrollTop=0
 }
 let tabButtons=toolsJP.map((t,i)=>button(tabs,t,()=>chooseTab(i)))
 let rotate=button(bar,'視点',()=>{state.setGrab(false);if(state.ruler)app.press('m',true)})
 let move=button(bar,'移動',()=>state.setGrab(true))
 button(bar,'中央',()=>state.home())
 button(bar,'上面',()=>state.view(0,PI/2-.001))
 let ruler=button(bar,'計測',()=>{state.setGrab(false);app.press('m',true)})
 let walking=button(bar,'歩く',()=>{if(state.walk)state.home();else state.walkOn()})
 let snap=button(bar,'スナップ',()=>state.snapNext())
 let video=button(bar,'映像',()=>app.press('v',true));bar.prepend(video)
 let leave=button(bar,'帰還',()=>state.home());bar.prepend(leave)
 let next=button(bar,'次の操作',()=>chooseTab(state.advice.tab));bar.prepend(next)
 let pressed=new Map()
 for(let [t,k,w] of [['←','left','a'],['→','right','d'],['↓','down','s'],['↑','up','w']]){
  let b=el('button',drive,'',t)
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);let key=state.walk?w:k;pressed.set(e.pointerId,key);app.press(key,true)}
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{
   let key=pressed.get(e.pointerId);if(key)app.press(key,false);pressed.delete(e.pointerId)
  }
 }
 function release(){for(let k of pressed.values())app.press(k,false);pressed.clear()}
 // Hold − or + to keep stepping. One Undo restores the value before the press.
 function longPress(b,fn){
  let timer,ran=false,click=b.onclick
  const stop=()=>{clearTimeout(timer);timer=null}
  const again=()=>{state.repeat(fn,!ran);ran=true;refresh();timer=setTimeout(again,70)}
  b.onpointerdown=()=>{ran=false;stop();timer=setTimeout(again,400)}
  b.onpointerup=b.onpointercancel=b.onpointerleave=stop
  b.onclick=e=>{if(ran){ran=false;return}click(e)}
  b.oncontextmenu=e=>e.preventDefault()
 }
 let scope,partLabel
 function rebuild(){
  box.replaceChildren();rows=[];scope=null
  let line=()=>el('article',box)
  if(guide){
   el('h3',box,'','操作と練習台')
   el('p',box,'','材料の上の丸いつまみを指で動かすと、位置・向き・大きさが変わります。赤い部分が削られ、右下の「実行」で加工します。何もない所を1本指で回転、2本指で拡大・平行移動。「移動」に切り替えると部材をドラッグできます。寸法の札や数値を押すと直接入力できます。')
   if(state.lab)button(line(),'元の作業台へ',()=>{state.leaveLab();guide=false})
   el('p',box,'','練習台を選ぶと自由工作を一時保管します。別の練習に切り替えると、今の練習台はリセットされます。')
   guides.forEach(([name],i)=>button(line(),(i+1)+'  '+name,()=>{state.start(i);guide=false;pane.scrollTop=0}))
   return
  }
  let sel=line()
  button(sel,'‹ 前',()=>state.choose(state.selected-1))
  partLabel=el('span',sel)
  button(sel,'次 ›',()=>state.choose(state.selected+1))
  if(state.advice)button(line(),'次の操作を開く',()=>chooseTab(state.advice.tab))
  if(state.tab===4){scope=el('canvas',box,'scope');scope.width=360;scope.height=96}
  let last=-100,row
  state.items.forEach((o,i)=>{
   if(abs(o.y-last)>4){row=line();last=o.y}
   let b=o.fn?button(row,'',()=>state.items[i].fn()):el('span',row)
   if(o.rep)longPress(b,()=>state.items[i].fn())
   rows.push(b)
  })
 }
 function refresh(){
  state=app.controls()
  if(state.rolling!==lastRoll){lastRoll=state.rolling;show(!lastRoll);release();bar.scrollLeft=0}
  let driving=state.rolling||state.walk
  drive.hidden=!driving;hint.hidden=driving
  for(let b of [rotate,move,ruler,snap,walking])b.hidden=state.rolling
  video.hidden=leave.hidden=!state.rolling
  next.hidden=!state.advice||driving
  panel.textContent=closed?'工具':'全画面'
  video.textContent=state.fpvMode?'追走':'FPV 映像'
  walking.textContent=state.walk?'戻る':'歩く'
  power.textContent=state.playing?'停止':'通電'
  power.classList.toggle('active',state.playing)
  snap.textContent='刻み '+(state.snap?state.snap+' mm':'なし')
  rotate.classList.toggle('active',!state.grab&&!state.ruler)
  move.classList.toggle('active',state.grab)
  ruler.classList.toggle('active',state.ruler)
  help.classList.toggle('active',guide)
  readout.textContent='#'+(state.selected+1)+'  '+state.readout
  hint.textContent=state.advice?.hint||(state.grab?'部材をドラッグ。他の部材の端に吸い付きます':state.ruler?'2点をタップ':state.tab===1?'● をつまんで調整 → 右下で実行':state.tab===3?'相手の部材をタップ → 接合':'1本指で回転 ・ 2本指で拡大と移動')
  hint.classList.toggle('high',state.quick)
  tabButtons.forEach((b,i)=>b.classList.toggle('active',!guide&&i===state.tab))
  let key=[guide,state.lab,state.tab,!!state.advice,...state.items.map(o=>o.y+'-'+o.w)].join('/')
  if(key!==oldKey){oldKey=key;rebuild()}
  if(guide)return
  partLabel.textContent='部材 '+(state.selected+1)+' / '+state.count
  rows.forEach((b,i)=>{
   let o=state.items[i]
   if(b.textContent!==String(o.t))b.textContent=String(o.t)
   if(o.fn)b.classList.toggle('active',o.active)
   else b.style.color=o.color
  })
  if(scope){
   let g=scope.getContext('2d')
   g.clearRect(0,0,360,96);g.strokeStyle='#64dfcb';g.beginPath()
   state.scope.forEach((v,i)=>g.lineTo(2*i,48-8*v));g.stroke()
  }
 }
 let gesturesUI=gestures(app,()=>app.grabbing()?'move':'orbit')
 function point(e){
  let r=canvas.getBoundingClientRect()
  return [e.pointerId,e.clientX-r.left,e.clientY-r.top,1]
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);gesturesUI.start(...point(e))}
 canvas.onpointermove=e=>gesturesUI.move(...point(e))
 canvas.onpointerup=e=>{gesturesUI.end(e.pointerId);if(!document.querySelector('dialog'))refresh()}
 canvas.onpointercancel=canvas.onlostpointercapture=e=>gesturesUI.end(e.pointerId,true)
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onwheel=e=>{e.preventDefault();app.wheel(e.deltaY)}
 window.addEventListener('blur',()=>{gesturesUI.clear();release()})
 new ResizeObserver(()=>{
  let w=stage.clientWidth,h=stage.clientHeight,k=min(devicePixelRatio||1,2)
  if(w&&h){gesturesUI.clear();app.resize(w,h,k)}
 }).observe(stage)
 refresh();setInterval(refresh,125)
}
