function adventure(canvas,host){
 const c=canvas.getContext('2d'),navy='#112433',mint='#79edcd',gold='#ffc56c',paper='#f7fcff',muted='#bdd2dc',red='#ff8069'
 const colors=['#9fe797','#ffd08b','#7eecff']
 let s=wildScene(),page='',keys={},hit=[],touches=new Map(),messages=[],fx=[],time=0,autoSave=0
 let H,W,land,g,img,portrait,tiny,orbit=0,pitch=.225,zoom=1,quiet=0,selected=0,slot=7,hush=false,saveFail=false
 let nearSlot=[7,10,4,6,8,1,13,3,5,9,11,0,2,12,14]
 let storage='windward-v1'
 try{
  let loaded=JSON.parse(host.load(storage)||'null')
  if(loaded?.version===1&&loaded?.slots?.length===15)s=loaded
 }catch{}
 function save(){
  try{host.save(storage,JSON.stringify(s));saveFail=false}catch{saveFail=true}
 }
 function event(msg,type,o){
  if(msg){messages.push({msg,end:time+2.6});if(messages.length>3)messages.shift()}
  if(type&&!hush)host.sound?.(type)
  if(o)for(let i=0;i<11;i++)fx.push({x:o.x,z:o.z,y:groundWild(o.x,o.z)+(type==='kill'?o.y:1),a:i*2.4,v:1+i%4,t:0,col:type==='kill'?gold:colors[o.type]})
  if(type==='win'){page='win';save()}
 }
 function resize(w,h){
  W=w;H=h;tiny=H<490;portrait=W<750&&!tiny||W<480
  let scale=min(1.4,host.dpr||1,1500/W,1400/H)
  canvas.width=round(W*scale);canvas.height=round(H*scale)
  c.setTransform(scale,0,0,scale,0,0)
  let k=min(scale,1040/W,920/H)
  land=host.canvas(round(W*k),round(H*k));let ctx=land.getContext('2d')
  img=ctx.createImageData(land.width,land.height);g=raster(land.width,land.height,new Uint32Array(img.data.buffer))
  reset()
  if(page)renderLand(0)
 }
 function reset(){keys={};touches.clear()}
 function rect(x,y,w,h,col,r=10){
  c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,min(r,w/2,h/2));c.fill()
 }
 function label(t,x,y,size=14,col=paper,align='left',width=W,bold=true){
  c.fillStyle=col;c.font=(bold?'bold ':'')+size+'px "Noto Sans CJK JP",system-ui,sans-serif'
  c.textAlign=align;c.textBaseline='middle';c.fillText(String(t),x,y,max(1,width))
 }
 function dotAt(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill()}
 function btn(t,x,y,w,h,fn,on=false,sz=14){
  rect(x,y,w,h,on?gold:'#142c3dea')
  label(t,x+w/2,y+h/2,sz,on?navy:paper,'center',w-8)
  hit.push({t,x,y,w,h,fn})
 }
 function menu(p){
  page=p;reset();save()
  if(p==='build'){
   slot=nearSlot.find(i=>s.slots[i]<0)??7
   selected=[0,1,2,3,4,6,5,7].find(i=>!s.slots.includes(i))??2
  }
 }
 function craft(k){
  try{
   installWild(s,slot,k)
   event(k<0?'解体して資源を返却':modulesWild[k][0]+'を装着','loot')
   slot=nearSlot.find(i=>s.slots[i]<0)??slot
   selected=[0,1,2,3,4,6,5,7].find(i=>!s.slots.includes(i))??2
   save()
  }catch(e){event(e.message)}
 }
 function inventory(x,y,w){
  rect(x,y,w,36,'#102431eb')
  for(let i=0;i<3;i++){
   let a=x+w*i/3
   dotAt(a+12,y+18,4,colors[i]);label(lootNames[i]+' '+s.bag[i],a+21,y+18,13,colors[i],'left',w/3-24)
  }
 }
 function renderLand(dt){
  let project=landscape(g,s,orbit,pitch,zoom)
  land.getContext('2d').putImageData(img,0,0)
  c.drawImage(land,0,0,W,H)
  const projectAt=(x,y,z)=>{
   let [u,v,t]=project([x,y,z])
   return [u*W/g.W,v*H/g.H,t]
  }
  for(let e of s.enemies){
   let [x,y,t]=projectAt(e.x,groundWild(e.x,e.z)+e.y+(e.boss?2.8:1.58),e.z)
   if(t<=0||wd(e,s)>47)continue
   rect(x-27,y,54,6,navy);rect(x-26,y+1,52*e.hp/e.max,4,red)
   if(e.boss)label('ストームガード',x,y-14,13,navy,'center')
  }
  if(s.travel<17)for(let o of wildPickups(s,11)){
   let [x,y,t]=projectAt(o.x,o.y+(o.type?2.6:4.6),o.z)
   if(t>0&&y>98&&x>28&&x<W-28){
    rect(x-25,y-12,50,24,'#0e2639ce')
    label(lootNames[o.type],x,y,12,colors[o.type],'center')
   }
  }
  for(let f of fx){
   f.t+=dt
   let d=f.v*f.t,[x,y,z]=projectAt(f.x+sin(f.a)*d,f.y+f.t*(4-6*f.t),f.z+cos(f.a)*d)
   if(z>0)dotAt(x,y,4*(1-f.t),f.col)
  }
  fx=fx.filter(f=>f.t<.9)
  if(s.hurt>3.72){c.strokeStyle='#ff5b47aa';c.lineWidth=12;c.strokeRect(0,0,W,H)}
 }
 function radar(){
  let r=tiny?32:portrait?39:65,x=W-r-14,y=r+(portrait?108:64)
  dotAt(x,y,r,'#102535cb');dotAt(x,y,r-3,'#2b5154')
  c.save();c.beginPath();c.arc(x,y,r-4,0,2*PI);c.clip()
  function ping(p,color,size,edge=false){
   let dx=p.x-s.x,dz=p.z-s.z,k=r/(edge?max(50,hypot(dx,dz)*1.14):50)
   dotAt(x+dx*k,y+dz*k,size,color)
  }
  for(let n of wildPickups(s,50))ping(n,colors[n.type],1.9)
  for(let e of s.enemies)ping(e,red,3.6)
  ping(wildTarget(s),gold,5,true);ping({x:0,z:0},paper,3)
  c.translate(x,y);c.rotate(s.a);c.beginPath();c.moveTo(0,-9);c.lineTo(6,6);c.lineTo(0,3);c.lineTo(-6,6);c.fillStyle=paper;c.fill();c.restore()
  hit.push({t:'地図',x:x-r,y:y-r,w:r*2,h:r*2,fn:()=>menu('map')})
 }
 function hud(){
  let m=wildStats(s),ride=m.drive||m.thrust
  let ww=portrait?W-109:min(390,W*.47,W-330)
  rect(10,10,ww,76,'#0b2032eb',13)
  label('風の開拓地',23,29,16,paper)
  label('解放 '+s.flags.length+'/4',ww-3,29,13,mint,'right')
  let msg=!s.race&&s.travel<.2?(host.touch?'左下のスティックで前進。近づくと自動採集':'W で前進 ・ A D で旋回 ・ 近づくと自動採集'):wildGoal(s)
  label(msg,23,52,14,gold,'left',ww-25)
  rect(23,70,ww-26,6,'#40596a')
  if(s.hp>0)rect(23,70,(ww-26)*s.hp/m.maxHP,6,s.hp<30?red:mint)
  btn('メニュー',W-94,10,84,42,()=>menu('pause'))
  if(!portrait)inventory(ww+18,10,min(280,W-120-ww))
  else inventory(10,91,min(W-110,288))
  radar()
  let q=wildTarget(s),bearing=Math.atan2(q.x-s.x,s.z-q.z)-s.a
  let delta=Math.atan2(sin(bearing),cos(bearing))
  let tx=12,ty=portrait?133:92
  if(!tiny||!portrait||W>490){
   if(tiny&&!portrait){tx=ww+18;ty=51}
   if(s.race){rect(tx,ty,178,34,navy);label((delta>.1?'右 › ':delta<-.1?'‹ 左 ':'↑ ')+q.name+'  '+round(wd(s,q))+' m',tx+9,ty+17,14,gold)}
   else btn((abs(delta)<.12?'↑':delta>0?'右 ›':'‹ 左')+'   '+q.name+'  '+round(wd(s,q))+' m   '+(s.cruise?'■ 停止':'▶ 案内走行'),tx,ty,min(235,W-112-tx),42,()=>s.cruise=!s.cruise,s.cruise,13)
  }
  let x=W-110,y=H-67
  btn('組立  '+(host.touch?'＋':'B'),x,y,100,54,()=>menu('build'),true,16)
  btn(s.auto?'自動射撃 ON':'自動射撃 OFF',x,y-48,100,42,()=>{s.auto=!s.auto},s.auto,12)
  btn('攻撃',x-77,y-10,70,64,'fire',!!keys.fire,17)
  if(m.area)btn(s.flight?'着陸':'離陸',x,y-96,100,42,()=>{s.flight=!s.flight},s.flight)
  if(host.touch){
   if(abs(orbit)>.12||abs(pitch-.225)>.04||abs(zoom-1)>.1)btn('視点リセット',W-110,H-211,100,42,()=>{pitch=.225;zoom=1;orbit=0},false,12)
   let j=[...touches.values()].find(v=>v.type==='joy')
   dotAt(78,H-81,60,'#0b263991')
   dotAt(78+(j?.dx||0)*37,H-81+(j?.dy||0)*37,25,'#ffffffbb')
   hit.push({t:'操縦',x:0,y:H-160,w:155,h:160,fn:'joy'})
  }else if(!tiny){
   rect(10,H-55,min(W-210,418),44,'#102433cf')
   label('WASD 移動   /   Space 攻撃   /   M 地図   /   F 飛行',22,H-33,13,paper,'left',min(W-236,390))
  }
  if(ride){
   let y=H-(host.touch?180:88)
   rect(12,y-12,166,27,'#142a3ccc')
   label(round(abs(s.v)*3.6)+' km/h   高度 '+round(s.y)+' m',22,y,13,paper)
  }
  if(s.dead)label('工房へ帰還中',W/2,H*.42,26,paper,'center')
 }
 function build(){
  let m=wildStats(s),narrow=W<650,w=min(W-12,760),h=min(H-12,580)
  let x=(W-w)/2,y=(H-h)/2
  rect(x,y,w,h,'#0c1f30fa',18)
  let pad=12,inner=w-24,X=x+pad,Y=y+pad
  label('機体を組み立てる',X,Y+19,18,mint,'left',tiny?inner*.33:inner-100)
  btn('戻る',x+w-87,Y,75,39,()=>menu(''))
  if(tiny)inventory(X+inner*.34,Y,inner*.66-82)
  else inventory(X,Y+45,inner)
  let data=modulesWild[selected],old=s.slots[slot],cost=data[1],back=modulesWild[old]?.[1]||O
  let available=cost.every((v,i)=>v<=s.bag[i]+back[i])
  let full=narrow?inner*.38:inner*.39,space=inner-full-10,row=(h-(tiny?177:222))/5
  let gy=Y+(tiny?47:92)
  for(let i=0;i<15;i++){
   let k=s.slots[i],cx=X+i%3*full/3,cy=gy+Math.floor(i/3)*row
   let t=k>=0?['車輪','駆動','砲','翼','推進','装甲','磁石','修理'][k]:'＋'
   btn(t,cx,cy,full/3-3,row-3,()=>slot=i,i===slot,13)
   if(k>=0&&i!==slot)rect(cx+4,cy+3,full/3-11,3,mint)
  }
  let rx=X+full+10
  for(let i=0;i<8;i++){
   let cy=gy+Math.floor(i/2)*row
   btn(modulesWild[i][0],rx+i%2*space/2,cy,space/2-4,row-4,()=>selected=i,selected===i,narrow?13:16)
  }
  label('木 '+cost[0]+'   鉄 '+cost[1]+'   晶 '+cost[2],rx,gy+row*4.5,14,available?mint:red,'left',space)
  let summary=gy+row*5
  label(data[0]+'   '+data[3],X,summary+13,14,paper,'left',inner)
  m=wildStats({...s,slots:s.slots.map((v,i)=>i===slot?selected:v)})
  let flight=m.area?'   離陸 '+round(m.takeoff*3.6)+' km/h':''
  label('取付後  '+round(m.mass)+' kg   耐久 '+m.maxHP+'   推力 '+round(m.thrust+m.drive)+' N'+flight,X,summary+38,13,muted,'left',inner)
  btn('外す',X,y+h-59,74,46,()=>{if(s.slots[slot]>=0)craft(-1)})
  btn(available?(old>=0?'交換':'取付')+'  '+data[0]:'不足分を確認',X+80,y+h-59,inner-80,46,()=>craft(selected),available,16)
 }
 function overlay(){
  c.fillStyle='#0616247a';c.fillRect(0,0,W,H)
  if(page==='build'){build();return}
  let w=min(W-24,430),h=min(H-16,486),x=(W-w)/2,y=(H-h)/2
  rect(x,y,w,h,'#102535f9',16)
  let X=x+16,b=w-32
  if(page==='map'){
   label('広域地図   /   塔を選ぶと道案内',X,y+26,16,mint,'left',b)
   let size=min(h-114,b),cx=W/2,cy=y+44+size/2,k=size/(2*max(275,abs(s.x)+40,abs(s.z)+40))
   rect(cx-size/2,cy-size/2,size,size,'#2d5352')
   for(let i=-4;i<=4;i++){
    rect(cx+i*size/10,cy-size/2,1,size,'#436769',0);rect(cx-size/2,cy+i*size/10,size,1,'#436769',0)
   }
   for(let [i,[a,z,n]] of [...towersWild,[0,0,'工房']].entries()){
    let u=cx+a*k,v=cy+z*k
    dotAt(u,v,7,i===4?paper:s.flags.includes(i)?mint:i===s.flags.length?gold:muted)
    label(n,u,v+17,12,paper,'center')
    hit.push({x:u-34,y:v-15,w:68,h:40,t:n,fn:()=>{s.cruise=false;s.mark={x:a,z,name:n};menu('')}})
   }
   dotAt(cx+s.x*k,cy+s.z*k,4,'#fc7756')
   btn('目標に戻す',X,y+h-57,b*.56,44,()=>{s.cruise=false;s.mark=null;menu('')})
   btn('閉じる',X+b*.59,y+h-57,b*.41,44,()=>menu(''),true)
  }else if(page==='win'){
   label(s.flags.length===4?'全域解放！':'塔を解放！',W/2,y+h*.25,30,gold,'center')
   label('撃破 '+s.kills+'   走行 '+round(s.travel)+' m   飛行 '+round(s.air)+' 秒',W/2,y+h*.44,15,paper,'center',b)
   label('全資源 +5   耐久を全回復',W/2,y+h*.56,16,mint,'center')
   btn(s.flags.length===4?'自由探索を続ける':'次の塔へ',X,y+h*.72,b,52,()=>menu(''),true)
  }else{
   let r=(h-103)/8
   label('FORGE    /    風の開拓地',X,y+25,20,mint,'left',b)
   label('撃破 '+s.kills+'   採集 '+s.found+'   解放 '+s.flags.length+'/4',X,y+55,14,paper)
   label(saveFail?'端末保存不可':'自動保存  /  この端末',X,y+78,12,saveFail?red:muted)
   let list=[['冒険に戻る',()=>menu('')],['地図と目的地',()=>menu('map')],['操作と作り方',()=>menu('help')],[s.race?'空の輪をやめる':'空の輪レース'+(s.record?'   '+s.record.toFixed(1)+' 秒':''),()=>{
    if(s.race){s.race=null;menu('');return}
    let m=wildStats(s)
    menu('')
    if(!m.area||!m.thrust){event('主翼対と推進器を取り付けよう');return}
    Object.assign(s,{x:0,z:3,a:0,y:0,v:0,vy:0,cruise:false,flight:true,mark:null,shots:[],race:{index:0,start:s.t}})
    orbit=0;pitch=.225;zoom=1;save();event('前進し続けて離陸。金の輪を順に通過！')
   }],['工房へ帰還',()=>{s.race=null;s.x=0;s.z=3;s.v=s.y=s.a=s.vy=0;s.cruise=false;s.flight=false;s.mark=null;s.shots=[];menu('')}],['精密工作モード ↗',()=>{save();host.bench()}],[hush?'効果音をオン':'効果音をオフ',()=>hush=!hush],['冒険を最初から',()=>menu('confirm')]]
   if(page==='help'){
    let lines=['前進して木・岩・青い結晶の近くで自動採集。','組立で左の枠と右の部品を選び、取付を押す。','車輪＋モーターで発進。外すと材料は全て戻る。','自動射撃と案内走行で塔へ。手動操作で解除。','翼＋推進器で加速し、離陸。着陸で降下。','地図の金色へ。警備機を倒し塔の足元へ進む。']
    lines.forEach((t,i)=>label(t,X,y+94+r*(i+.5),14,paper,'left',b))
    list=[['閉じる',()=>menu('')]]
   }
   if(page==='confirm')list=[['キャンセル',()=>menu('pause')],['進行を消して開始',()=>{s=wildScene();menu('')}]]
   list.forEach(([t,fn],i)=>btn(t,X,y+94+(8-list.length+i)*r,b,r-4,fn,!i))
  }
 }
 function frame(dt){
  time+=dt;hit=[]
  if(!page){
   if(time>quiet&&!touches.size)orbit*=exp(-dt*4)
   if(keys.w||keys.up||keys.s||keys.down)orbit*=exp(-dt*6)
   let n=max(1,Math.ceil(dt*60))
   for(let i=0;i<n&&!page;i++)wildStep(s,{...keys,up:keys.w||keys.up,down:keys.s||keys.down,left:keys.a||keys.left,right:keys.d||keys.right},dt/n,event)
   if(time-autoSave>4){save();autoSave=time}
  }
  if(!page)renderLand(dt)
  else c.drawImage(land,0,0,W,H)
  if(!page)hud();else overlay()
  messages=messages.filter(e=>time<e.end)
  if(messages.length&&(!page||page==='build')){
   let msg=page?messages[messages.length-1].msg:messages.map(x=>x.msg).join('   '),w=min(W-20,420),y=page?(H-min(H-12,580))/2+31:tiny?H-28:H*.72
   if(page){w=min(W-124,420)}else if(tiny){w=W-348;if(w<120)return}
   let center=page?W/2-44:tiny?W/2-14:W/2
   rect(center-w/2,y-18,w,36,'#0b2034e8')
   label(msg,center,y,14,mint,'center',w-20)
  }
 }
 function down(id,x,y){
  let b=hit.slice().reverse().find(q=>x>=q.x&&x<q.x+q.w&&y>=q.y&&y<q.y+q.h)
  if(s.dead&&!page)return
  if(b&&typeof b.fn==='function'){messages=[];b.fn();return}
  if(page)return
  let type=b?.fn||'look'
  touches.set(id,{type,x,y})
  if(type==='fire')keys.fire=1
  if(type==='joy')move(id,x,y)
 }
 function move(id,x,y){
  let p=touches.get(id);if(!p)return
  if(p.type==='joy'){
   let dx=clip((x-78)/42,-1,1),dy=clip((y-H+81)/42,-1,1)
   p.dx=dx;p.dy=dy;keys.left=max(0,-dx-.08)*1.09;keys.right=max(0,dx-.08)*1.09
   keys.up=max(0,-dy);keys.down=max(0,dy)
  }else if(p.type==='look'){
   let q=[...touches.values()].find(v=>v!==p&&v.type==='look')
   if(q)zoom=clip(zoom*hypot(p.x-q.x,p.y-q.y)/max(1,hypot(x-q.x,y-q.y)),.6,2.1)
   else{orbit-=(x-p.x)*.008;pitch=clip(pitch+(y-p.y)*.005,.06,1.16)}
   quiet=time+2
  }
  p.x=x;p.y=y
 }
 function up(id){
  let p=touches.get(id)
  if(p?.type==='joy')keys.left=keys.right=keys.up=keys.down=0
  if(p?.type==='fire')keys.fire=0
  touches.delete(id)
 }
 function press(k,on){
  k=k.toLowerCase().replace('arrow','')
  if(k===' ')k='fire'
  keys[k]=on?1:0
  if(!on)return
  if(k==='escape')menu(page?'':'pause')
  if(k==='b')menu(page==='build'?'':'build')
  if(k==='m')menu(page==='map'?'':'map')
  if(!page&&k==='r'){pitch=.225;zoom=1;orbit=0}
  if(!page&&k==='f'&&wildStats(s).area)s.flight=!s.flight
 }
 resize(canvas.width,canvas.height)
 return {resize,frame,down,move,up,press,save,reset,world:()=>s,buttons:()=>hit,wheel:d=>zoom=clip(zoom*exp(d*.001),.6,2.1)}
}
function launchAdventure(canvas){
 let audio
 const unlock=()=>{
  try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume()}catch{}
 }
 function sound(kind){
  if(!audio||audio.state!=='running')return
  let t=audio.currentTime,node=audio.createOscillator(),gain=audio.createGain()
  let [a,b,d]=({loot:[540,970,.12],hit:[146,42,.22],kill:[210,35,.32],win:[350,1260,.56],fire:[420,74,.11]})[kind]
  node.type=kind==='hit'||kind==='kill'?'triangle':'sine'
  node.frequency.setValueAtTime(a,t);node.frequency.exponentialRampToValueAtTime(b,t+d)
  gain.gain.setValueAtTime(.055,t);gain.gain.exponentialRampToValueAtTime(.0001,t+d)
  node.connect(gain);gain.connect(audio.destination);node.start(t);node.stop(t+d)
 }
 const host={touch:navigator.maxTouchPoints>0||innerWidth<850||location.search.includes('touch=1'),sound,dpr:devicePixelRatio,
  canvas(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c},
  load:k=>localStorage.getItem(k),save:(k,v)=>localStorage.setItem(k,v),bench:()=>location.search='bench=1'}
 let app=adventure(canvas,host),last=performance.now()
 canvas.style.touchAction='none'
 let fit=()=>app.resize(innerWidth,innerHeight)
 fit();window.onresize=fit
 canvas.onpointerdown=e=>{unlock();canvas.setPointerCapture(e.pointerId);app.down(e.pointerId,e.clientX,e.clientY)}
 canvas.onpointermove=e=>app.move(e.pointerId,e.clientX,e.clientY)
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>app.up(e.pointerId)
 canvas.onwheel=e=>app.wheel(e.deltaY);canvas.oncontextmenu=e=>e.preventDefault()
 window.onkeydown=e=>{if(!e.repeat){unlock();app.press(e.key,true)}}
 window.onkeyup=e=>app.press(e.key,false)
 window.onblur=()=>{app.reset();app.save()}
 window.onpagehide=app.save
 function update(t){app.frame(min(.1,max(0,(t-last)/1000)));last=t;requestAnimationFrame(update)}
 requestAnimationFrame(update)
}
