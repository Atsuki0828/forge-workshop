// Sandbox controls and screens: a transparent 2D layer over the picture from scene.js.
// host: {view,audio,touch,dpr,load():saved,save(pack),canvas,picture(name),bench(),old(),wipe()}
const playDefault={quality:'auto',shadow:1,grass:1,dust:1,muzzle:1,explosion:1,shake:1,bgm:1,sfx:1,hint:1,flipX:0,flipY:0,speed:1}
const playLight={quality:'low',shadow:0,grass:0,dust:0,muzzle:0,explosion:0,shake:0}
function play(canvas,host,R){
 const c=canvas.getContext('2d'),view=host.view||{draw(){return 0},resize(){},settings(){},event(){},attach(){}},audio=host.audio
 const gold='#ffc56c',navy='#0d2436',paper='#f6f3e6',mint='#7be6d3',muted='#a9bccb',red='#ff7a66',{floor}=Math
 let W=800,H=600,fitK=1,inT=0,inR=0,inB=0,inL=0,page=host.title?'title':'',back='',hit=[],touches=new Map(),keys={},messages=[],time=0,saveAt=4,saveFail=false,leaf=0,shake=0,bob=0,stepAt=0,wait=1
 let set={...playDefault,...(host.settings||{})},sim,resumed=!!host.saved?.meta
 let pending=new Map(),generation=0,needsScene=true
 function begin(saved){
  let prev=sim
  sim=sandbox(R,{seed:host.seed||1,saved,event})
  generation++;pending.clear();view.attach(sim);prev?.physics.free()
  return sim
 }
 begin(host.saved)
 function applySettings(change){needsScene=true;Object.assign(set,change);host.keep?.(set);view.settings(set);audio?.settings(set);if(!set.shake)shake=0}
 applySettings({})
 // A chunk stays in the next write until IndexedDB commits its revision.
 // An old transaction must not clear a newer edit or a new world.
 function save(){
  if(!host.save)return
  let id=++generation
  try{
   let packet=sim.pack()
   for(let [k,v] of Object.entries(packet.chunks))pending.set(k,v)
   packet.chunks=Object.fromEntries(pending)
   let success=()=>{
    if(id!==generation)return
    pending.clear();saveFail=false
   }
   let result=host.save(packet)
   if(result?.then)result.then(success,()=>{if(id===generation)saveFail=true})
   else success()
  }catch{saveFail=true}
 }
 const say=msg=>{messages=[{msg,end:time+2.8}]}

 // ---- hints: a suggested order, never a requirement
 const hints=[
  ['stone',host.touch?'石に照準を合わせて「持つ」。石を直接タップしても拾えます':'Lで石を見て、Eで拾う','まず、石を拾ってみよう'],
  ['chip','石を持ったまま、別の小石を「振る」で叩く','石を割ると、刃になる薄い破片ができる'],
  ['axe','枝の先に照準を合わせ「くっつける」→位置を見て決定','枝の先に石を付けると石斧になる'],
  ['grip','石斧を「持つ」と、自動で柄の端を握る。「持ち替え」で変えられる','できた石斧を持ってみよう'],
  ['tree','木の幹を石斧で叩く。黄色い輪が切れる場所','木を切り倒そう'],
  ['plank','倒した木で「切る向き」を縦にして叩く','丸太を縦に割ると、板になる'],
  ['fix','板を持って「くっつける」→ 地面に照準で固定','地面に固定して、壁や柱を立てよう'],
  ['book','手に持つか、作った物に照準を合わせて「設計図」から登録','気に入った物は設計図に残せる'],
  ['fire','黄鉄鉱を石に打ちつけ、火花を枯れ草に飛ばす','火を起こそう'],
  ['iron','たき火を石で囲うと熱くなる。赤鉄鉱をそばに置く','600℃以上で、赤鉄鉱が鉄になる'],
  ['forge','赤く焼けた鉄を、道具で「振る」','熱い鉄は叩くと薄く伸びる'],
  ['eat','木の実や小さく切った青スライムを持って「食べる」','焼くと、体力がもっと回復する'],
  ['part','黄色い矢印の先にある「廃材置き場」で部品を拾う','機械の部品を集めよう'],
  ['hinge','ベアリングを車体に付け、オレンジの面に車輪を付ける','オレンジの面に付けた物は回る'],
  ['ride','操縦席を車体に付けて「乗る」','熱エンジンやモーターで走る車を作ろう'],
  ['power','太陽電池・バッテリー・モーターを鉄でつなぐ','電気は、鉄と機械の部品だけを伝わる'],
  ['fly','翼は少し上向きに、プロペラは少しねじって付ける','空を飛ぼう。「上昇」で機首が上がる'],
  ['space','空中遺跡のロケットエンジンを上向きに付ける','宇宙を目指そう']
 ]
 const doneStep=k=>{if(!sim.done[k]){sim.done[k]=1;goalAt=0;goal=null;if(set.hint&&!page)audio?.play('loot')}}
 const goalName={stone:'石を拾う',chip:'石を割る',axe:'石斧を作る',grip:'石斧を持つ',tree:'木を切る',plank:'板を作る',fix:'地面に固定',book:'設計図に登録',fire:'火を起こす',iron:'鉄を作る',forge:'鉄を鍛える',eat:'食べる',part:'部品を集める',hinge:'車輪を付ける',ride:'車に乗る',power:'電気を使う',fly:'空を飛ぶ',space:'宇宙へ行く'}
 let chosen=''
 const hint=()=>hints.find(h=>h[0]===chosen&&!sim.done[chosen])||hints.find(h=>!sim.done[h[0]])
 function event(kind,o){
  view.event(kind,o)
  const s={hit:o?.m===0?'chop':'clink',thud:'thump',split:'crack',leaf:'rustle',shed:'rustle',creak:'creak',swing:'swing',join:'pop',detach:'pop',grab:'pop',put:'thump',throw:'swing',undo:'click',land:'thump',snap:'crack',worn:'crack',built:'pop',book:'loot',ignite:'ignite',explode:'blast',steam:o&&Math.random()<.2?'fizz':'',spark:'spark',forge:'forge',beam:'beam',hop:'hop',fuse:'fuse',eat:'eat',hurt:'hurt',switch:'switch',smelt:'loot',coat:'pop',grow:'loot',sit:'pop',pocket:'pop',home:'loot',kill:'loot',respawn:'win'}[kind]
  let away=o?.p&&sim?norm(sub(o.p,sim.me.p)):0
  if(away>40&&kind!=='explode')return
  if(s)audio?.play(s)
  if(kind==='say')say(o)
  if((kind==='hit'||kind==='split'||kind==='land')&&set.shake)shake=min(1,shake+(kind==='hit'?.3:.45))
  if(!sim)return
  if(kind==='grab'){if(o.b.pieces.some(q=>q.m===1))doneStep('stone');if(o.axe)doneStep('grip')}
  if(kind==='split'){if(o.m===1||o.m===2||o.m===3)doneStep('chip');if(o.tree)doneStep('tree');if(o.m===0&&!o.tree&&sim.mode.cut)doneStep('plank')}
  if(kind==='join'){if(o.ground)doneStep('fix');else if(!o.b.fixed&&o.b.pieces.some(q=>q.m===0)&&o.b.pieces.some(q=>q.m===1))doneStep('axe')}
  if(kind==='hurt'){
   sim.me.hitFrom=o.from?.slice()
   if(set.shake)shake=min(1,shake+.5)
  }
  if(kind==='explode'&&set.shake)shake=min(1.6,shake+1.4*clip(1-away/40,0,1))
  if(kind==='ignite')doneStep('fire')
  if(kind==='smelt'&&o.m===4)doneStep('iron')
  if(kind==='forge')doneStep('forge')
  if(kind==='kill'&&o.mob!=='slime'){
   if(o.left===0)say(o.site.name+'を解放！ 部品を回収しよう')
   else say((o.mob==='drone'?'ドローン':'ロボット')+'を撃破！ '+(o.left?'警備はあと'+o.left+'機':'部品を拾おう'))
  }
  if(kind==='eat')doneStep('eat')
  if(kind==='grab'&&o.b.pieces.some(q=>isDev(q.m)))doneStep('part')
  if(kind==='join'&&o.b.joints?.length)doneStep('hinge')
  if(kind==='sit'&&sim.me.ride)doneStep('ride')
  if(kind==='book')doneStep('book')
  if(kind==='worn')say(matterList[o.m].name+'の刃が傷んで砕けました')
  if(kind==='snap')say('強い衝撃で、つなぎ目が外れました')
 }

 // ---- screen
 function resize(w,h,inset=[0,0,0,0]){
  let turned=(w<h)!==(W<H)||abs(w-W*fitK)>1,[t,r,b,l]=inset,high=h-t-b,wide=w-l-r
  fitK=max(.45,w<h?min(1,high/530,wide/350):min(1,high/330,wide/600))
  W=w/fitK;H=h/fitK;inT=t/fitK;inR=r/fitK;inB=b/fitK;inL=l/fitK
  let scale=min(2,host.dpr||1,2200/max(w,h))
  canvas.width=round(w*scale);canvas.height=round(h*scale);c.setTransform(scale*fitK,0,0,scale*fitK,0,0)
  needsScene=true;view.resize(w,h,host.dpr||1)
  if(turned)reset()
 }
 function reset(){focus=null;hit=[];keys={};touches.clear();pinch=null;jumpBuffer=0;looking=false}
 const right=()=>W-inR,base=()=>H-inB,tall=()=>W<H,compact=()=>H<500
 let magnification=1,pinch=null,jumpBuffer=0
 const zoom=factor=>{if(!page)magnification=clip(magnification*factor,1,3)}
 const fov=()=>2*Math.atan(Math.tan((tall()?72:62)*rad/2)/magnification)/rad
 function ray(x,y){
  let f=sim.forward(),r=[cos(sim.me.yaw),0,sin(sim.me.yaw)],u=cross(r,f),lens=H/2/Math.tan(fov()*rad/2)
  return unit(add(f,add(mul(r,(x-W/2)/lens),mul(u,(H/2-y)/lens))))
 }
 function project(p){
  let f=sim.forward(),r=[cos(sim.me.yaw),0,sin(sim.me.yaw)],u=cross(r,f),d=sub(p,sim.eye()),z=dot(d,f),lens=H/2/Math.tan(fov()*rad/2)
  return [W/2+dot(d,r)*lens/z,H/2-dot(d,u)*lens/z,z]
 }

 // ---- drawing helpers
 function rect(x,y,w,h,col,r=10,edge){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,min(r,w/2,h/2));c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=1.5;c.stroke()}}
 const font=(size,bold=true)=>(bold?'bold ':'')+size+'px "Noto Sans CJK JP","Hiragino Sans",system-ui,sans-serif'
 function label(t,x,y,size=14,col=paper,align='left',width=W,bold=true){c.fillStyle=col;c.font=font(size,bold);c.textAlign=align;c.textBaseline='middle';c.fillText(String(t),x,y,max(1,width))}
 const measureText=(t,size)=>{c.font=font(size);return c.measureText(t).width}
 function wrap(text,width,size){
  c.font=font(size);let lines=['']
  for(let p of String(text).split(/(?<=[。、 　→])/)){if(c.measureText(lines.at(-1)+p).width<=width||!lines.at(-1))lines[lines.length-1]+=p;else lines.push(p)}
  return lines.flatMap(l=>{
   let n=Math.ceil(c.measureText(l).width/width),each=Math.ceil(l.length/max(1,n)),out=[]
   for(let ch of l){if(!out.length||out.at(-1).length>=each)out.push(ch);else out[out.length-1]+=ch}
   return out
  })
 }
 const disc=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()},ringAt=(x,y,r,col,w=2)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(x,y,r,0,7);c.stroke()}
 const H_=PI/2
 function icon(name,x,y,size,col){
  c.save();c.translate(x,y);c.scale(size/24,size/24);c.strokeStyle=c.fillStyle=col;c.lineWidth=2.4;c.lineCap=c.lineJoin='round'
  const path=(p,close,fill)=>{c.beginPath();p.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));if(close)c.closePath();fill?c.fill():c.stroke()},arc=(x,y,r,a,b)=>{c.beginPath();c.arc(x,y,r,a,b);c.stroke()},head=(x,y,a)=>{c.save();c.translate(x,y);c.rotate(a);path([[-4,-4],[3,0],[-4,4]],1,1);c.restore()}
  const d={
   grab:()=>{for(let [x,t] of [[-6,-6],[-2,-9],[2,-9],[6,-6]])path([[x,t],[x,1]]);c.beginPath();c.moveTo(-6,0);c.lineTo(-6,5);c.quadraticCurveTo(0,13,6,5);c.lineTo(6,0);c.fill();path([[-10,0],[-6,5]])},
   swing:()=>{path([[-8,9],[3,-3]]);path([[-1,-7],[4,-10],[9,-5],[7,0]],1,1)},
   put:()=>{path([[0,-10],[0,2]]);path([[-5,-3],[0,3],[5,-3]]);path([[-9,9],[9,9]])},
   join:()=>{c.strokeRect(-9,-1,9,9);path([[2,-9],[9,-9],[9,-2],[2,-2]],1,1)},
   apart:()=>{c.strokeRect(-10,-3,8,8);c.strokeRect(3,-3,8,8);path([[.5,-10],[.5,10]])},
   jump:()=>{path([[-7,1],[0,-7],[7,1]]);path([[0,-6],[0,9]])},
   throw:()=>{arc(-5,5,4,0,7);path([[0,0],[8,-8]]);path([[2,-9],[9,-9],[9,-2]])},
   cut:()=>{path([[0,-10],[0,-5]]);path([[0,-2],[0,3]]);path([[0,6],[0,10]]);c.strokeRect(-9,-5,18,10)},
   rip:()=>{path([[-11,0],[-6,0]]);path([[-3,0],[3,0]]);path([[6,0],[11,0]]);c.strokeRect(-9,-5,18,10)},
   spinY:()=>{c.beginPath();c.ellipse(0,1,10,4.5,0,.5,5.6);c.stroke();head(8,-2,-.9)},
   spinX:()=>{c.beginPath();c.ellipse(0,0,4.5,10,0,-1,4.1);c.stroke();head(3,-9,.4)},
   spinZ:()=>{arc(0,0,8,-.6,4.4);head(6,-5,-1.1)},
   magnet:()=>{c.lineWidth=5;c.beginPath();c.moveTo(-6,-8);c.lineTo(-6,1);c.arc(0,1,6,PI,0,true);c.lineTo(6,-8);c.stroke()},
   close:()=>{path([[-7,-7],[7,7]]);path([[7,-7],[-7,7]])},check:()=>{c.lineWidth=3.4;path([[-8,0],[-2,7],[9,-7]])},
   menu:()=>{for(let b of [-6,0,6])path([[-8,b],[8,b]])},undo:()=>{arc(1,2,7,-2.4,2);path([[-9,-3],[-3,-9],[-2,-1]],1,1)},
   use:()=>{arc(0,0,4,0,7);for(let i=0;i<6;i++){let a=i*PI/3;path([[cos(a)*6.5,sin(a)*6.5],[cos(a)*10,sin(a)*10]])}},
   seat:()=>{path([[-6,-9],[-6,3],[6,3],[6,9]]);path([[-6,3],[-6,9]])},
   eat:()=>{arc(0,2,7,0,7);path([[0,-5],[3,-10]])},
   flip:()=>{arc(0,3,8,PI,0);head(9,3,H_);path([[-9,9],[9,9]])},
   map:()=>{path([[-9,-7],[-3,-9],[3,-6],[9,-8],[9,7],[3,9],[-3,6],[-9,8]],1);path([[-3,-9],[-3,6]]);path([[3,-6],[3,9]])},
   book:()=>{path([[-9,-8],[9,-8],[9,8],[-9,8]],1);path([[-5,-3],[2,-3],[2,3],[-5,3]],1);path([[5,-3],[5,3]])}
  }
  d[name]?.();c.restore()
 }
 function btn(t,x,y,w,h,fn,on=false,size=14,off=false){rect(x,y,w,h,on?gold:'#16334aee',12,on?'#fff3':'#ffffff22');if(size>1)label(t,x+w/2,y+h/2,size,off?'#7890a2':on?navy:paper,'center',w-10);hit.push({t,x,y,w,h,fn})}
 function knob(t,name,x,y,r,fn,on=false,pulse=false){
  disc(x,y+2,r,'#0004');disc(x,y,r,on?'#ffc56cf2':'#10293ce0');ringAt(x,y,r-1,on?'#fff8':'#ffffff38')
  if(pulse)ringAt(x,y,r+3+sin(time*5)*2,gold,3)
  icon(name,x,y-5,r*.82,on?navy:paper);label(t,x,y+r*.55,max(9.5,r*.3),on?navy:paper,'center',r*1.75)
  hit.push({t,x:x-r,y:y-r,w:r*2,h:r*2,fn})
 }

 // ---- playing
 // Arrow to the nearest place worth visiting.
 function guardText(m){
  if(!m.guard||sim.rules.peace)return ''
  let n=sim.life.remaining(m)
  return n?'　警備 '+n:'　解放済'
 }
 function way(Rt,T){
  let me=sim.me,m=null,far=9e9,close=null
  for(let p of sim.land.landmarks(me.p[0],me.p[2])){let d=hypot(p.x-me.p[0],p.z-me.p[2]);if(p.guard&&!sim.rules.peace&&d<=28&&abs(p.h-me.p[1])<16)close=p;if(d>18&&d<far&&(p.kind!=='space'||me.p[1]>300)&&!(sim.done.seen||[]).includes(p.cx+','+p.cz)){far=d;m=p}else if(d<=18&&abs(p.h-me.p[1])<12&&!(sim.done.seen||(sim.done.seen=[])).includes(p.cx+','+p.cz))sim.done.seen.push(p.cx+','+p.cz)}
  if(close){m=close;far=hypot(m.x-me.p[0],m.z-me.p[2])}
  if(sim.done.pin){
   m=sim.done.pin;far=hypot(m.x-me.p[0],m.z-me.p[2])
  }
  if(!m)return 0
  let t=m.name+' '+(far<1000?round(far)+'m':(far/1000).toFixed(1)+'km')+(m.h-me.p[1]>25?' 上空':'')+guardText(m),w=min(Rt-inL-80,measureText(t,11.5)+38),a=Math.atan2(m.x-me.p[0],-(m.z-me.p[2]))-me.yaw,x=inL+10,y=T+62
  rect(x,y,w,24,'#0d2436b8',12);c.save();c.translate(x+15,y+12);c.rotate(a);c.fillStyle=sim.done.pin?gold:'#8fd8ff';c.beginPath();c.moveTo(0,-7);c.lineTo(5,5);c.lineTo(0,2.5);c.lineTo(-5,5);c.fill();c.restore();label(t,x+27,y+12,11.5,guardText(m)?(sim.life.remaining(m)?'#ffac91':mint):'#cfeaff','left',w-31);return 30
 }
 // A small flat-shaded picture of a thing, for the pouch and the blueprints.
 const thumbs=new WeakMap(),devTint={18:0x8b9ab3,19:0xe0553f,20:0x4a90d0,21:0x3fa86c,22:0x2f58b8,23:0xeee6d2,24:0x7a66c8,25:0xffd978,26:0xf5923b,27:0xe8dcc4,28:0xb83450,29:0x4a5868,30:0x97a4b0}
 function thumb(s,x,y,w){
  if(!host.canvas)return
  let cv=thumbs.get(s)
  if(!cv){
   cv=host.canvas(96,96);thumbs.set(s,cv);let g=cv.getContext('2d'),b=unpackBody(structuredClone(s)),view_=qMul(qAxis(X,.45),qAxis(Y,.7)),polys=[],lo=[1e9,1e9],hi=[-1e9,-1e9]
   let ax=longAxis(b.pieces.reduce((a,q)=>longAxis(q.f).size>longAxis(a.f).size?q:a,b.pieces[0]).f),tilt=ax.long?(()=>{let d=unit([.62,.78,0]),c=cross(ax.axis,d),k=norm(c),a=Math.atan2(k,dot(ax.axis,d));return k>1e-4?qAxis(mul(c,1/k),a):qId})():view_
   if(ax.long)tilt=qMul(qAxis(unit([.62,.78,0]),.6),tilt)
   for(let q of b.pieces)for(let {p,k} of q.f){let n=qRot(tilt,faceOut(p));if(n[2]<=0)continue;let v=p.map(a=>qRot(tilt,a));v.forEach(a=>{for(let i of [0,1]){lo[i]=min(lo[i],a[i]);hi[i]=max(hi[i],a[i])}});polys.push([mean(v)[2],v,n,isDev(q.m)?devTint[q.m]:(k?matterList[q.m].core:matterList[q.m].skin)[1],q.m])}
   polys.sort((a,b)=>a[0]-b[0]);let size=max(hi[0]-lo[0],hi[1]-lo[1],.01),k=84/size,base={0:[.72,.52,.4],1:[.75,.78,.82]}
   for(let [,v,n,hex,m] of polys){
    let l=.55+.5*max(0,n[0]*-.35+n[1]*.7+n[2]*.55),t=base[m]||[1,1,1],c3=[hex>>16&255,hex>>8&255,hex&255].map((u,i)=>round(min(255,u*l*t[i])))
    g.fillStyle=g.strokeStyle='rgb('+c3+')';g.lineWidth=.8;g.beginPath();v.forEach((a,i)=>{let X_=48+(a[0]-(lo[0]+hi[0])/2)*k,Y_=48-(a[1]-(lo[1]+hi[1])/2)*k;i?g.lineTo(X_,Y_):g.moveTo(X_,Y_)});g.closePath();g.fill();g.stroke()
   }
  }
  c.drawImage(cv,x,y,w,w)
 }
 function slots(L,Rt,D){
  let n=4,w=compact()?40:42,g=5,x=compact()?(L+150+Rt-160)/2-(n*(w+g)-g)/2:L+10,y=compact()?D-w-8:D-172-w
  sim.pouch.forEach((s,i)=>{let X=x+i*(w+g);rect(X,y,w,w,s?'#17384ee8':'#0d243699',10,s?'#ffffff44':'#ffffff1c');if(s)thumb(s.s,X+3,y+3,w-6);else label('＋',X+w/2,y+w/2,15,'#ffffff44','center');if(!host.touch)label(i+1,X+7,y+8,9.5,muted);hit.push({t:'腰袋'+(i+1),x:X,y,w,h:w,fn:()=>sim.pocket(i)})})
 }
 // Points at the thing the current hint talks about.
 let goal=null,goalAt=0,focus=null
 function focusGoal(){
  let b=seek()
  if(!b)return say('近くに対象がありません')
  let p=b.p.slice()
  if(hint()?.[0]==='axe'&&b.pieces?.length===1&&b.pieces[0].m===0){
   let q=b.pieces[0],a=longAxis(q.f).axis,[lo,hi]=spanOf(q.f,a)
   // Aim just inside the nearer end of the handle.
   let ends=[lo+.08,hi-.08].map(x=>add(b.p,qRot(b.q,add(q.c,mul(a,x-dot(a,q.c))))))
   p=ends.sort((a,b)=>norm(sub(a,sim.eye()))-norm(sub(b,sim.eye())))[0]
  }else if(hint()?.[0]==='grip'&&b.pieces){
   let i=b.pieces.findIndex(q=>q.m===0)
   if(i>=0)p=sim.spotOf(b,i)
  }
  if(b.fixed&&b.pieces.length>3)p[1]=sim.land.height(p[0],p[2])+1.1
  let d=sub(p,sim.eye()),me=sim.me,a=Math.atan2(d[0],-d[2])-me.yaw
  focus={yaw:me.yaw+Math.atan2(sin(a),cos(a)),pitch:clip(Math.atan2(d[1],hypot(d[0],d[2])),-1.45,1.45)}
  if(norm(d)>REACH)say('矢印の方向へ、もう少し近づいてください')
 }
 function seek(){
  let k=hint()?.[0];if(!k||!set.hint)return null
  let hb=sim.hand.b,has=(b,m)=>b.pieces.some(q=>q.m===m),one=(b,m)=>b.pieces.length===1&&b.pieces[0].m===m&&!b.pieces[0].r,test={
   stone:b=>one(b,1)&&b.mass<9,chip:b=>one(b,1)&&b.mass<9&&b.mass>1.2,
   axe:b=>hb&&has(hb,0)&&!has(hb,1)?one(b,1)&&b.mass<9:hb?one(b,0)&&b.mass<4:one(b,1)&&b.mass<6,
   grip:b=>!b.fixed&&has(b,0)&&has(b,1),tree:b=>b.fixed&&has(b,LEAF),plank:b=>!b.fixed&&has(b,0)&&b.mass>12&&!hb?.pieces.every(q=>q.m===0),
   fire:b=>hb&&has(hb,3)?one(b,HAY)||false:one(b,3)&&b.mass<30,iron:b=>one(b,2),forge:b=>has(b,4)&&b.pieces.some(q=>q.T>650),eat:b=>one(b,FRUIT)
  }[k]
  // Later goals lead to a place: scrap for machines, the sky ruin for rockets.
  if(!test){
   let want={part:['wreck'],hinge:['wreck'],ride:['wreck'],power:['wreck','factory'],space:['sky']}[k]
   if(!want||hb?.pieces.some(q=>isDev(q.m))||sim.me.ride)return null
   let near=sim.land.landmarks(sim.me.p[0],sim.me.p[2]).filter(m=>want.includes(m.kind)).map(m=>[hypot(m.x-sim.me.p[0],m.z-sim.me.p[2]),m]).sort((a,b)=>a[0]-b[0])[0]
   return near&&near[0]>14?{p:[near[1].x,near[1].h+1.5,near[1].z],place:true}:null
  }
  let best=null,far=60
  let look_=b=>{let d=norm(sub(b.p,sim.me.p));if(d<far&&b!==hb&&!b.mob&&test(b)){far=d;best=b}}
  for(let b of sim.bodies.values())look_(b);for(let c_ of sim.chunks.values())c_.wild.forEach(look_)
  return best
 }
 function pointer(){

  if(!goal)return
  let b=goal,p=b.place?b.p:add(b.p,[0,b.fixed&&b.pieces.length>3?-max(0,b.p[1]-sim.land.height(b.p[0],b.p[2])-1.3):.18+longAxis(b.pieces[0].f).size*.3,0]),[u,v,z]=project(p),d=norm(sub(b.p,sim.me.p)),t=sin(time*5)*4
  if(sim.aim()?.b===b)return
  if(z<.1||u<30||u>W-30||v<(tall()?205:70)||v>H-40||!tall()&&u<330&&v<165){
   let a=Math.atan2(p[0]-sim.me.p[0],-(p[2]-sim.me.p[2]))-sim.me.yaw;a=Math.atan2(sin(a),cos(a));let r=min(W,H)*.24,X_=W/2+sin(a)*r,Y_=H/2-cos(a)*r
   c.save();c.translate(X_,Y_);c.rotate(a);c.fillStyle=gold;c.strokeStyle='#0a1c2ccc';c.lineWidth=4;c.lineJoin='round';c.beginPath();c.moveTo(0,-15-t*.5);c.lineTo(12,8);c.lineTo(0,3);c.lineTo(-12,8);c.closePath();c.stroke();c.fill();c.restore();if(b.place)rect(X_-28,Y_+13,56,18,'#0a1c2caa',9),label(round(d)+' m',X_,Y_+22,12,gold,'center');return
  }
  let y=v-16+t;c.fillStyle='#0a1c2c88';c.beginPath();c.moveTo(u,y+3);c.lineTo(u-10,y-13);c.lineTo(u+10,y-13);c.fill();c.fillStyle=gold;c.beginPath();c.moveTo(u,y);c.lineTo(u-8,y-13);c.lineTo(u+8,y-13);c.fill();if(d>4)label(round(d)+' m',u,y-22,11,gold,'center')
 }
 function stick(L,D){
  if(!host.touch)return
  let j=[...touches.values()].find(v=>v.type==='joy'),run=j?.run
  disc(L+82,D-86,58,'#0d243688');ringAt(L+82,D-86,57,run?gold:'#ffffff55');disc(L+82+(j?.dx||0)*38,D-86+(j?.dy||0)*38,25,'#ffffffcc')
  hit.push({t:'操縦',x:0,y:D-168,w:L+166,h:H-D+168,fn:'joy'})
 }
 function drive(L,T,Rt,D){
  let me=sim.me,r=me.ride,g=sim.gear.gauge(r.b),h=max(0,me.p[1]-max(0,sim.land.height(me.p[0],me.p[2]))),X=Rt-58,Y=D-64,y=T+66+way(Rt,T)
  let rows=[['速さ',round(me.speed*3.6)+' km/h'],['高さ',round(h)+' m']];if(g.cap)rows.push(['電気',round(g.e/g.cap*100)+'%']);if(g.rockets)rows.push(['燃料',sim.rules.creative?'∞':round(g.fuel)+' 秒']);if(g.engines)rows.push(['エンジン',round(g.heat||sim.land.warmth(me.p[0],me.p[2]))+'℃'])
  rect(L+10,y,136,14+rows.length*19,'#0d2436c8',13);rows.forEach(([a,b],i)=>{label(a,L+22,y+17+i*19,11.5,muted);label(b,L+134,y+17+i*19,13,paper,'right')})
  let bad=me.speed<1.5&&sim.gear.trouble(r.b);if(bad){let ww=min(W-L-(W-Rt)-24,320),l=wrap(bad,ww-24,12.5),y_=H/2-90;rect(W/2-ww/2,y_,ww,16+l.length*18,'#3a1f1ae8',13,'#ffb08a55');l.forEach((t,i)=>label(t,W/2,y_+17+i*18,12.5,'#ffd9b0','center',ww-16))}
  if(h>8&&me.speed>4&&!g.rockets)doneStep('fly');if(me.p[1]>1200&&!sim.done.space){doneStep('space');say('宇宙に到達しました！')}
  if(g.cap&&me.speed>2)doneStep('power')
  knob('上昇','jump',X,Y,38,'jump',!!held("jump"));knob('降りる','close',X-78,Y+12,28,()=>sim.leave());knob('起こす','flip',X,Y-80,27,()=>sim.upright())
  stick(L,D)
  if(!host.touch&&W>900&&!compact()){let t='W S 前後 ・ A D 左右 ・ Space 上昇 ・ F 降りる ・ R 起こす',ww=measureText(t,12)+28;rect(L+10,D-42,ww,30,'#0d2436b8',15);label(t,L+24,D-27,12)}
 }
 const kg=m=>(m<1?m.toFixed(2):m<20?m.toFixed(1):round(m))+' kg'
 // What a loose object would be called once picked up; worked out once per shape.
 const calls=new WeakMap(),callOf=b=>{
  if(b.fixed||b.mob||b.pieces.length<2||b.pieces.length>9||b.mass>40)return ''
  let k=calls.get(b);if(k?.n!==b.pieces.length||k.m!==b.mass){let t=takeHold(b);k={n:b.pieces.length,m:b.mass,t:toolName(b,toolStats(b,t.grip,t.u,t.handle))};calls.set(b,k)}
  return k.t
 }
 const nameOf=b=>{
  let v=recipe(b),l=Object.keys(v).sort((a,b_)=>v[b_]*matterList[b_].rho-v[a]*matterList[a].rho).filter(m=>+m!==LEAF||b.pieces.length===1),tree=b.pieces.some(q=>q.m===LEAF)&&b.pieces.length>1
  if(b.mob==='drone')return '古代ドローン';if(b.mob==='robot')return '古代ロボット';if(b.fumarole)return '噴気孔（熱源）'
  if(b===sim.hand.b){let n=toolName(b,sim.hand.stats);if(n)return n}else if(!tree){let n=callOf(b);if(n)return n}
  return tree?(b.fixed?'生えている木':'倒れた木'):(l.length>3?l.slice(0,2).map(m=>matterList[m].name).join('＋')+' ほか':l.map(m=>matterList[m].name).join('＋'))+(b.pieces.length>1?'（'+b.pieces.length+'部品）':'')
 }
 function hud(ghost,plan){
  let L=inL,T=inT,Rt=right(),D=base(),me=sim.me,b=sim.hand.b,m=sim.mode,h=sim.aim(),land=sim.land,x=me.p[0],z=me.p[2]
  // place, warmth and the way home
  let hm=sim.home(),hx=x-hm[0],hz=z-hm[1],away=hypot(hx,hz),text=land.biomeNames[land.biome(x,z)]+'  '+land.warmth(x,z)+'℃',w=measureText(text,12.5)+(away>25?104:24)
  w=min(w+20,Rt-L-176);rect(L+10,T+10,w,30,'#0d2436cc',15);label(text,L+22,T+25,12.5,paper,'left',w-(away>25?114:38));{let k=sim.daylight(),X_=L+(away>25?w-82:w-6),Y_=T+25;if(k>.4){disc(X_,Y_,5,gold);c.strokeStyle=gold;c.lineWidth=1.6;for(let i=0;i<8;i++){let a=i*PI/4;c.beginPath();c.moveTo(X_+cos(a)*7,Y_+sin(a)*7);c.lineTo(X_+cos(a)*9,Y_+sin(a)*9);c.stroke()}}else{disc(X_,Y_,6.5,'#cfe0f5');disc(X_+3,Y_-2.5,5.5,'#0d2436')}}
  if(away>25){
   let a=Math.atan2(-hx,hz)-me.yaw,X=L+w-62
   c.save();c.translate(X,T+25);c.rotate(a);c.fillStyle=gold;c.beginPath();c.moveTo(0,-8);c.lineTo(5.5,6);c.lineTo(0,3);c.lineTo(-5.5,6);c.fill();c.restore();label((away<1000?round(away)+' m':(away/1000).toFixed(1)+' km'),X+13,T+25,11.5,gold)
  }
  // health
  if(!sim.rules.creative){let ww=min(130,Rt-L-190);rect(L+10,T+44,ww,12,'#0d2436cc',6);rect(L+11,T+45,max(8,(ww-2)*me.hp/100),10,me.hp<35?red:mint,5)}
  else label('クリエイティブ',L+14,T+51,11,gold)
  knob('メニュー','menu',Rt-32,T+32,23,()=>open_('pause'));knob('地図','map',Rt-84,T+32,23,()=>open_('map'));knob('設計図','book',Rt-136,T+32,23,()=>open_('book'))
  if(magnification>1.005){
   let w=76,x=Rt-62-w
   btn('×'+magnification.toFixed(1)+' 戻す',x,T+60,w,32,()=>{magnification=1},true,11)
  }
  if(me.ride)return drive(L,T,Rt,D)
  if(sim.rules.creative)knob('素材','grab',Rt-32,T+86,23,()=>open_('stock'));else if(sim.history())knob('1手戻す','undo',Rt-32,T+86,23,()=>sim.undo())
  let y=T+64+way(Rt,T),step=set.hint&&(!sim.rules.creative||chosen)&&hint()
  if(magnification>1.005)y=max(y,T+98)
  if(step&&!m.join&&!sim.done.pin&&(time>goalAt||goal&&!goal.rb&&!goal.place)){goalAt=time+.4;goal=seek()}
  if(step&&!m.join){
   let ww=min(compact()?270:330,Rt-L-(y<T+111?70:20)),lines=compact()&&b?[]:wrap(step[1],ww-26,12.5)
   let assist=goal&&!sim.done.pin&&h?.b!==goal
   rect(L+10,y,ww,30+lines.length*17,'#0d2436d8',13)
   if(assist){
    label(host.touch?'ここを押して見る':'L  見る',L+ww-2,y+15,11,mint,'right',90)
    hit.push({t:'目標を見る',x:L+10,y,w:ww,h:30+lines.length*17,fn:focusGoal})
   }
   label(compact()&&b?goalName[step[0]]:step[2],L+22,y+15,11,gold,'left',ww-(assist?119:26));lines.forEach((t,i)=>label(t,L+22,y+34+i*17,12.5,paper,'left',ww-26));y+=38+lines.length*17
  }
  if(b&&!m.join){
   let s=sim.hand.stats,ww=min(260,Rt-L-20),off=norm(sub(O,sim.hand.grip))
   rect(L+10,y,ww,42,'#0d2436c0',13);if(b.pieces.length>1||sim.hand.stats.handle>=0)btn('持ち替え',L+ww-56,y+6,60,30,()=>sim.regrip(),false,11);label(nameOf(b)+'  '+kg(b.mass),L+22,y+13,12,paper,'left',ww-84)
   label('威力 '+round(blow(s,0))+(s.crush?'（岩 '+round(blow(s,1))+'）':'')+'　1振り '+s.time.toFixed(1)+'秒　'+(b.pieces[0].T>50||b.pieces[0].fu?round(max(...b.pieces.map(q=>q.T||0)))+'℃':''),L+22,y+30,11,mint,'left',ww-84)
   let q=b.pieces[s.piece],k=(q.w||0)/wearLimit(q);if(k>.5)rect(L+22,y+38,(ww-90)*(1-k),3,k>.8?red:gold,1.5)
  }
  if(step&&!m.join&&!sim.done.pin)pointer();slots(L,Rt,D)
  // crosshair and what it points at
  let cx=W/2,cy=H/2
  ringAt(cx,cy,9,h?.b?'#ffc56c':'#ffffffaa',2);disc(cx,cy,1.8,'#fff')
  if(h?.b&&!m.join){
   let q=h.piece,t=q.m===LEAF?'葉':nameOf(h.b)+'  '+kg(h.b.mass),ww=measureText(t,12)+22
   rect(cx-ww/2,cy+20,ww,22,'#0d2436c8',11);label(t,cx,cy+31,12,paper,'center')
   let info=isDev(q.m)&&devModes[q.m]&&!h.b.mob?modeName(q)+(q.m===BATTERY?'':''):q.m===BATTERY?'残り '+round((q.e||0)/devFull[BATTERY]*100)+'%':q.fu?'燃えている '+round(q.T||0)+'℃':q.T>50?round(q.T)+'℃'+(q.m===2&&q.T<600?'（600℃で鉄に）':''):q.co?'防錆済み':q.m===FRUIT&&q.r?'育っている':''
   if(h.b.mob&&isDev(q.m)&&b){let n=Math.ceil((60-(q.d||0))/max(1,blow(sim.hand.stats,4)*1.6));info='あと '+max(1,n)+' 回でこの部品が外れる'}
   if(info&&!plan)label(info,cx,cy+54,11.5,gold,'center')
   if(plan){
    rect(cx-44,cy+47,88,8,'#0d2436d0',4);rect(cx-43,cy+48,max(4,86*min(1,plan.got/plan.need)),6,gold,3)
    let p=b?blow(sim.hand.stats,q.m):0,n=Math.ceil((plan.need-plan.got)/max(.1,p));label(n>40?'この道具では歯が立たない':'あと '+n+' 回で切れる',cx,cy+66,11.5,n>40?red:gold,'center')
   }
  }
  if(m.join&&ghost){
   let msg=ghost.free?'くっつける場所に照準を合わせる':ghost.h.axle?'回る軸に付ける':ghost.h.b?'この位置にくっつける':'地面に固定する',ww=measureText(msg,12.5)+24
   rect(cx-ww/2,cy+70,ww,26,'#0d2436d8',13);label(msg,cx,cy+83,12.5,ghost.free?muted:mint,'center')
   // centre of mass once joined
   let parts=[[b.mass,ghost.p]];if(ghost.h?.b)parts.push([ghost.h.b.mass,ghost.h.b.p])
   let M=parts.reduce((a,v)=>a+v[0],0),com=parts.reduce((a,v)=>add(a,mul(v[1],v[0]/M)),O),[u,v,k]=project(com)
   if(k>.1&&!ghost.free){disc(u,v,8,paper);c.fillStyle=navy;for(let i of [0,2]){c.beginPath();c.moveTo(u,v);c.arc(u,v,8,i*PI/2,(i+1)*PI/2);c.fill()}ringAt(u,v,8,navy,1.5);c.strokeStyle=red;c.lineWidth=3;c.beginPath();c.moveTo(u,v+10);c.lineTo(u,v+30);c.stroke();c.fillStyle=red;c.beginPath();c.moveTo(u-5,v+28);c.lineTo(u+5,v+28);c.lineTo(u,v+36);c.fill();label('重心',u+13,v,11,paper)}
  }
  // actions
  let X=Rt-58,Y=D-64,want=set.hint&&hint()?.[0]
  if(m.join){
   knob('決定','check',X,Y,38,()=>sim.join(),!!ghost&&!ghost.free);knob('やめる','close',X-78,Y+12,26,()=>{m.join=false})
   knob('横に回す','spinY',X,Y-78,27,()=>sim.turn('y'));knob('縦に回す','spinX',X-66,Y-54,27,()=>sim.turn('x'));knob('ひねる','spinZ',X-66,Y-114,27,()=>sim.turn('z'));knob(m.snap?'吸着 45°':'自由 15°','magnet',X,Y-140,27,()=>{m.snap=!m.snap},m.snap)
  }else if(b){
   knob('振る','swing',X,Y,38,'swing',!!(keys.swing||held("swing")));knob('置く','put',X-78,Y+12,27,()=>sim.put())
   knob('くっつける','join',X-66,Y-54,28,()=>{m.join=true;m.turn=qId},false,want==='axe'&&b.pieces.some(q=>q.m!==0)||want==='fix');knob('ジャンプ','jump',X,Y-78,26,'jump')
   knob(m.cut?'切る：縦':'切る：横',m.cut?'rip':'cut',X,Y-138,26,()=>{m.cut=1-m.cut},!!m.cut,want==='plank'&&!m.cut);sim.life.food(b)?knob('食べる','eat',X-66,Y-112,25,()=>sim.eat(),true):knob('投げる','throw',X-66,Y-112,25,()=>sim.put(true))
  }else{
   knob('持つ','grab',X,Y,38,()=>sim.grab(),!!(h?.b&&!h.b.fixed&&h.b.mass<=LIFT));knob('ジャンプ','jump',X,Y-78,26,'jump')
   if(h?.b&&h.piece.m===SEAT)knob('乗る','seat',X-66,Y-54,28,()=>sim.sit(),true)
   else if(h?.b&&devModes[h.piece.m]&&!h.b.mob)knob('設定','use',X-66,Y-54,28,()=>sim.setting())
   if(h?.b&&(h.b.pieces.length>1||h.b.pieces[0].r)&&!(h.b.wild&&h.b.fixed))knob('切り離す','apart',X-78,Y+12,28,()=>sim.detach())
  }
  if(host.touch)stick(L,D)
  else if(!compact()&&W>900){
   let t=(host.locked?.()?'':'クリックで操作開始 ・ ')+'WASD 移動 ・ Shift 走る ・ 左クリック 持つ／振る／決定 ・ 右クリック 置く ・ E くっつける ・ R T G 回す ・ C 切る向き ・ X 切り離す ・ F 乗る・設定 ・ Z 戻す',ww=min(W-280,measureText(t,12)+28)
   rect(L+10,D-42,ww,30,'#0d2436b8',15);label(t,L+24,D-27,12,paper,'left',ww-28)
  }
  if(me.hp<30&&!sim.rules.creative){let g=c.createRadialGradient(W/2,H/2,min(W,H)*.4,W/2,H/2,max(W,H)*.7);g.addColorStop(0,'#c8202000');g.addColorStop(1,'rgba(200,32,32,'+(.22+.12*sin(time*5)).toFixed(2)+')');c.fillStyle=g;c.fillRect(0,0,W,H)}
  if(me.hitFrom&&sim.time()-me.hurt<1.3){
   let d=sub(me.hitFrom,me.p),a=Math.atan2(d[0],-d[2])-me.yaw
   c.save();c.translate(W/2,H/2);c.rotate(a);c.translate(0,-min(76,H*.17))
   c.globalAlpha=clip((1.3-sim.time()+me.hurt)*2,0,1)
   c.beginPath();c.moveTo(-15,6);c.lineTo(0,-6);c.lineTo(15,6)
   c.lineCap='round';c.lineJoin='round';c.strokeStyle=navy;c.lineWidth=9;c.stroke();c.strokeStyle=red;c.lineWidth=5;c.stroke();c.restore()
  }
  if(sim.time()-me.hurt<.5){let g=c.createRadialGradient(W/2,H/2,min(W,H)*.35,W/2,H/2,max(W,H)*.7);g.addColorStop(0,'#ff3c2800');g.addColorStop(1,'rgba(255,60,40,'+(.55*(1-(sim.time()-me.hurt)*2)).toFixed(2)+')');c.fillStyle=g;c.fillRect(0,0,W,H)}
  if(me.wet){c.fillStyle='#1d8fa833';c.fillRect(0,0,W,H)}
 }

 // ---- pages
 const open_=p=>{page=p;reset();host.unlock?.();if(p)save()}
 function card(w,h){c.fillStyle='#06162480';c.fillRect(0,0,W,H);w=min(right()-inL-20,w);h=min(base()-inT-16,h);let x=(inL+right()-w)/2,y=(inT+base()-h)/2;rect(x,y,w,h,'#0f2638f8',20,'#ffffff22');return [x,y,w,h]}
 function list(items,x,y,w,h,cols){let rows=Math.ceil(items.length/cols),r=min(54,h/rows),cw=(w-(cols-1)*8)/cols;items.forEach(([t,fn,on],i)=>btn(t,x+(i%cols)*(cw+8),y+floor(i/cols)*r,cw,r-7,fn,on,13.5))}
 function pause(){
  let cols=H<560?2:1,[x,y,w,h]=card(cols>1?560:400,cols>1?330:620)
  label('メニュー',x+18,y+28,19);label(saveFail?'保存失敗。ファイルに書き出してください':'自動で保存されます',x+18,y+54,12,saveFail?red:muted)
  list([['ゲームに戻る',()=>open_(''),true],[sim.rules.creative?'通常モードにする':'クリエイティブモードにする',()=>{sim.rules.creative=!sim.rules.creative;sim.me.hp=100;say(sim.rules.creative?'ダメージなし、素材と設計図が無料、ジャンプ長押しで上昇':'通常モードに戻りました');open_('')},sim.rules.creative],[sim.rules.peace?'敵：出ない':'敵：出る',()=>{sim.rules.peace=!sim.rules.peace}],['目標　'+hints.filter(h=>sim.done[h[0]]).length+'／'+hints.length,()=>open_('goals')],['設計図',()=>open_('book')],['設定',()=>open_('settings')],['操作と遊び方',()=>open_('help')],['地図',()=>open_('map')],['復活地点へ帰る',()=>{sim.warp(sim.homeSpot());wait=1;open_('')}],['精密工作モード ↗',()=>{save();host.bench?.()}],['セーブの書き出し・読み込み',()=>open_('backup')],['世界を最初から作り直す',()=>open_('confirm')]],x+14,y+74,w-28,h-82,cols)
 }
 function settings(){
  let wide=compact(),[x,y,w,h]=card(wide?600:420,540),X=x+14,b=w-28,n=wide?3:2,rows=12/n,step=min(46,(h-(wide?70:52))/(rows+(wide?3.1:4.2)))
  label('設定',x+18,y+26,19);label('重いと感じたら切ってください',x+w-16,y+27,11,muted,'right',w-100)
  const t=(name,key)=>[name+'　'+(set[key]?'ON':'OFF'),()=>applySettings({[key]:set[key]?0:1}),!!set[key]]
  list([t('爆発','explosion'),t('火・火花・噴射','muzzle'),t('砂ぼこり・煙','dust'),t('画面揺れ','shake'),t('影','shadow'),t('草と花','grass'),t('ヒント','hint'),t('BGM','bgm'),t('効果音','sfx'),t('視点の左右反転','flipX'),t('視点の上下反転','flipY'),['視点の速さ　'+({.6:'遅い',1:'普通',1.6:'速い'}[set.speed]||'普通'),()=>applySettings({speed:set.speed===1?1.6:set.speed===1.6?.6:1})]],X,y+(wide?42:48),b,step*rows,n)
  let y1=y+(wide?42:48)+step*rows
  label('画質（解像度）',X+4,y1+8,12,muted)
  list([['自動','auto'],['高','high'],['軽い','low']].map(([n,v])=>[n,()=>applySettings({quality:v}),set.quality===v]),X,y1+20,b,step,3)
  list([['軽量モード',()=>applySettings(playLight)],['すべてON',()=>applySettings({...playDefault,flipX:set.flipX,flipY:set.flipY,speed:set.speed})]],X,y1+step+22,b,step,2)
  btn('閉じる',X,y+h-max(34,step)-2,b,max(30,step-8),()=>open_(back==='title'?'title':'pause'))
 }
 // Every goal at a glance; a tap makes one the current hint.
 function goals(){
  let wide=compact(),[x,y,w,h]=card(wide?620:430,wide?360:620),n=wide?3:2,rows=Math.ceil(hints.length/n),now=hint(),cw=(w-28-(n-1)*8)/n,foot=wide?92:122,r=min(48,(h-54-foot)/rows)
  label('目標',x+18,y+27,19);label('選ぶと、やり方と行き先を表示します',x+w-16,y+28,11,muted,'right',w-90)
  hints.forEach(([k],i)=>{
   let bx=x+14+(i%n)*(cw+8),by=y+48+floor(i/n)*r,done=!!sim.done[k]
   btn('',bx,by,cw,r-6,()=>{if(!done){chosen=k;if(!set.hint)applySettings({hint:1})}},now?.[0]===k)
   c.save();c.lineWidth=2.5;c.strokeStyle=done?'#7fe0a0':now?.[0]===k?'#5c4310':'#ffffff44';c.beginPath()
   let ox=bx+18,oy=by+(r-6)/2;if(done){c.moveTo(ox-6,oy);c.lineTo(ox-1.5,oy+5);c.lineTo(ox+7,oy-6)}else c.arc(ox,oy,5.5,0,PI*2);c.stroke();c.restore()
   label(goalName[k],bx+34,oy+.5,min(14,r*.36),done?muted:now?.[0]===k?'#1a2733':paper,'left',cw-42)
  })
  if(now){wrap(now[1],w-36,wide?12:13).forEach((t,i)=>label(t,x+18,y+h-foot+(wide?12:18)+i*18,wide?12:13,paper,'left',w-36))}
  else label('すべて達成しました！',x+w/2,y+h-foot+24,15,gold,'center',w-36)
  btn('閉じる',x+14,y+h-48,w-28,36,()=>open_('pause'),true)
 }
 function help(){
  let [x,y,w,h]=card(460,520),b=w-46,size=compact()?11:12.5,gap=compact()?14:17
  label('操作と遊び方',x+18,y+28,19)
  let all=[
   ['決まったレシピはありません。割る・くっつける・熱するの組み合わせで、何でも作れます。','「振る」で叩くと、黄色い輪の場所で割れます。「切る」の横・縦で向きを変えます。','「くっつける」で半透明の位置を確かめて「決定」。地面に向けると固定できます。','道具の威力は、重さ・刃の薄さ・柄の長さ・持つ位置で決まります。',host.touch?'左のスティックで移動（いっぱいに倒すと走る）、空いた所をなぞって見回し、物をタップして持つ。空いた所を2本指で広げると拡大。':'WASD 移動、Shift 走る、Space ジャンプ、E くっつける、Q 投げる・食べる、C 切る向き、R・T・G 回す、X 切り離す、Z 戻す、F 乗る・設定、B 設計図。ホイールで拡大、0で戻す。'],
   ['黄鉄鉱や鉄を石に打つと火花が出て、枯れ草に火が付きます。','火を石や粘土で囲うほど熱くなります。赤鉄鉱は600℃で鉄、粘土は600℃でレンガ、砂岩は880℃でガラスになります。','赤く焼けた鉄は叩くと伸びます。鉄は水の中で錆びます。樹脂を持って叩くと防げます。','木の実と、小さく切った青スライムは食べられます。焼きすぎに注意。木の実を地面に固定すると木に育ちます。','赤は突進、緑は爆発、青は逃げます。スライムは木の実に向かって進みます。'],
   ['ベアリング・モーター・熱エンジンは、オレンジの面に付けた物が回ります。','熱エンジンは周りとの温度差で回ります。火のそばで熱してください。','電気は、触れ合う鉄と機械の部品だけを伝わります。スイッチとトランジスタは両端の間を切り替え、トランジスタは横に電気が来ると通します。','部品を見て「設定」を押すと、前後・舵・上昇などの役割を変えられます。舵は、縦に付けたモーターの下に車輪を付けます。','翼は少し上向き、プロペラは羽根を少しねじると力が出ます。逆に進むときは「前後（逆）」に。','ロケットは火薬を持って叩くと燃料を補給できます。武装を外したドローンの浮遊核は、物を浮かせます。'],
   ['鉄の船を作るには「素材」で「薄板」→「鉄」を選びます。底を広くし、四方を板で囲みましょう。','船べりを越えるまで荷物を積んだり、水面下にすき間があったりすると浸水します。','火薬と混酸は「素材」から出せます。通常モードでは遺跡や工場で黄緑色の混酸を探そう。','火薬の爆発を強める素材は混酸です。黄スライムにはこの効果はありません。']
  ],ty=y+56;leaf=leaf%all.length
  for(let t of all[leaf]){let l=wrap(t,b,size);disc(x+20,ty,3,mint);for(let q of l){label(q,x+30,ty,size,paper,'left',b);ty+=gap}ty+=compact()?2:6}
  label((leaf+1)+' / '+all.length,x+w-18,y+28,12,muted,'right')
  btn('次のページ',x+14,y+h-48,w/2-18,38,()=>{leaf=(leaf+1)%all.length});btn('閉じる',x+w/2+4,y+h-48,w/2-18,38,()=>open_(back==='title'?'title':''),true)
 }
 let shelf=0,samples=null,selected=null,materialPage=0
 function book(){
  let [x,y,w,h]=card(480,580),b=sim.blueprintSource(),have=sim.stock(),head=compact()?92:150,each=max(1,floor((h-head-56)/84)),list=shelf?(samples||(samples=sampleBook())):sim.book,pages=max(1,Math.ceil(list.length/each));leaf=min(leaf,pages-1)
  let register=()=>{if(sim.register(b&&nameOf(b).slice(0,14)+' '+(sim.book.length+1))){leaf=99;save()}}
  let source=sim.hand.b?'手に持っている物を登録':sim.me.ride?'乗っている機体を登録':'照準の物を登録'
  label('設計図',x+18,y+26,18)
  btn('自分の設計図',x+w-246,y+10,114,32,()=>{shelf=0;leaf=0},!shelf,12.5);btn('見本',x+w-126,y+10,112,32,()=>{shelf=1;leaf=0},!!shelf,12.5)
  label(sim.rules.creative?'クリエイティブ　材料は不要です':shelf?'材料が近く（9m以内）にあれば、そのまま作れます':'近く（9m以内）に落ちている素材を使って組み立てます',x+18,y+56,11,muted,'left',w-36)
  if(!shelf&&!compact())btn(b?source:'手に持つか、作った物に照準を合わせる',x+14,y+68,w-28,38,register,!!b,14,!b)
  else if(shelf&&!compact())wrap('作ってから分解したり、部品を足したりできます。素材を集めずに試すなら、メニューからクリエイティブモードへ。',w-36,11.5).forEach((t,i)=>label(t,x+18,y+78+i*17,11.5,paper,'left',w-36))
  list.slice(leaf*each,leaf*each+each).forEach((p,i)=>{
   let n=leaf*each+i,Y=y+head-22+i*84,ok=true,X=x+90,free=sim.rules.creative
   rect(x+14,Y,w-28,76,'#17344a',12);thumb(p.s,x+20,Y+8,60)
   label(p.name+'　'+p.parts+'部品　'+kg(p.mass),X,Y+16,13.5,paper,'left',w-110)
   if(p.note)label(p.note,X,Y+34,11,gold,'left',w-(shelf?170:240))
   let missing=Object.keys(p.need).filter(m=>(have[m]||0)<p.need[m]*.995)
   ok=!missing.length
   let right=x+w-(shelf?76:132)
   let detail=()=>{selected=p;materialPage=0;open_('materials')}
   btn('材料',x+20,Y+47,60,24,detail,false,11)
   label(free?'材料不要':ok?'材料あり':'不足 '+missing.length+' 種',X,Y+(p.note?58:50),11,ok?mint:red,'left',right-X-6)
   btn('作る',right,Y+34,62,34,()=>{
    if(!ok)return detail()
    if(sim.hand.b||sim.me.ride)return say('手を空にして乗り物から降りてください')
    sim.build(shelf?p:n);open_('')
   },ok,14,!ok)
   if(!shelf)btn('消す',x+w-66,Y+34,44,34,()=>{selected=p;open_('removePlan')},false,12)
  })
  if(!list.length)label('まだ設計図がありません。「見本」も使えます',x+w/2,y+head+20,13,muted,'center')
  let by=y+h-48
  if(compact()&&!shelf&&b)btn(sim.hand.b?'手の物を登録':source,x+72,by,110,38,register,false,12)
  if(pages>1){btn('‹',x+14,by,50,38,()=>{leaf=(leaf+pages-1)%pages});btn('›',x+w-64,by,50,38,()=>{leaf=(leaf+1)%pages});let q=compact()&&!shelf&&b?190:72;btn('閉じる',x+q,by,w-72-q,38,()=>open_(''),true)}
  else{let q=compact()&&!shelf&&b?190:14;btn('閉じる',x+q,by,w-14-q,38,()=>open_(''),true)}
 }
 function removePlan(){
  let [x,y,w,h]=card(390,200)
  label('この設計図を消しますか？',x+w/2,y+38,17,paper,'center',w-28)
  label(selected.name,x+w/2,y+78,14,gold,'center',w-28)
  label('組み立て済みの物は残ります',x+w/2,y+108,12,muted,'center')
  btn('戻る',x+14,y+h-60,w/2-18,44,()=>open_('book'),true)
  btn('消す',x+w/2+4,y+h-60,w/2-18,44,()=>{
   let i=sim.book.indexOf(selected)
   if(i>=0)sim.book.splice(i,1)
   open_('book')
  })
 }
 function materials(){
  let [x,y,w,h]=card(460,510),have=sim.stock(),keys=Object.keys(selected.need),per=max(1,floor((h-160)/37)),count=Math.ceil(keys.length/per)
  materialPage=min(materialPage,count-1)
  label(selected.name,x+16,y+27,17,paper,'left',w-90);label((materialPage+1)+' / '+count,x+w-16,y+27,12,muted,'right')
  label(sim.rules.creative?'クリエイティブでは材料不要':'9 m以内に置いた単体の素材を使います',x+16,y+53,12,mint,'left',w-32)
  label('素材',x+18,y+80,12,muted);label('必要',x+w*.62,y+80,12,muted,'right');label('不足',x+w-18,y+80,12,muted,'right')
  keys.slice(materialPage*per,(materialPage+1)*per).forEach((key,i)=>{
   let m=+key,t=y+94+i*37,n=selected.need[m],lack=max(0,n-(have[m]||0)),fmt=v=>isDev(m)?round(v/solid(devShape[m]()).V)+' 個':kg(v*matterList[m].rho)
   rect(x+12,t,w-24,32,'#17344a',8);label(matterList[m].name,x+20,t+16,12,paper,'left',w*.32)
   label(fmt(n),x+w*.62,t+16,12,paper,'right',w*.24)
   label(lack>n*.005?fmt(lack):'✓',x+w-20,t+16,13,lack>n*.005?red:mint,'right',w*.27)
  })
  let by=y+h-50,margin=count>1?72:14
  if(count>1){btn('‹',x+14,by,50,38,()=>{materialPage=(materialPage+count-1)%count});btn('›',x+w-64,by,50,38,()=>{materialPage=(materialPage+1)%count})}
  btn('設計図に戻る',x+margin,by,w-2*margin,38,()=>open_('book'),true)
 }
 // ---- map: the land around, places seen from afar, home
 let chart=null,span=320
 function map(){
  let wide=W>H,cw=min(560,right()-inL-20),[x,y,w,h]=card(wide?780:560,wide?600:cw+132),me=sim.me,side=wide?min(w-198,h-24):min(w-28,h-156),X=wide?x+12:x+(w-side)/2,Y=wide?y+(h-side)/2:y+44,key=[sim.land.seed,span,round(me.p[0]/40),round(me.p[2]/40)].join()
  if(!wide)label('地図',x+18,y+24,18);else label('地図',X+side+18,y+26,18);label('一辺 '+(span*2<1000?span*2+' m':(span*2/1000).toFixed(1)+' km'),x+w-18,wide?y+52:y+25,11.5,muted,'right')
  if(host.canvas&&(!chart||chart.key!==key)){
   let n=72,cv=host.canvas(n,n),g=cv.getContext('2d'),d=g.createImageData(n,n),cx=round(me.p[0]/40)*40,cz=round(me.p[2]/40)*40,tones=[[134,186,84],[226,186,116],[232,240,246],[72,134,86],[122,88,82]]
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    let u=cx+((i+.5)/n-.5)*2*span,v=cz+((j+.5)/n-.5)*2*span,H_=sim.land.height(u,v),e=(sim.land.height(u-6,v-6)-H_)*.035,q=(j*n+i)*4,o=[0,0,0]
    if(H_<0)o=[52,150,178].map(a=>a*clip(1+H_*.05,.6,1));else sim.land.climate(u,v).forEach((k,b)=>{for(let a=0;a<3;a++)o[a]+=tones[b][a]*k})
    for(let a=0;a<3;a++)d.data[q+a]=clip(o[a]*(H_<0?1:clip(1-e,.62,1.3)),0,255);d.data[q+3]=255
   }
   g.putImageData(d,0,0);chart={key,cv,cx,cz}
  }
  c.save();c.beginPath();c.roundRect(X,Y,side,side,14);c.clip();c.imageSmoothingEnabled=true;if(chart)c.drawImage(chart.cv,X,Y,side,side);else rect(X,Y,side,side,'#3c6a4a',0)
  let ox=chart?.cx??me.p[0],oz=chart?.cz??me.p[2],at=(u,v)=>[X+side/2+(u-ox)/span*side/2,Y+side/2+(v-oz)/span*side/2]
  let taken=[],pins=[]
  for(let m of sim.land.landmarks(me.p[0],me.p[2]).slice().sort((a,b)=>hypot(a.x-me.p[0],a.z-me.p[2])-hypot(b.x-me.p[0],b.z-me.p[2]))){
   if(m.kind==='space')continue
   let [u,v]=at(m.x,m.z);if(u<X-6||u>X+side+6||v<Y-6||v>Y+side+6)continue
   pins.push({u,v,m})
   let seen=(sim.done.seen||[]).includes(m.cx+','+m.cz),col={wreck:'#ffc56c',ruin:m.guard?'#ff8a72':'#e8dcc0',factory:'#ff5a4a',sky:'#9fe4ff'}[m.kind]
   let info=guardText(m),clear=info&&!sim.life.remaining(m)
   disc(u,v,7,'#0d2436');disc(u,v,5,clear?mint:col);if(seen)ringAt(u,v,8.5,mint,2);let t=m.name+(info||(seen?' ✓':'')),ww=measureText(t,10.5)+10,lx=clip(u-ww/2,X+4,X+side-ww-4);if(v+26>Y+side||taken.some(q=>abs(q[0]+q[2]/2-lx-ww/2)<(q[2]+ww)/2+2&&abs(q[1]-v)<18))continue;taken.push([lx,v,ww]);rect(lx,v+9,ww,16,'#0d2436c8',8);label(t,lx+ww/2,v+17.5,10.5,paper,'center')
  }
  let hm=sim.home(),[u,v]=at(...hm);rect(u-6,v-3,12,9,paper,2);c.fillStyle=red;c.beginPath();c.moveTo(u-9,v-2);c.lineTo(u,v-11);c.lineTo(u+9,v-2);c.fill()
  let target=sim.done.pin
  if(target){
   let [px,py]=at(target.x,target.z)
   ringAt(px,py,12,navy,5);ringAt(px,py,12,gold,3)
   disc(px,py,4,gold)
  }
  hit.push({t:'目的地を指定',x:X,y:Y,w:side,h:side,fn:(px,py)=>{
   if(!Number.isFinite(px+py))return
   let nearest=null,r=17
   for(let {u,v,m} of pins){
    let d=hypot(u-px,v-py)
    if(d<r){nearest=m;r=d}
   }
   sim.done.pin=nearest?{x:nearest.x,z:nearest.z,h:nearest.h,name:nearest.name,cx:nearest.cx,cz:nearest.cz,guard:nearest.guard}:
    {x:round(ox+((px-X)/side-.5)*2*span),z:round(oz+((py-Y)/side-.5)*2*span),name:'目的地'}
   save()
  }})
  let [a,b]=at(me.p[0],me.p[2]);c.translate(a,b);c.rotate(me.yaw);c.fillStyle='#fff';c.strokeStyle=navy;c.lineWidth=2.5;c.beginPath();c.moveTo(0,-11);c.lineTo(8,8);c.lineTo(0,4);c.lineTo(-8,8);c.closePath();c.stroke();c.fill();c.restore()
  let more=()=>{span=min(480,span*1.5)},less=()=>{span=max(95,span/1.5)},here=()=>{sim.settle();save()}
  let bx=wide?X+side+16:x+14,bw=wide?x+w-bx-14:w-28
  let distance=target&&round(hypot(target.x-me.p[0],target.z-me.p[2]))
  let by=wide?y+h-4*42-6:y+h-78
  label(target?target.name+'  '+distance+' m'+guardText(target):'地図を押して目的地を指定',bx+bw/2,wide?y+78:by-18,12,target?gold:muted,'center',bw)
  let clear=()=>{delete sim.done.pin;save()}
  if(wide){
   if(target)btn('目的地を解除',bx,by-42,bw,34,clear,false,12)
   btn('広く',bx,by,bw,36,more,false,13,span>=480);btn('近く',bx,by+42,bw,36,less,false,13,span<=95)
   btn('ここを復活地点に',bx,by+84,bw,36,here,false,12);btn('閉じる',bx,by+126,bw,36,()=>open_(''),true)
  }else{
   let q=(bw-14)/3
   btn('広く',bx,by,q,32,more,false,13,span>=480);btn('近く',bx+7+q,by,q,32,less,false,13,span<=95)
   btn('ここを復活地点に',bx+14+q*2,by,q,32,here,false,12)
   if(target)btn('目的地を解除',bx,by+37,q,32,clear,false,12)
   let offset=target?q+7:0
   btn('閉じる',bx+offset,by+37,bw-offset,32,()=>open_(''),true)
  }
 }
 let shape='block',sheet=0
 const swatches=new Map(),swatch=(m,k)=>{let key=isDev(m)?m+'':m+k;if(!swatches.has(key))swatches.set(key,packBody(makeBody([stockPiece(m,k)],[],[0,0,0],qId)));return swatches.get(key)}
 function stockPage(){
  let [x,y,w,h]=card(500,580),cols=w>400?4:3,known=matterList.map((_,i)=>i).filter(i=>i!==LEAF&&!isSlime(i)||sim.found.has(i)),small=h<360,rows=max(1,floor((h-(small?150:190))/44)),per=rows*cols,n=Math.ceil(known.length/per);sheet=min(sheet,n-1)
  label('素材を出す',x+18,y+26,18)
  let dims=[X,Y,Z].map(a=>{let [lo,hi]=spanOf(stockPiece(4,shape).f,a);return round((hi-lo)*1000)})
  label(dims.join(' × ')+' mm',x+w-15,y+26,11.5,mint,'right',w-160)
  label('形　（機械部品は固定）',x+18,y+(small?50:56),12,muted);label((sheet+1)+' / '+n,x+w-16,y+(small?50:56),12,muted,'right')
  let kinds=[['角材','block'],['板','plate'],['柱','beam'],['車輪','wheel'],['翼','wing'],['塊','big'],['薄板','sheet']],bw=(w-28-5*6)/7
  kinds.forEach(([t,k],i)=>btn(t,x+14+i*(bw+5),y+(small?60:68),bw,34,()=>{shape=k},shape===k,12))
  let top=y+(small?102:114),cw=(w-28-(cols-1)*6)/cols
  known.slice(sheet*per,sheet*per+per).forEach((m,i)=>{let got=sim.found.has(m);btn(matterList[m].name,x+14+(i%cols)*(cw+6),top+floor(i/cols)*44,cw,38,()=>{if(sim.spawn(m,shape))open_('')},false,1);let bx=x+14+(i%cols)*(cw+6),by=top+floor(i/cols)*44;thumb(swatch(m,shape),bx+4,by+4,30);label(matterList[m].name,bx+38,by+19,12,paper,'left',cw-44)})
  if(n>1){btn('‹',x+14,y+h-46,50,36,()=>{sheet=(sheet+n-1)%n});btn('›',x+w-64,y+h-46,50,36,()=>{sheet=(sheet+1)%n});btn('閉じる',x+72,y+h-46,w-144,36,()=>open_(''),true)}
  else btn('閉じる',x+14,y+h-46,w-28,36,()=>open_(''),true)
 }
 function backup(){
  let [x,y,w,h]=card(420,300)
  label('セーブの書き出し・読み込み',x+18,y+30,17,paper,'left',w-36)
  wrap('世界はこのブラウザの中だけに保存されます。ファイルに書き出しておくと、消えたときや別の端末で読み込めます。読み込むと、今の世界は置きかわります。',w-40,12.5).forEach((t,i)=>label(t,x+20,y+62+i*18,12.5,muted,'left',w-36))
  btn('ファイルに書き出す',x+16,y+h-152,w-32,42,()=>{host.exportSave?.(sim.pack(true)).then(()=>say('書き出しました'),()=>say('書き出せませんでした'))},true)
  btn('ファイルから読み込む',x+16,y+h-104,w-32,42,()=>host.importSave?.().catch(e=>say(e?.message||'読み込めませんでした')));btn('戻る',x+16,y+h-54,w-32,40,()=>open_('pause'))
 }
 function confirm_(){
  let [x,y,w,h]=card(400,220)
  label('世界を作り直しますか？',x+w/2,y+44,18,paper,'center',w-20);wrap('作った物と設計図は全て消え、元に戻せません。別の地形の世界になります。',w-50,13).forEach((t,i)=>label(t,x+w/2,y+80+i*20,13,muted,'center',w-30))
  btn('やめる',x+16,y+h-62,w/2-22,46,()=>open_('pause'),true);btn('全て消して作り直す',x+w/2+6,y+h-62,w/2-22,46,()=>{host.wipe?.();host.seed=floor(Math.random()*1e6)+1;begin(null);resumed=false;wait=1;save();open_('')})
 }
 function title(){
  let g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0a2136a0');g.addColorStop(.45,'#0a213610');g.addColorStop(1,'#0a2136b0');c.fillStyle=g;c.fillRect(0,0,W,H)
  if(view.software)label('軽量3D表示',W/2,inT+18,11,muted,'center')
  let logo=host.picture?.('logo'),top=inT+(H-inT)*(compact()?.24:.24)
  if(logo){let w=min(W*.84,440,(compact()?H*.38:9e9)*logo.width/logo.height),h=w*logo.height/logo.width;c.drawImage(logo,(W-w)/2,top-h/2,w,h)}
  else label('FORGE 風の開拓地',W/2,top,34,gold,'center')
  let subtitle=top+(compact()?74:min(W*.84,440)*.27+22)
  rect(W/2-156,subtitle-15,312,30,'#0d2436c8',15)
  label('切る・くっつける・熱する。何でも作れる世界',W/2,subtitle,14,paper,'center')
  let w=min(290,W-60),y=base()-(compact()?112:182)
  btn(resumed?'つづきから':'はじめる',(W-w)/2,y,w,56,()=>open_(''),true,18);btn('設定',(W-w)/2,y+66,w/2-4,40,()=>{back='title';open_('settings')});btn('遊び方',W/2+4,y+66,w/2-4,40,()=>{back='title';open_('help')})
 }
 const pages={goals,map,materials,removePlan,backup,pause,settings,help,book,confirm:confirm_,stock:stockPage,title}

 function frame(dt){
  time+=dt;hit=[];shake*=exp(-dt*6)
  let m=sim.mode
  if(!page){
   if(focus){
    let a=min(1,dt*14),me=sim.me
    me.yaw+=(focus.yaw-me.yaw)*a;me.pitch+=(focus.pitch-me.pitch)*a
    if(abs(me.yaw-focus.yaw)+abs(me.pitch-focus.pitch)<.001)focus=null
   }
   back=''
   let stick=held('joy')
   sim.step(dt,{up:keys.w||keys.up||max(0,-(stick?.dy||0)),down:keys.s||keys.down||max(0,stick?.dy||0),left:keys.a||keys.left||max(0,-(stick?.dx||0)),right:keys.d||keys.right||max(0,stick?.dx||0),run:keys.shift||stick?.run,jump:keys[' ']||held('jump')||jumpBuffer>0})
   jumpBuffer=max(0,jumpBuffer-dt)
   if((keys.swing||held('swing'))&&!sim.me.ride)sim.strike()
   if(sim.me.ride&&sim.me.speed>2&&!looking&&time-lookAt>1.6){let r=sim.me.ride,l=r.b.rb?.linvel();if(l&&hypot(l.x,l.z)>2.5){let a=Math.atan2(l.x,-l.z)-sim.me.yaw;a=Math.atan2(sin(a),cos(a));if(abs(a)<2.2)sim.me.yaw+=a*min(1,dt*1.8)}}
   if(time>saveAt){save();saveAt=time+5}
   if(sim.me.ground&&sim.me.speed>1&&!sim.me.ride){bob+=dt*sim.me.speed*1.7;if(floor(bob/PI)!==stepAt){stepAt=floor(bob/PI);audio?.play('step');if(sim.me.speed>5.5)view.event('run',{p:sim.me.p})}}
   if(sim.me.wet!==wasWet){wasWet=sim.me.wet;audio?.play('splash');view.event('splash',{p:[sim.me.p[0],.05,sim.me.p[2]]})}
   if((chirp-=dt)<0){let day=sim.daylight(),b=sim.land.biome(sim.me.p[0],sim.me.p[2]),low=sim.me.p[1]<sim.land.height(sim.me.p[0],sim.me.p[2])+40;chirp=day>.4?1.5+Math.random()*5:.5+Math.random()*.7;if(low&&(b===0||b===3))audio?.play(day>.4?'chirp':'cricket')}
  }
  let ghost=!page&&m.join?sim.pose():null,plan=!page&&sim.hand.b&&!m.join&&!sim.me.ride&&!sim.swing()?sim.plan(sim.aim()):null
  let eye=sim.eye(),yaw=sim.me.yaw,pitch=sim.me.pitch,lift=set.shake&&!page&&!sim.me.ride?sin(bob)*.028*min(1,sim.me.speed/4):0
  if(page==='title'){yaw=.35+sin(time*.05)*.25;pitch=.03;eye=[0,sim.land.height(0,4)+2.6,4]}
  if(!page||page==='title'||needsScene)needsScene=!!view.draw({eye:add(eye,[0,lift,0]),yaw:yaw+sin(time*61)*shake*.012,pitch:pitch+sin(time*53)*shake*.014,fov:fov()},page&&page!=='title'?0:dt,{realDt:dt,ghost,plan,planAt:sim.aim()?.at,play:page!=='title',budget:wait?6:1})
  wait=max(0,wait-dt)
  audio?.update({battle:!page&&(battleAt>time||(floor(time*2)!==floor((time-dt)*2)&&sim.life.mobs().some(b=>(b.mob!=='slime'||b.pieces[0].m===RED||b.pieces[0].m===GREEN)&&norm(sub(b.p,sim.me.p))<18)&&(battleAt=time+3)))?1:0,speed:page?0:sim.me.speed,engine:!page&&!!sim.me.ride,air:!page&&!!sim.me.ride&&sim.gear.ctl.fly})
  c.clearRect(0,0,W,H)
  if(page)pages[page]?.();else hud(ghost,plan)
  messages=messages.filter(e=>time<e.end)
  if(messages.length&&page!=='title'){
   let t=messages.at(-1).msg,from=0,to=W;if(!page&&compact()){from=inL+150;to=right()-150}
   let lines=wrap(t,min(330,to-from-40),13),w=max(...lines.map(l=>measureText(l,13)))+30,h=16+lines.length*18,y=page?base()-h-8:compact()?base()-h-56:H/2-120-h/2,mid=(from+to)/2
   rect(mid-w/2,y,w,h,'#0b2034ee',15,'#7be6d355');lines.forEach((l,i)=>label(l,mid,y+17+i*18,13,mint,'center',w-14))
  }
 }
 // ---- input. down/move/up take visible pixels
 let chirp=2,wasWet=false,battleAt=-1,lookAt=-9,looking=false
 function held(type){for(let p of touches.values())if(p.type===type)return p}
 function look(dx,dy,k){focus=null;lookAt=time;k*=(set.speed||1)/magnification;sim.me.yaw+=dx*k*(set.flipX?-1:1);sim.me.pitch=clip(sim.me.pitch+dy*k*(set.flipY?-1:1),-1.45,1.45)}
 function down(id,x,y){
  audio?.unlock();x/=fitK;y/=fitK
  let b=hit.slice().reverse().find(q=>x>=q.x&&x<q.x+q.w&&y>=q.y&&y<q.y+q.h)
  if(b&&typeof b.fn==='function'){if(page)messages=[];audio?.play('click');b.fn(x,y);return true}
  if(page)return true
  let type=b?.fn||'look';touches.set(id,{type,x,y,x0:x,y0:y,t:time,dx:0,dy:0})
  if(type==='swing'&&!sim.me.ride)sim.strike()
  if(type==='jump')jumpBuffer=.04
  if(type==='look'){
   looking=true;lookAt=time
   let a=held('look'),b=touches.get(id)
   if(a!==b){
    a.moved=b.moved=true
    if(!pinch)pinch={a,b,d:max(12,hypot(a.x-b.x,a.y-b.y)),start:magnification}
   }
  }
  if(type==='joy')move(id,x*fitK,y*fitK)
  return !!b
 }
 function move(id,x,y){
  x/=fitK;y/=fitK
  let p=touches.get(id);if(!p)return
  if(p.type==='joy'){
   let dx=(x-inL-82)/42,dy=(y-base()+86)/42,l=max(1,hypot(dx,dy));dx/=l;dy/=l
   let scale=clip((hypot(dx,dy)-.1)/.9,0,1)/max(.1,hypot(dx,dy))
   p.dx=dx*scale;p.dy=dy*scale;p.run=l>1.35
  }else if(p.type==='look'){
   if(pinch){
    p.x=x;p.y=y
    let {a,b,d,start}=pinch
    magnification=clip(start*hypot(a.x-b.x,a.y-b.y)/d,1,3)
    return
   }
   // The picture follows the finger.
   if(hypot(x-p.x0,y-p.y0)>7)p.moved=true
   if(p.moved)look(-(x-p.x),y-p.y,.0052)
  }
  p.x=x;p.y=y
 }
 function up(id,cancel=false){
  let p=touches.get(id);if(!p)return
  touches.delete(id)
  if(p.type==='look'){
   if(pinch&&(pinch.a===p||pinch.b===p))pinch=null
   looking=!!held('look');lookAt=time
   if(!cancel&&!p.moved&&time-p.t<.35&&!page&&host.touch&&!sim.hand.b&&!sim.me.ride)sim.grab(ray(p.x0,p.y0))
  }
 }
 function click(button){
  if(page||sim.me.ride)return
  if(button===2){sim.mode.join?sim.mode.join=false:sim.put();return}
  if(!sim.hand.b)sim.grab();else if(sim.mode.join)sim.join();else{keys.swing=1;sim.strike()}
 }
 function press(k,on){
  k=k.toLowerCase().replace('arrow','');keys[k]=on?1:0
  if(!on)return
  audio?.unlock()
  if(page==='title'){if(k==='enter')open_('');return}
  if(k==='escape')return open_(page?'':'pause')
  if(k==='b')return open_(page?'':'book')
  if(k==='m')return open_(page?'':'map')
  if(page)return
  let m=sim.mode
  if(k==='0')magnification=1
  if(k==='l'&&!sim.me.ride)focusGoal()
  if(k==='f'){if(sim.me.ride)sim.leave();else if(!sim.sit())sim.setting()}
  if(sim.me.ride){if(k==='r')sim.upright();return}
  if(k==='e'){if(sim.hand.b){m.join=!m.join;m.turn=qId}else sim.grab()}
  if(k==='q'){if(!sim.eat())sim.put(true)}
  if(k==='c')m.cut=1-m.cut
  if(k==='x')sim.detach()
  if(k==='z')sim.undo()
  if(k>='1'&&k<='4')sim.pocket(+k-1)
  if(k==='h')sim.regrip()
  if(m.join){if(k==='r')sim.turn('y');if(k==='t')sim.turn('x');if(k==='g')sim.turn('z');if(k==='v')m.snap=!m.snap}
 }
 resize(canvas.width,canvas.height)
 return {resize,frame,down,move,up,zoom,click,look,press,save,reset,sim:()=>sim,buttons:()=>hit,settings:()=>set,page:()=>page,open:open_,project,release:()=>{keys.swing=0}}
}

// ---- browser side
function backupData({meta,chunks}){
 let keys=Object.keys(chunks)
 return {forge:1,k:['meta',...keys.map(k=>'c:'+k)],v:[meta,...keys.map(k=>chunks[k])]}
}
function readBackup(d){
 const check=ok=>{if(!ok)throw Error('FORGE のセーブデータが不完全です')}
 check(d?.forge===1&&Array.isArray(d.k)&&Array.isArray(d.v)&&d.k.length===d.v.length&&new Set(d.k).size===d.k.length)
 let meta=d.v[d.k.indexOf('meta')],chunks={}
 const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)
 check(meta?.version===1&&Number.isInteger(meta.seed)&&vec(meta.p,3)&&Array.isArray(meta.book))
 function body(o){
  check(vec(o?.p,3)&&vec(o.q,4)&&Array.isArray(o.s)&&o.s.length&&Array.isArray(o.l))
  for(let p of o.s){
   check(Number.isInteger(p.m)&&matterList[p.m]&&Array.isArray(p.v)&&p.v.length%3===0&&p.v.every(Number.isFinite))
   check(Array.isArray(p.c)&&p.c.length>=4&&p.c.every(f=>Array.isArray(f)&&f.length>=4&&f.slice(1).every(i=>Number.isInteger(i)&&i>=0&&i*3<p.v.length)))
  }
  for(let e of o.l)check(vec(e,5)&&o.s[e[0]]&&o.s[e[1]])
 }
 if(meta.hand)body(meta.hand.s)
 for(let p of [...meta.book,...(meta.pouch||[])])if(p)body(p.s)
 d.k.forEach((key,j)=>{
  if(key==='meta')return
  let c=d.v[j]
  check(typeof key==='string'&&/^c:-?[0-9]+,-?[0-9]+$/.test(key)&&Array.isArray(c?.gone)&&Array.isArray(c.b))
  for(let o of c.b)body(o)
  chunks[key.slice(2)]=c
 })
 return structuredClone({meta,chunks})
}
function chestOpen(){
 // Everything is kept in IndexedDB: one record per changed chunk plus one for the player.
 return new Promise((yes,no)=>{let r=indexedDB.open('forge-sandbox',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error)})
}
const chestDo=(db,mode,fn)=>new Promise((yes,no)=>{let t=db.transaction('kv',mode),r=fn(t.objectStore('kv'));t.oncomplete=()=>yes(r?.result);t.onerror=t.onabort=()=>no(t.error)})
async function launchPlay(canvas){
 const make=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return c}
 const files=typeof assetFiles==='undefined'?[]:assetFiles,pictures={}
 for(let f of files)if(f.startsWith('logo')){let i=new Image();i.onload=()=>pictures.logo=i;i.src=assetData[f]||'assets/'+f}
 let stage=document.createElement('canvas');canvas.before(stage)
 stage.style.cssText='position:fixed;left:0;top:0;touch-action:none'
 canvas.style.cssText='position:fixed;left:0;top:0;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none'
 const note=(...lines)=>{
  canvas.width=innerWidth;canvas.height=innerHeight;canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px'
  let c=canvas.getContext('2d');c.fillStyle='#fff';c.font='15px system-ui';c.textAlign='center';lines.forEach((t,i)=>c.fillText(t,innerWidth/2,innerHeight/2+i*26-12,innerWidth-20))
 }
 note('読み込み中…')
 let view
 if(!new URLSearchParams(location.search).has('software')){
  try{view=sceneView(stage,{files,base:'assets/'})}
  catch(e){console.warn('WebGL unavailable, using software view',e)}
 }
 if(!view){
  let fresh=document.createElement('canvas');fresh.style.cssText=stage.style.cssText
  stage.replaceWith(fresh);stage=fresh;view=softwareView(stage)
 }
 try{await RAPIER.init()}catch(e){console.log(e);return note('物理演算を開始できませんでした。','ブラウザを最新版にするか、再読み込みしてください。')}
 let db=null,saved=null,kept={}
 try{
  db=await chestOpen()
  let [k,v]=await Promise.all([chestDo(db,'readonly',s=>s.getAllKeys()),chestDo(db,'readonly',s=>s.getAll())])
  saved={chunks:{}};k.forEach((x,i)=>{if(x==='meta')saved.meta=v[i];else saved.chunks[x.slice(2)]=v[i]})
  if(!saved.meta)saved=null
 }catch(e){db=null;console.log(e)}
 try{kept=JSON.parse(localStorage.getItem('forge-sandbox-settings')||'{}')}catch{}
 const audio=soundKit(),locked=()=>document.pointerLockElement===canvas
 const host={view,audio,title:true,canvas:make,dpr:devicePixelRatio,saved,settings:kept,seed:Math.floor(Math.random()*1e6)+1,locked,
  touch:matchMedia('(pointer: coarse)').matches||innerWidth<700||location.search.includes('touch=1'),
  picture:n=>pictures[n],unlock:()=>{if(locked())document.exitPointerLock()},
  keep:s=>{try{localStorage.setItem('forge-sandbox-settings',JSON.stringify(s))}catch{}},
  save:p=>db?chestDo(db,'readwrite',s=>{for(let k in p.chunks)s.put(p.chunks[k],'c:'+k);s.put(p.meta,'meta')}):Promise.reject(),
  async exportSave(snapshot){
   let url=URL.createObjectURL(new Blob([JSON.stringify(backupData(snapshot))],{type:'application/json'})),a=document.createElement('a')
   a.href=url;a.download='forge-save.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),20000)
  },
  importSave:()=>new Promise((yes,no)=>{
   let f=document.createElement('input');f.type='file';f.accept='.json,application/json'
   f.onchange=async()=>{try{
    let d=JSON.parse(await f.files[0].text()),t=readBackup(d)
    if(!db)throw Error('保存先を開けません')
    let test=sandbox(RAPIER,{saved:t})
    test.physics.free()
    let prior=host.save
    host.save=()=>Promise.resolve()
    try{await chestDo(db,'readwrite',s=>{s.clear();d.k.forEach((x,j)=>s.put(d.v[j],x))})}
    catch(e){host.save=prior;throw e}
    location.reload();yes()
   }catch(e){no(Error(e.message.startsWith('FORGE')?e.message:'ファイルを読み込めませんでした'))}}
   f.click()
  }),
  wipe:()=>db&&chestDo(db,'readwrite',s=>s.clear()).catch(()=>{}),bench:()=>location.search='bench=1'}
 let app
 try{app=play(canvas,host,RAPIER)}
 catch(e){
  // A damaged save must not lock the player out; it is left in place and a fresh world is shown.
  console.log(e);host.saved=null;host.save=()=>Promise.reject();app=play(canvas,host,RAPIER)
 }
 let last=performance.now()
 fitScreen([stage,canvas],(w,h,inset)=>app.resize(w,h,inset))
 canvas.onpointerdown=e=>{
  e.preventDefault()
  if(locked())return app.click(e.button)
  try{canvas.setPointerCapture(e.pointerId)}catch{}
  let used=app.down(e.pointerId,e.clientX,e.clientY)
  if(e.pointerType==='mouse'&&!host.touch&&!used&&!app.page())try{canvas.requestPointerLock()?.catch?.(()=>{})}catch{}
 }
 canvas.onpointermove=e=>{if(locked())app.look(e.movementX,-e.movementY,.0024);else app.move(e.pointerId,e.clientX,e.clientY)}
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(e.pointerType==='mouse')app.release()
  app.up(e.pointerId,e.type!=='pointerup')
 }
 canvas.onwheel=e=>{if(!app.page()&&!e.ctrlKey){e.preventDefault();app.zoom(exp(-clip(e.deltaY*(e.deltaMode?16:1),-200,200)*.002))}}
 // The browser itself takes Escape to free the mouse; show the menu then.
 document.addEventListener('pointerlockchange',()=>{if(!locked()&&!app.page()){app.reset();app.open('pause')}})
 canvas.oncontextmenu=e=>e.preventDefault()
 const keyName=e=>/^Key[A-Z]$/.test(e.code)?e.code.slice(3):e.code==='Space'?' ':e.code.startsWith('Shift')?'shift':e.key
 window.onkeydown=e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(!e.repeat)app.press(keyName(e),true);if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()}
 window.onkeyup=e=>app.press(keyName(e),false)
 window.onblur=()=>{app.reset();app.save()}
 window.onpagehide=()=>app.save()
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(!app.page())app.open('pause');else app.save();app.reset();audio.suspend()}else{last=performance.now();audio.unlock()}})
 function update(t){
  let page=app.page()
  if(!page||t-last>=(page==='title'?32:65)){
   app.frame(min(.1,max(0,(t-last)/1000)));last=t
  }
  requestAnimationFrame(update)
 }
 requestAnimationFrame(update)
}
