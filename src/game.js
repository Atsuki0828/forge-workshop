const toolsJP=['材料','加工','熱処理','接合','回路','コード','試験','設計']
const ops=['切断','穴あけ','曲げ','切削','研削','鍛造','鋳造','ねじ切り','3Dプリント']
const joins=['アーク','MIG','TIG','はんだ','ろう付け','接着','ボルト','リベット','嵌め合い','ばね','軸受','関節','歯車']
const guides=[
 ['鋼板のフレーム','「材料」で320×81×12の軟鋼を追加し、最初の板を撤去。','加工点Z=0、方向90°で切断。基準Zを #01 は−59.5、#02 は59.5。','方向0°で各材のX=110を8°曲げる。横材は120×40×12を2本。','横材を右へ90°回転。基準Z=0、Xは−140と140に配置。','両横材に縦材2本をTIG接合。接合長5、電流10、送り20。','1000 Nで試験。戻して電流を80 Aにしたフレームとも比べる。'],
 ['刃先の熱処理','「材料」で炭素鋼 1045、寸法 260 × 30 × 8 を追加。','「熱処理」で先端を900℃へ。「加工」で位置60を鍛造。','熱処理に戻り、先端が800℃以上のうちに焼入れ。','硬さの上昇を確認。350℃で焼戻し、硬さを比べる。'],
 ['LED と過電流','「回路」で＋と−に同じ番号を使うと同じ導線に接続。','電池 1→0、スイッチ 1→2、抵抗 2→3、LED 3→0 を配置。','通電しLEDを選んで13mA付近を確認。スイッチを開閉。','停止し抵抗を撤去。LEDの＋を2に変更して再通電。','焼損したら「戻す」で操作を取り消せる。'],
 ['モーター制御','「回路」で電池とAVRを追加。どちらも＋1、−0。','同じ電源にモーター（信号3）、サーボ（信号4）を追加。','「コード」で pwm(3, 150); と servo(4, 200); を入力。','書込み、通電し「回路」で回転数と角度を読む。'],
 ['工房を FPV 走行','最初の板に穴をあけてシャシーに。部品は同じ板に載せる。','回路に電池・AVR・無線・カメラ・液晶を各＋1、−0で追加。','モーター（信号3）とサーボ（信号4）を同じ電源に追加。','コードに pwm(3,radio(0)); と servo(4,radio(1)); を書込み。','「試験」で車軸X=80に駆動軸、−80に操舵軸を追加。','走行開始。↑前進、↓後退、← →旋回。1 m走り映像を確認。Escで帰還。']
]
function game(canvas,host){
 const ctx=canvas.getContext('2d'),compact=!!host.touch
 let entries=null,W=host.size?.[0]||canvas.width,H=host.size?.[1]||canvas.height,ui=host.size?.[2]||1
 let L,R,top,bottom,vw,vh,image,g,quality=0,live=0,slow=0,busy=0,still=0
 const sceneCtx=host.surface?.getContext('2d')||ctx,targets=new Map()
 let w=scene(),selected=0,tab=1,op=0,jt=1,mat=0,kind=0,el=0,snap=5,playing=false,rolling=false,walk=false,help=false,lesson=0,challenge=false
 let follow=true,experiments={},originalBench=null,grab=false,detail=false,redo=[],hold=null,quiet=false,guides2=[],lastFace=''
 let fixtureState,workCache,bodyBuffer,workState,fpvMode=false,benchmark=null,guideStep=1,guideOpen=false,displayed,simRemainder=0,ruler=null
 let A=.43,B=.68,D=680,target=[0,4,0],walkPos=[0,740,1350],mx=-1,my=-1,drag=null,hit=[],undo=[],cache,base,fpv,toast='',timer=0,cam,now=0,cool=0,clock=0,frames=0,fps='—',markId=''
 const defaults={rise:0,len:320,wide:150,high:12,x:45,z:0,angle:0,tilt:0,r:12,deep:6,deg:30,joule:80,temp:900,back:350,other:2,length:20,amps:60,speed:12,diameter:5,stress:40,a:1,b:0,c:0,value:5,N:500,probe:1,ref:0,slot:1,step:1,axleX:80}
 let obj={...defaults}
 // The scene may use fewer or more pixels than the controls. Everything outside
 // the rasteriser works in control coordinates.
 const view={
  project:q=>{let a=g.project(q);return [a[0]*vw/g.W,a[1]*vh/g.H,a[2]]},
  ray:(x,y,h)=>g.ray(x*g.W/vw,y*g.H/vh,h),
  pick:(x,y)=>x<0||y<0||x>=vw||y>=vh?null:g.pick(x*g.W/vw,y*g.H/vh),
  eye:()=>g.eye(),
  id:(x,y)=>x<0||y<0||x>=vw||y>=vh?-1:g.ids[Math.floor(y*g.H/vh)*g.W+Math.floor(x*g.W/vw)]-1,
  lens:()=>vh/(2*Math.tan(24*rad))/(compact?max(1,vh/vw):1)
 }
 function layout(){
  L=compact?0:90;R=compact?W:W-304;top=compact?0:66;bottom=compact?H:H-54;vw=R-L;vh=bottom-top
  targets.clear();quality=0;setQuality(fullQuality())
 }
 function fullQuality(){return host.surface?min(max(1,ui),sqrt((compact?1.1e6:1.7e6)/(vw*vh))):1}
 function setQuality(q){
  if(q===quality)return
  quality=q
  let a=host.surface?max(1,round(vw*q)):vw,b=host.surface?max(1,round(vh*q)):vh,key=a+'x'+b,t=targets.get(key)
  if(!t){
   if(targets.size>1)targets.delete(targets.keys().next().value)
   let img=sceneCtx.createImageData(a,b)
   t={img,g:raster(a,b,new Uint32Array(img.data.buffer))};targets.set(key,t)
  }
  image=t.img;g=t.g;base=t.base;bodyBuffer=t.body;cache=workCache=fixtureState=null
  if(host.surface){host.surface.width=a;host.surface.height=b;host.place?.(L,top,vw,vh)}
 }
 ctx.setTransform(ui,0,0,ui,0,0);layout()
 const key={},pal={body:'#151d26',panel:'#1c2731',edge:'#344450',muted:'#a0b3bd',text:'#ecf3f6',hot:'#ff964c',teal:'#67dec8',dim:'#253441'}
 const {body,panel,edge,muted,hot,teal,dim}=pal
 const part=()=>w.parts[selected],dev=()=>w.elec[el],name=i=>'#'+String(i+1).padStart(2,'0'),fmt=(n,k=1)=>Number(n).toFixed(k)
 function openLab(){
  if(!originalBench)originalBench={w,selected,el,undo,obj,tab,op,mat,kind,jt}
  w=scene();undo=[];redo=[];playing=rolling=false;el=selected=kind=mat=op=0;jt=1
  obj={...defaults}
  focus();ruler=null;guideStep=1;experiments={};follow=guideOpen=true;help=false
  tab=guidance(w,lesson,selected,false,false).tab
 }
 function leaveLab(){
  if(originalBench){
   ;({w,selected,el,undo,obj,tab,op,mat,kind,jt}=originalBench)
   originalBench=null;playing=rolling=false;focus()
  }
  help=challenge=guideOpen=false;experiments={};ruler=null;redo=[]
 }
 function trial(){
  let r=stressTest(w,selected,obj.N)
  let welds=w.links.filter(j=>j.Jmm)
  if(welds.length>=4&&w.parts.some(p=>p.history.includes('曲げ'))&&w.parts.some(p=>p.history.includes('切断'))){
   let energy=welds.reduce((sum,j)=>sum+j.Jmm,0)
   if(r.broken)experiments.weakFrame={energy,F:r.F,limit:r.limit}
   let prev=experiments.weakFrame
   if(!r.broken&&prev&&prev.F===r.F&&prev.energy<energy&&prev.limit<r.limit)experiments.strongFrame=true
  }
 }
 function info(s){toast=s;timer=3.4}
 function checkpoint(){if(quiet)return;undo.push([snapshot(w),selected,el]);if(undo.length>35)undo.shift();redo=[]}
 function travel(from,to,none,done){
  if(!from.length)return info(none)
  to.push([snapshot(w),selected,el])
  let [s,i,j]=from.pop();w=s;selected=i;el=j;rolling=playing=false;drag=null;info(done)
 }
 function back(){travel(undo,redo,'元に戻す操作はありません','1つ戻しました')}
 function forward(){travel(redo,undo,'やり直す操作はありません','やり直しました')}
 function act(fn,msg){
  checkpoint()
  try{fn();info(typeof msg==='function'?msg():msg||'更新しました')}
  catch(e){if(!quiet&&undo.length){[w,selected,el]=undo.pop();rolling=playing=false}info(e.message)}
 }
 function focus(){if(rolling)playing=false;walk=rolling=false;target=worldPoint(part(),stats(part()).mid);D=max(170,max(...stats(part()).size)*2.1);A=.43;B=.68}
 function choose(i){selected=(i+w.parts.length)%w.parts.length;obj.other=(selected+1)%w.parts.length+1
  let b=stats(part());obj.x=+b.mid[0].toFixed(3);obj.z=+b.mid[2].toFixed(3);obj.rise=0;settleTilt()
 }
 function settleTilt(){if(abs(obj.tilt)>=45)obj.angle=0;obj.tilt=0;lastFace=''}
 function chooseOp(i){if(i!==op){op=i;obj.rise=obj.angle=0;settleTilt()}}
 function process(){
  let p=part()
  if(p.broken)throw Error('破断した部材です')
  if(op===0){
   let {normal,h}=toolPose(p,0,obj),q=dividePart(w,selected,normal,h,KERF)
   for(let v of [p,q])if(stats(v).V<.01)throw Error('加工範囲を調整してください')
   q.pos=add(p.pos,mul(rot(normal,p.a),1));q.pos[1]=p.pos[1]
   p.history.push(ops[op]);q.history.push(ops[op])
   choose(selected);obj.other=w.parts.length
   return
  }
  operate(p,op,obj)
  p.history.push(ops[op])
  if(op===4)choose(selected)
 }
 function perform(){act(process,op===0?()=>'#'+(selected+1)+' と #'+w.parts.length+' に切り分けました':ops[op]+'しました')}
 function planBond(){
  let a=selected,b=obj.other-1,p=w.parts[a],q=w.parts[b]
  if(!q||a===b)throw Error('別の相手部材を選んでください')
  let j=connection(joins[jt],p,q,obj)
  const A=placedBounds(p),B=placedBounds(q)
  let gap=O.map((_,i)=>max(0,A.lo[i]-B.hi[i],B.lo[i]-A.hi[i]))
  if(norm(gap)>max(j.width||0,obj.diameter,2)&&jt<9)throw Error('部材を近づけてください')
  j.anchor=O.map((_,i)=>(max(A.lo[i],B.lo[i])+min(A.hi[i],B.hi[i]))/2)
  j.a=a;j.b=b;j.angle=0;j.omega=0;j.rest=norm(sub(A.mid,B.mid));j.k=obj.stress
  if(jt<3)fitWeld(p,q,j)
  return j
 }
 function bond(){
  let j=planBond(),p=w.parts[j.a],q=w.parts[j.b]
  if(jt<3){
   for(let q of [p,w.parts[j.b]]){
    addHeat(q,nearestThermalCell(q,j.anchor),j.Jmm*j.length/2)
   }
  }
  jointSetup(w,j);w.links.push(j)
 }
 function snug(){act(()=>{let k=obj.other-1;if(!w.parts[k]||k===selected)throw Error('別の相手部材を選んでください');let set=rigidIsland(w,selected);if(set.has(k))throw Error('すでに接合されています');displace(w,set,flushOffset(w,selected,k))},'ぴったり寄せました')}
 function setKind(i){
  kind=i;let t=Object.keys(devices)[i]
  obj.value=devices[t][0];obj.c=t==='モーター'?3:t==='サーボ'?4:0
 }
 function chooseDev(i){
  if(!w.elec.length)return
  el=(i+w.elec.length)%w.elec.length
  let d=dev();setKind(Object.keys(devices).indexOf(d.type))
  for(let field of ['a','b','c','value'])obj[field]=d[field]
 }
 function run(){
  playing=!playing
  if(playing)checkpoint()
  else rolling=false
 }
 function stroke(x,y,X,Y,c,width=1){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke()
 }
 function rect(x,y,w,h,color,r=0){
  if(entries)return
  ctx.fillStyle=color
  if(r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
  else ctx.fillRect(x,y,w,h)
 }
 function txt(t,x,y,size=14,color=pal.text,align='left',bold=false,width=2000,mono=false){
  if(entries){entries.push({t,y,color});return}
  ctx.font=(bold?'bold ':'')+size+'px '+(mono?'monospace':'"Noto Sans CJK JP","Yu Gothic",sans-serif')
  ctx.textBaseline='middle';ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(String(t),x,y,width)
 }
 function button(t,x,y,w,h,fn,active=false,size=14,rep=false){
  if(entries){entries.push({t:String(t).replace(/  +(Enter|V)$/,''),y:y+h/2,w,fn,active,rep});return}
  let over=mx>=x&&mx<x+w&&my>=y&&my<y+h
  rect(x,y,w,h,active?hot:over?'#435361':dim,5)
  txt(t,x+w/2,y+h/2,size,active?'#18212b':pal.text,'center',active,w-5)
  hit.push({x,y,w,h,fn,t,rep})
 }
 function repeat(fn,first=false){quiet=!first;try{fn()}finally{quiet=false}}
 function field(o,k,label,step=1,low=-1000,high=1000,y=0,x=R+16,width=272){
  const pose=o===part().pos
  function change(val){
   val=+clip(val,low,high).toFixed(4)
   if(pose){
    let d=O.slice();d[Number(k)]=val-o[k]
    act(()=>displace(w,rigidIsland(w,selected),d))
   }else if(o===turn)act(()=>spin(w,selected,(val-o[k])*rad))
   else{if(o===w)checkpoint();o[k]=val}
  }
  let edit=()=>host.ask(label,o[k],val=>{
   if(val!==''&&Number.isFinite(+val))change(+val)
  })
  txt(label,x,y+13,13,muted,'left',false,width-136)
  let b=x+width-131
  button('−',b,y,27,26,()=>change(o[k]-step),false,14,true)
  button(+o[k].toFixed(3),b+30,y,71,26,edit,false,13)
  button('+',b+104,y,27,26,()=>change(o[k]+step),false,14,true)
 }
 const turn={get deg(){return +(part().a/rad).toFixed(3)}}
 function menu(){
  let x=R+16,y=top+15,p=part(),s=stats(p),m=materials[p.mat]
  const row=(t,fn,active=false)=>{button(t,x,y,272,32,fn,active);y+=38}
  const title=t=>{txt(t,x,y+10,14,teal,'left',true);y+=28}
  const text=(t,c=muted)=>{txt(t,x,y+9,13,c,'left',false,271);y+=21}
  const pair=(a,b,fa,fb)=>{button(a,x,y,133,30,fa);button(b,x+139,y,133,30,fb);y+=36}
  const fieldAt=(k,t,d,a,b,o=obj)=>{field(o,k,t,d,a,b,y);y+=30}
  const grid=(arr,index,fn,cols=3)=>{
   let wid=276/cols
   arr.forEach((t,i)=>button(t,x+i%cols*wid,y+Math.floor(i/cols)*30,wid-4,26,()=>fn(i),i===index,12))
   y+=Math.ceil(arr.length/cols)*30+5
  }
  title(toolsJP[tab]+'  /  '+name(selected)+'   '+m.name)
  switch(tab){
   case 0:
    grid(materials.map(m=>m.name),mat,i=>mat=i,2)
    let M=materials[mat]
    text(M.rho+' kg/m³    '+M.E+' GPa    '+M.H+' '+M.scale)
    text('引張 '+M.uts+' MPa    融点 '+(M.mp||'—')+' ℃')
    fieldAt('len','長さ X  mm',10,2,800);fieldAt('wide','幅 Z  mm',5,2,500);fieldAt('high','厚さ Y  mm',1,1,200)
    row('＋   作業台に追加',()=>act(()=>{w.parts.push(stock(mat,obj.len,obj.high,obj.wide,freeSpot(w,obj.len,obj.wide)));choose(w.parts.length-1)}),true)
    text('空いている場所に置かれます')
    pair('複製','撤去',duplicate,removePart)
    break
   case 1:
    grid(ops,op,chooseOp)
    if(isLine(op)){
     let wide=s.size[0]>=s.size[2]?0:90
     pair('線を短手に','線を長手に',()=>{obj.angle=wide},()=>{obj.angle=90-wide})
     pair('中央に合わせる',op===0?'傾きを 0 に':'反対側にする',center,()=>{if(op===0){obj.tilt=0;obj.rise=0}else{obj.angle=obj.angle>0?obj.angle-180:obj.angle+180;obj.tilt=-obj.tilt}})
    }else if(op!==6)pair('中央に合わせる','まっすぐにする',center,()=>{obj.rise=0;settleTilt();if(op===8)obj.angle=0})
    if(op!==6){fieldAt('x','加工点 X  mm',snap||.1);fieldAt('z','加工点 Z  mm',snap||.1)}
    if(isLine(op)||op===8)fieldAt('angle','方向  °',5,-180,180)
    if(isRound(op))fieldAt('r','半径  mm',.5,.5,100)
    if(op===2)fieldAt('deg','曲げ角  °',5,-150,150)
    if(op===5)fieldAt('joule','打撃仕事  J',10,1,5000)
    if(op===7)fieldAt('step','ピッチ  mm',.25,.5,10)
    if(op===6||op===8){fieldAt('len','長さ  mm',5,2,600);fieldAt('wide','幅  mm',5,2,500)}
    if(op===3||op===8)fieldAt('deep','深さ・積層厚  mm',.5,.2,200)
    if([0,1,3,4,7,8].includes(op)){
     row(detail?'傾き・高さの数値 ▲':'傾き・高さの数値 ▼',()=>detail=!detail)
     if(detail){
      if(isRound(op))fieldAt('angle','方向  °',5,-180,180)
      if(op===0||op===4||op===3||op===8||abs(obj.tilt)>=45)fieldAt('rise',[3,8].includes(op)&&abs(obj.tilt)<45?'上面から Y  mm':'中央から Y  mm',.5,-800,800)
      if(op!==8)fieldAt('tilt','傾斜  °',5,-90,90)
     }
    }
    row(ops[op]+'する  Enter',perform,true)
    title('寸法と位置')
    text(s.size.map(a=>fmt(a)).join(' × ')+' mm   ( X / Y / Z )',pal.text)
    text('重心  '+s.com.map(a=>fmt(a)).join(' , ')+' mm')
    fieldAt('deg','回転  °',5,-720,720,turn)
    fieldAt('0','基準 X  mm',snap||.1,-1000,1000,p.pos)
    fieldAt('2','基準 Z  mm',snap||.1,-1000,1000,p.pos)
    pair('左へ 90°','右へ 90°',()=>act(()=>spin(w,selected,-PI/2)),()=>act(()=>spin(w,selected,PI/2)))
    break
   case 2:
    text('先端温度  '+fmt(p.T.at(-1))+' ℃    '+fmt(p.hard.at(-1))+' '+m.scale,hot)
    for(let i=0;i<16;i++)rect(x+i*17,y,15,25,'hsl('+clip(205-p.T[i]*.23,0,205)+',72%,55%)')
    y+=35;fieldAt('temp','炉温  ℃',50,20,2000)
    pair('全体を加熱','先端を加熱',()=>act(()=>heat(p,obj.temp)),()=>act(()=>heat(p,obj.temp,11)))
    row('水冷・焼入れ',()=>act(()=>{quench(p);p.history.push('焼入れ')}),true)
    row('油冷・焼入れ',()=>act(()=>{quench(p,'oil');p.history.push('焼入れ')}))
    if(p.cooling){
     text((p.medium==='oil'?'油冷':'水冷')+'  先端冷却速度 '+fmt(p.cooling.at(-1))+' ℃/s',teal)
     text('先端 '+fmt(p.hard.at(-1))+' HB    根元 '+fmt(p.hard[0])+' HB')
    }
    fieldAt('back','焼戻し  ℃',25,150,700)
    row('焼戻し',()=>act(()=>{temper(p,obj.back);p.history.push('焼戻し')}))
    row('空冷を30秒進める',()=>act(()=>{for(let i=0;i<30;i++)thermalWorld(w,1)}))
    text('蓄熱量 '+fmt(storedHeat(p)/1000)+' kJ  /  前回加熱 '+fmt((p.lastHeat||0)/1000)+' kJ')
    if(m.mp)text('平均液相率 '+fmt(100*(p.liquid||[]).reduce((a,b)=>a+b,0)/p.T.length)+' %    融点 '+m.mp+'℃')
    if(p.mat===1)text('硬さは推定上限。焼戻しの資料範囲 200〜500℃。')
    text('熱ひずみ '+fmt((strainScale(p)-1)*100,3)+' %')
    text('炉は設定温度に達するまで時間を省略。')
    if(p.mat<2)text('酸化膜  先端 '+fmt(sqrt(p.oxide2?.at(-1)||0),2)+' µm    空気中 600〜1300℃',teal)
    else text('金属は融点に達したら鋳造できます。')
    break
   case 3:
    grid(joins,jt,i=>jt=i)
    fieldAt('other','接合相手  #',1,1,w.parts.length)
    fieldAt('length','接合長  mm',1,1,300)
    if(jt<3){fieldAt('amps','電流  A',5,1,300);fieldAt('speed','送り  mm/s',1,1,100);fieldAt('tilt','姿勢  °',5,-90,90)}
    else{fieldAt('diameter','径・幅  mm',1,1,100);fieldAt('stress',jt>=9?'剛性・比率':'界面強度  MPa',1,.1,1000)}
    row('相手にぴったり寄せる',snug)
    row('接合する',()=>act(bond,'接合しました'),true)
    let j=w.links.at(-1)
    if(j){text(j.type+'   '+name(j.a)+' → '+name(j.b)+'    '+fmt(j.limit)+' N',j.broken?hot:teal);text('実長 '+fmt(j.length)+'   幅 '+fmt(j.width)+'   深さ '+fmt(j.depth)+' mm')
      if(j.direction)text('すき間 '+fmt(j.gap,2)+' mm   入熱 '+fmt(j.Jmm)+' J/mm')
      text('荷重 '+fmt(j.force||0)+' N    回転 '+fmt((j.omega||0)*30/PI)+' rpm')
      row('最後の接合を外す',()=>act(()=>w.links.pop()))}
    break
   case 4:circuitMenu(grid,fieldAt,row,pair,text,title);break
   case 5:
    text('AVR 8 bit   /   周期実行   '+w.rom.length+' words')
    rect(x,y,272,122,'#0c151e',5)
    w.code.split('\n').slice(0,6).forEach((ln,i)=>txt((i+1)+'  '+ln,x+10,y+13+19*i,13,teal,'left',false,251,true));y+=130
    row('エディタを開く',()=>host.edit(w.code,t=>act(()=>w.code=t,'ソースを更新しました')))
    row('コンパイルして書込み',()=>act(()=>{w.rom=compile(w.code);w.program=w.code;w.io=[]},'書込み完了'),true)
    text('pwm(3,150);    servo(4,200);')
    text('gpio(2,255);    let x = adc(0);')
    text('radio(0) 前進  /  radio(1) 操舵')
    text('uart(0,42);   i2c(0,8);   spi(0,2);')
    text('8bit  +  −  &  |  ^   入出力は0〜255')
    text('if (adc(0) > 128) gpio(2,1);')
    text('PWM 3   '+(w.io[3]||0)+'     SERVO 4   '+(w.io[4]||0),teal)
    text('UART / I²C / SPI   '+[24,25,26].map(i=>w.io[i]||0).join(' / '))
    text('各バスの0番を回路に追加すると、信号の')
    text('節点電圧を8bitで読み、送受信できます。')
    break
   case 6:
    fieldAt('N','端部荷重  N',100,0,1e7)
    row('荷重試験',()=>act(trial,'試験終了'),true)
    if(w.lastTest){let r=w.lastTest;text((r.broken?'破断':'保持')+'    限界 '+fmt(r.limit)+' N',r.broken?hot:teal);text('線形たわみ  '+fmt(r.deflection,3)+' mm')}
    title('無線走行  /  シャシー #01')
    fieldAt('friction','摩擦係数',.05,0,2,w);fieldAt('gear','減速比',1,1,30,w);fieldAt('radius','車輪半径 mm',5,10,100,w)
    fieldAt('channel','無線 ch',1,1,99,w);fieldAt('latency','遅延 ms',10,0,500,w)
    fieldAt('axleX','車軸 X  mm',5,-500,500)
    pair('＋ 駆動軸','＋ 操舵軸',()=>act(()=>axle(w,selected,obj.axleX,'駆動')),()=>act(()=>axle(w,selected,obj.axleX,'操舵')))
    row(rolling?'作業台に戻る':'走行開始   ↑ ← →',()=>{checkpoint();rolling=!rolling;walk=false;playing=rolling},true)
    text('走行距離 '+fmt(w.car.travel,2)+' m   '+fmt(w.car.v,2)+' m/s')
    row('車体をスタート位置へ',()=>{w.car=scene().car})
    if(w.axles.length)row('車軸 '+w.axles.length+' 本  /  最後の軸を外す',()=>act(()=>w.axles.pop()))
    text('受信 '+w.frames+' 枚   '+fmt((w.video.delay||0)*1000)+' ms')
    if(rolling)row(fpvMode?'追走視点に戻る  V':'液晶で操縦  V',()=>fpvMode=!fpvMode)
    break
   case 7:
    fieldAt('slot','設計スロット',1,1,9)
    row('設計を保存',()=>{host.save('w'+obj.slot,serialize(w));info('設計を保存しました')},true)
    row('設計を読み込む',()=>act(()=>{w=restore(host.load('w'+obj.slot));choose(0);el=0;playing=rolling=false;focus()}))
    row('接合した一式を部品登録',()=>{host.save('p'+obj.slot,JSON.stringify(moduleOf(w,selected)));info('部品を登録しました')})
    row('登録した部品を追加',()=>act(()=>{let a=JSON.parse(host.load('p'+obj.slot));choose(appendModule(w,a,[0,0,100]))}))
    pair('複製','撤去',duplicate,removePart)
    if(host.goWild)row('冒険に戻る',host.goWild)
    row('新しい作業台',()=>act(()=>{w=scene();selected=el=0;rolling=playing=false;focus()}))
    title('操作')
    text('左ドラッグ  回転 / 右ドラッグ  平行移動')
    text('ホイール  拡大 / G  部材の移動 / F  中央')
    text('WASD 歩く / 矢印 微動 / Space 通電')
    text('Ctrl+Z 戻す / Ctrl+Y やり直し / Ctrl+S 保存')
    text('F8  10秒間の描画速度を記録')
    break
  }
 }

 function center(){let b=stats(part());obj.x=+b.mid[0].toFixed(3);obj.z=+b.mid[2].toFixed(3);if(isLine(op))obj.rise=0}
 function duplicate(){act(()=>choose(appendModule(w,moduleOf(w,selected),sub(freeSpot(w,...(({lo,hi})=>[hi[0]-lo[0],hi[2]-lo[2]])(footprint(part()))),(({lo,hi})=>[(lo[0]+hi[0])/2,0,(lo[2]+hi[2])/2])(footprint(part()))))))}
 function removePart(){act(()=>{
  if(w.parts.length===1)throw Error('最後の部材は撤去できません')
  w.parts.splice(selected,1)
  w.axles=w.axles.filter(a=>a.part!==selected)
  for(let a of w.axles)if(a.part>selected)a.part--
  w.links=w.links.filter(j=>j.a!==selected&&j.b!==selected)
  for(let j of w.links){if(j.a>selected)j.a--;if(j.b>selected)j.b--}
  w.elec=w.elec.filter(d=>d.mount!==selected)
  for(let d of w.elec)if(d.mount>selected)d.mount--
  el=0;choose(0)
 })}
 function circuitMenu(grid,fieldAt,row,pair,text,title){
  let types=Object.keys(devices),t=types[kind],d=dev()
  grid(types,kind,setKind,4)
  fieldAt('a',t==='NPN'?'コレクタ':'＋ 節点',1,0,63)
  fieldAt('b',t==='NPN'?'エミッタ':'− 節点',1,0,63)
  if(['モーター','サーボ','NPN','GPIO','I2C','SPI','UART'].includes(t))fieldAt('c',t==='NPN'?'ベース':['UART','SPI','I2C'].includes(t)?'入力節点':'信号ポート',1,0,15)
  fieldAt('value',devices[t][1],1,t==='スイッチ'?0:.01,1e6)
  pair('＋ 配置','選択を更新',()=>act(()=>{
   mount(w,component(t,obj.a,obj.b,obj.c,obj.value),selected);el=w.elec.length-1
  }),()=>act(()=>{if(d&&d.type===t)Object.assign(d,{a:obj.a,b:obj.b,c:obj.c,value:obj.value});else throw Error('同じ種類を選択してください')}))
  if(d){
   if(d.type==='NPN')text('ベース '+fmt((d.Ib||0)*1000,3)+' mA    β '+fmt(d.value,0),teal)
   if(d.transfers)text('受信 '+d.data+'    送信 '+d.rx+'    '+d.transfers+' 回',teal)
   pair('‹  前の素子','次の素子  ›',()=>chooseDev(el-1),()=>chooseDev(el+1))
   text((el+1)+'/'+w.elec.length+'   '+d.type+'   '+d.a+' → '+d.b+'    '+(d.burn?'焼損':fmt(d.T)+' ℃'),d.burn?hot:teal)
   text(fmt(d.U,3)+' V    '+fmt(d.I*1000,2)+' mA   '+(d.type==='モーター'?fmt(d.omega*30/PI)+' rpm':d.type==='サーボ'?fmt(d.angle)+'°':''))
   pair(d.type==='スイッチ'?(d.value?'開く':'閉じる'):'端子を反転','素子を撤去',()=>act(()=>{if(d.type==='スイッチ')d.value=1-d.value;else [d.a,d.b]=[d.b,d.a];chooseDev(el)}),()=>act(()=>{w.elec.splice(el,1);el=0;chooseDev(el)}))
  }
  fieldAt('probe','テスター ＋',1,0,63);fieldAt('ref','テスター −',1,0,63)
 }
 // Clickable dimension. Coordinates are relative to the scene.
 function tag(t,x,y,color,fn){
  let size=compact?13:12;ctx.font='bold '+size+'px "Noto Sans CJK JP","Yu Gothic",sans-serif'
  let wide=ctx.measureText(t).width+16,h=compact?28:22
  x=clip(L+x,L+wide/2+4,R-wide/2-4);y=clip(top+y,top+h/2+4,bottom-h/2-4)
  rect(x-wide/2,y-h/2,wide,h,'#101a24e8',5)
  if(fn){ctx.strokeStyle=color;ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(x-wide/2,y-h/2,wide,h,5);ctx.stroke();hit.push({soft:true,x:x-wide/2,y:y-h/2-(compact?6:0),w:wide,h:h+(compact?12:0),fn,t})}
  txt(t,x,y+1,size,color,'center',true)
 }
 const tool=gizmos({touch:compact,ctx,mouse:()=>[mx-L,my-top],tag:(t,x,y,c,fn)=>later.push(()=>tag(t,x,y,c,fn)),
  note:(t,x,y)=>later.push(()=>{ctx.font='bold 12px "Noto Sans CJK JP",sans-serif';ctx.lineWidth=3;ctx.strokeStyle='#101a24cc';ctx.textAlign='left';ctx.textBaseline='middle';ctx.strokeText(t,L+x,top+y);txt(t,L+x,top+y,12,'#ffffff','left',true)}),view})
 let later=[]
 const editing=(label,value,fn)=>host.ask(label,value,v=>{if(v!==''&&Number.isFinite(+v))fn(+v)})
 function preview(p){
  if(help||ruler||tab!==1&&tab!==3&&tab!==6&&tab!==0)return
  let state=null,actions=[];later=[]
  ctx.save();ctx.beginPath();ctx.rect(L,top,vw,vh);ctx.clip();ctx.translate(L,top)
  if(tab===0){
   let q=freeSpot(w,obj.len,obj.wide),ghost=stock(mat,obj.len,obj.high,obj.wide,q)
   tool.wires(ghost,ghost.cells);let S=tool.at(ghost,[0,obj.high/2,0]);later.push(()=>tag('ここに追加  '+obj.len+' × '+obj.wide+' × '+obj.high,S[0],S[1],teal))
   actions=[['追加',()=>act(()=>{w.parts.push(stock(mat,obj.len,obj.high,obj.wide,freeSpot(w,obj.len,obj.wide)));choose(w.parts.length-1)}),true]]
   state={say:materials[mat].name}
  }else if(tab===1&&!grab){
   state=tool.machine(p,op,obj,now,drag?.handle||(drag?.point?{center:true,id:'point'}:null),editing)
   actions=[[ops[op]+' 実行',perform,true]]
  }else if(tab===3){
   state=tool.joint(w,selected,obj.other-1,[jt,obj.length,obj.amps,obj.speed,obj.tilt,obj.diameter,obj.stress].join(),now,!!drag?.saved,planBond)
   actions=[['寄せる',snug,false],['接合',()=>act(bond,'接合しました'),true]]
  }else if(tab===6){
   let b=stats(p),x=clip(obj.axleX,b.lo[0],b.hi[0]),a=tool.at(p,[x,b.hi[1],b.lo[2]-20]),c=tool.at(p,[x,b.hi[1],b.hi[2]+20])
   tool.path([a,c],{line:hot,close:false,width:2,dash:[6,4]});later.push(()=>tag('車軸 X '+fmt(x),a[0],a[1],'#ffb066'))
  }
  for(let v of guides2){let k=v.k,A=[0,8,0],B=[0,8,0];A[k]=B[k]=v.at;A[2-k]=v.from;B[2-k]=v.to;tool.path([view.project(A),view.project(B)],{line:teal,close:false,width:2,dash:[4,3]})}
  ctx.restore()
  for(let f of later)f()
  later=[]
  if(state&&!drag)actionBar(state,actions)
 }
 function actionBar({say,bad,wait},actions){
  let h=compact?46:36,y=bottom-h-(compact?8:12),x=R-10,size=compact?15:14
  for(let [t,fn,main] of actions.slice().reverse()){
   ctx.font='bold '+size+'px sans-serif';let wide=ctx.measureText(t).width+30
   x-=wide;button(t,x,y,wide,h,fn,main&&!bad,size);x-=6
  }
  if(!say&&!wait)return
  let room=x-L-(compact?8:18)
  ctx.font='bold 13px "Noto Sans CJK JP",sans-serif'
  let wide=min(compact?room:330,ctx.measureText(say||'計算中').width+24)
  let X=x-wide+2,Y=y
  if(guideOpen&&!compact){X=R-wide-10;Y=y-34}
  rect(X,Y,wide,h,'#101a24ee',6);txt(say||'計算中',X+12,Y+h/2,13,bad?hot:pal.text,'left',true,wide-20)
 }
 // A loupe shows what the finger covers.
 function loupe(){
  if(!compact||!host.surface||!(drag?.handle||drag?.point))return
  let r=54,h=drag.handle&&!drag.handle.center?drag.spot:null
  let sx=h?h[0]:mx,sy=h?h[1]:my,x=mx>W/2?r+10:W-r-10,y=r+10,z=2.4,k=r/z
  ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fillStyle=body;ctx.fill();ctx.clip()
  ctx.drawImage(host.surface,(sx-k)*g.W/vw,(sy-k)*g.H/vh,2*k*g.W/vw,2*k*g.H/vh,x-r,y-r,2*r,2*r)
  ctx.drawImage(canvas,(sx-k)*ui,(sy-k)*ui,2*k*ui,2*k*ui,x-r,y-r,2*r,2*r)
  ctx.restore();ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.strokeStyle=teal;ctx.lineWidth=3;ctx.stroke()
 }
 function monitor(){
  if(rolling){
   let f=w.video.image
   if(fpvMode)rect(L,top,vw,vh,'#0a1116')
   if(!fpvMode){
    rect(L+17,top+62,332,215,body,6)
    txt('FPV   /   '+(f?f.width+' × '+f.height+'    '+fmt(w.video.delay*1000)+' ms':'受信待ち'),L+26,top+79,12,teal)
   }
   if(f){
    if(!fpv||fpv.width!==f.width)fpv=host.canvas(f.width,f.height)
    if(displayed!==f){
     let c=fpv.getContext('2d'),img=c.createImageData(f.width,f.height)
     decodeFrame(f,new Uint32Array(img.data.buffer));c.putImageData(img,0,0);displayed=f
    }
    ctx.imageSmoothingEnabled=false
    if(fpvMode){
     let width=min(vw,vh*16/9),height=width*9/16
     ctx.drawImage(fpv,L+(vw-width)/2,top+(vh-height)/2,width,height)
     txt('FPV   '+f.width+' × '+f.height+'    '+fmt(w.video.delay*1000)+' ms   '+fmt(w.car.v,2)+' m/s',L+21,top+30,14,teal)
    }else ctx.drawImage(fpv,L+23,top+92,320,180)
   }
  }
 }
 function hud(){
  if(compact){
   hit=[]
   if(!rolling&&!walk)preview(part())
   monitor()
   if(ruler)for(let q of ruler){let [x,y]=view.project(q);rect(x-5,y-5,10,10,teal,5)}
   loupe()
   return
  }
  hit=[]
  rect(0,0,W,top,body);rect(0,top,L,vh,body);rect(R,top,W-R,vh,panel);rect(0,bottom,W,H-bottom,body)
  for(let i=0;i<3;i++)stroke(20+i*9,46,30+i*9,19,hot,5)
  txt('FORGE',63,31,24,pal.text,'left',true);txt('工作室',160,33,14,muted)
  button('自由工作',240,15,90,36,leaveLab,!challenge&&!help)
  button('ガイド',336,15,85,36,()=>{help=!help;challenge=guideOpen=false},help&&!challenge)
  button('課題',427,15,75,36,()=>{challenge=help=true;guideOpen=false},challenge)
  button('やり直し',W-426,15,86,36,forward);button('戻す',W-334,15,86,36,back)
  button('保存',W-240,15,75,36,()=>{host.save('w'+obj.slot,serialize(w));info('設計 '+obj.slot+' に保存しました')})
  button(playing?'Ⅱ  停止':'▶  通電',W-155,15,139,36,run,!playing)
  let h=min(77,vh/8)
  toolsJP.forEach((t,i)=>{
   let y=top+i*h,sel=i===tab
   if(sel){rect(0,y,L,h,dim);rect(0,y,4,h,hot)}
   else if(mx<L&&my>=y&&my<y+h)rect(0,y,L,h,panel)
   txt(['▱','✂','♨','⊕','Ω','</>','◉','▤'][i],45,y+h*.33,21,sel?hot:muted,'center',true)
   txt(t,45,y+h*.73,13,sel?hot:pal.text,'center',sel)
   hit.push({x:0,y,w:L,h,fn:()=>{tab=i;help=false}})
  })
  menu()
  let p=part(),s=stats(p),X0=L+18
  rect(X0,top+16,211,36,'#101b25ee',6)
  txt(rolling?'走行試験':walk?'工房内を移動':name(selected)+'   '+materials[p.mat].name,X0+12,top+34,14,pal.text,'left',true)
  button('‹',X0+142,top+20,29,28,()=>choose(selected-1));button('›',X0+176,top+20,29,28,()=>choose(selected+1))
  button(walk?'作業台へ':'視点を戻す  F',R-142,top+16,124,35,focus)
  if(!rolling&&!walk){button('視点',X0+221,top+16,54,35,()=>grab=false,!grab,13);button('部材を移動  G',X0+279,top+16,108,35,()=>grab=true,grab,13)}
  if(!rolling){
   button(ruler?'計測を終了':'2点計測  M',R-262,top+16,112,35,()=>ruler=ruler?null:[],!!ruler,13)
   if(ruler){
    let pts=ruler.map(view.project)
    let label='測る面を2点クリック'
    if(pts.length===2){
     stroke(L+pts[0][0],top+pts[0][1],L+pts[1][0],top+pts[1][1],teal,2)
     label=fmt(norm(sub(...ruler)),2)+' mm'
    }
    for(let [x,y] of pts)rect(L+x-4,top+y-4,8,8,teal,4)
    rect(R-262,top+57,244,31,body,4)
    txt(label,R-251,top+72,14,teal)
   }
  }
  if(!rolling&&!walk&&tab!==4){
   for(let [i,q] of w.parts.entries())if(w.parts.length>1&&!((tab===1||tab===3)&&i===selected)&&!(tab===3&&i===obj.other-1)){
    let b=stats(q),pt=view.project(worldPoint(q,[b.mid[0],b.size[1]+3,b.mid[2]]))
    if(pt[0]>22&&pt[0]<vw-22&&pt[1]>58&&pt[1]<vh-55){
     rect(L+pt[0]-17,top+pt[1]-11,34,22,i===selected?'#fc944de6':'#15212bdb',4)
     txt(name(i),L+pt[0],top+pt[1],12,i===selected?body:pal.text,'center',true)
    }
   }
  }
  if(!rolling&&!walk){
   let p=part(),s=stats(p)
   preview(p)
   let j=0
   for(let [i,q] of w.parts.entries()){
    if(j>6)break
    button(name(i),X0+j*54,bottom-48,49,30,()=>choose(i),i===selected,13);j++
   }
  }
  if(tab===4){
   rect(X0,bottom-189,292,132,'#111d28ef',6)
   let v=(w.volts[obj.probe]||0)-(w.volts[obj.ref]||0)
   txt('CH1     '+fmt(v,3)+' V     2 V/div    20 ms/div',X0+12,bottom-170,13,teal)
   for(let i=0;i<10;i++)stroke(X0+11+30*i,bottom-153,X0+11+30*i,bottom-67,edge)
   for(let i=0;i<6;i++)stroke(X0+11,bottom-151+16*i,X0+281,bottom-151+16*i,edge)
   let y=u=>bottom-110-clip(u*8,-42,42)
   for(let i=1;i<w.scope.length;i++)stroke(X0+11+1.5*(i-1),y(w.scope[i-1]),X0+11+1.5*i,y(w.scope[i]),teal,1.5)
   let k=0
   for(let d of w.elec.slice(0,12)){
    let x=R-170,y=top+68+k*28
    button((k+1)+' '+d.type+'  '+d.a+'→'+d.b,x,y,152,24,((i)=>()=>chooseDev(i))(k),k===el,12);k++
   }
  }
  monitor()
  txt('質量  '+fmt(s.mass,3)+' kg',19,bottom+27,14,teal)
  txt('温度  '+fmt(max(...p.T))+' ℃',173,bottom+27,14)
  button('スナップ  '+(snap?snap+' mm':'OFF'),308,bottom+11,138,32,()=>snap=({0:1,1:5,5:10,10:0})[snap],false,13)
  txt(rolling?'↑ ↓ 前後   ← → 操舵   V 映像   Esc 帰還':grab?'部材をドラッグで移動    他の部材の端に吸着    G  終了':'左ドラッグ  回転    右ドラッグ  平行移動    ホイール  拡大    ● をつまんで加工を調整',470,bottom+27,13,muted,'left',false,W-605)
  txt(fps+' fps',W-20,bottom+27,13,teal,'right')
  if(timer>0&&!help&&!rolling){let x=(L+R)/2;rect(x-190,bottom-100,380,34,body,5);txt(toast,x,bottom-83,14,hot,'center',true,364)}
  let advice=guideOpen||challenge?guidance(w,lesson,selected,playing,rolling,experiments):null
  if(originalBench)button('元の作業台へ',514,15,116,36,leaveLab)
  if(guideOpen&&!help){
   let b=guides[lesson],x=L+14,y=bottom-192,bw=min(vw-28,670)
   if(tab===4||rolling)y=bottom-295
   if(follow)guideStep=advice.step
   hit.push({x,y,w:bw,h:94,fn:()=>{}})
   rect(x,y,bw,94,'#101a24fa',6)
   let caption=advice.done?'達成！':(follow?'次の操作  ':'手順 ')+guideStep+'/'+(b.length-1)
   txt(caption+'     '+b[0],x+15,y+17,14,teal,'left',true,bw-320)
   txt(b[guideStep],x+15,y+46,13,muted,'left',false,bw-32)
   txt(advice.hint,x+15,y+73,15,pal.text,'left',true,bw-32)
   button(toolsJP[advice.tab]+'を開く',x+bw-320,y+4,100,25,()=>{tab=advice.tab;follow=true},tab!==advice.tab,12)
   button('自動案内',x+bw-215,y+4,85,25,()=>follow=!follow,follow,12)
   button('‹',x+bw-120,y+3,34,26,()=>{follow=false;guideStep=max(1,guideStep-1)})
   button('›',x+bw-81,y+3,34,26,()=>{follow=false;guideStep=min(b.length-1,guideStep+1)})
   button('×',x+bw-42,y+3,34,26,()=>guideOpen=false)
  }
  if(benchmark){
   rect(L+12,top+56,335,70,body,6)
   txt('F8    '+(benchmark.ready?'計測終了':'計測中   '+fmt(benchmark.ms/1000)+' s / 10 s'),L+25,top+76,13,teal)
   txt(benchmark.summary||'加工や移動を続けてください',L+25,top+104,13,pal.text)
  }
  if(challenge||help){
   let done=advice?.done
   if(help){
    let x=L+24,y=top+85,b=vw-48
    hit.push({x,y,w:b,h:344,fn:()=>{}})
    rect(x,y,b,344,'#101a24fa',10)
    let goals=['切断・曲げ・4継手。電流を変え、同じ荷重で破断と保持を比較','鍛造後に焼入れし、焼戻しで硬さを下げる','LEDを点灯させた後に直結して焼損','コードでサーボを傾けモーターを回す','映像を3枚以上受信して1 m走行']
    txt('達成条件   '+goals[lesson],x+24,y+263,13,teal,'left',false,b-48)
    txt((challenge?'課題':'ガイド')+'  0'+(lesson+1)+'   '+guides[lesson][0],x+24,y+31,20,hot,'left',true,b-100)
    button('×',x+b-50,y+12,35,34,()=>help=false)
    guides[lesson].slice(1).forEach((line,i)=>txt((i+1)+'    '+line,x+24,y+79+i*31,15,pal.text,'left',false,b-48))
    button('‹  前へ',x+24,y+285,87,35,()=>{lesson=(lesson+4)%5;guideStep=1})
    button('次へ  ›',x+119,y+285,87,35,()=>{lesson=(lesson+1)%5;guideStep=1})
    button('専用の練習台で開始',x+219,y+285,171,35,openLab,false,13)
    button(challenge?'挑戦する':'試してみる',x+b-160,y+285,136,35,()=>{help=false;guideOpen=follow=true;guideStep=1;experiments={}},true)
   }else if(!guideOpen)button((done?'達成   ':'課題   ')+guides[lesson][0],L+20,top+63,256,34,()=>help=true,!!done)
  }
 }

 function render(dt=0,elapsed=dt){
  if(benchmark&&!benchmark.ready&&elapsed>0){
   let b=benchmark
   b.ms+=elapsed*1000;b.times.push(elapsed*1000)
   if(b.ms>=10000){
    let sorted=b.times.slice().sort((a,b)=>a-b)
    b.ready=true
    b.summary=fmt(b.times.length*1000/b.ms)+' fps   p95 '+fmt(sorted[Math.floor(sorted.length*.95)])+' ms   最大 '+fmt(sorted.at(-1))+' ms'
    if(host.record)host.record(b)
   }
  }
  now+=elapsed;timer-=dt;frames++
  if(hold&&now>=hold.next){hold.next=now+.06;repeat(hold.fn)}
  if(host.surface&&!host.steady){
   still+=elapsed
   if(still>.3&&quality<fullQuality())setQuality(fullQuality())
   else if(busy>2)setQuality(fullQuality()*[1,.8,.64,.5][live])
  }
  const started=performance.now()
  if(now-clock>=1){fps=round(frames/(now-clock));frames=0;clock=now}
  if(playing){
   let link
   simRemainder+=dt*1000
   for(;simRemainder>=1;simRemainder--){
    try{link=propagate(w,.001,key,rolling)}
    catch(e){
     simRemainder=0;playing=rolling=false;link=null;info(e.message);break
    }
    w.scope.push((w.volts[obj.probe]||0)-(w.volts[obj.ref]||0))
    if(w.scope.length>181)w.scope.shift()
   }
   if(link&&rolling)transmit(w,link,w.video,(x,y)=>{
    if(cam?.W!==x)cam=raster(x,y)
    return cameraView(cam,w)
   })
  }
  meltStep(w,dt)
  cool+=dt
  if(cool>=.15){
   thermalWorld(w,min(cool,.25))
   cool=0
  }
  if(host.surface)ctx.clearRect(L,top,vw,vh)
  if(rolling&&fpvMode){hud();return}
  let dir=[sin(A)*cos(B),sin(B),cos(A)*cos(B)],pos=add(target,mul(dir,D)),aim=target
  if(walk){
   let speed=dt*1700
   walkPos=add(walkPos,rot([((key.d||0)-(key.a||0))*speed,0,((key.s||0)-(key.w||0))*speed],-A))
   walkPos[0]=clip(walkPos[0],-3800,3800);walkPos[2]=clip(walkPos[2],-3800,3800)
   pos=walkPos;aim=sub(pos,dir)
  }
  if(rolling){aim=[w.car.x*1000,-780,w.car.z*1000];pos=add(aim,rot([0,600,880],w.car.a))}
  let k=pos.join()+aim.join()+rolling+walk
  let mark=null,wantMark=''
  if(!rolling&&!walk&&!help&&tab===1&&!grab&&!ruler){
   let line=max(.35,D*.0011)
   wantMark=[selected,op,line,obj.x,obj.z,obj.rise,obj.angle,obj.tilt,obj.r,obj.deep,obj.deg,obj.len,obj.wide,obj.step].join()
   let fn=toolMark(part(),op,obj,line);if(fn)mark={id:selected,fn}
  }
  let signature=w.parts.map(p=>[stats(p),p.a,...p.pos,p.broken,...p.T,...(p.oxide2||[]),p.cells])
  signature.push([wantMark])
  let staticWork=k===cache&&workCache&&signature.length===workState.length&&signature.every((s,i)=>s.every((v,j)=>v===workState[i][j]))
  if(!staticWork)workCache=null
  if(k!==cache){
   g.look(pos,aim,rolling||walk?65:compact?2*Math.atan(Math.tan(24*rad)*max(1,vh/vw))/rad:48);if(rolling)simpleRoom(g);else room(g,true)
   if(!rolling){base=g.save(base);targets.forEach(t=>{if(t.g===g)t.base=base});cache=k}else cache=null
  }else if(!workCache)g.load(base)
  // Thermal dilation, camera and transforms are part of staticWork.
  // Electrical and moving hardware can still change over a stationary part.
  let fixtures=!rolling&&[
   w.radius,w.car.steering,
   ...w.elec.flatMap(e=>[e,e.mount,e.type,e.a,e.b,...e.pos,e.burn,e.angle,e.type==='LED'&&e.I>.001]),
   ...w.axles.flatMap(a=>[a,a.part,a.role,a.x]),
   ...w.links.flatMap(j=>[j,j.a,j.b,j.broken,j.anchor,j.width,j.length])
  ]
  let repaint=!staticWork||!fixtureState||fixtures.length!==fixtureState.length||fixtures.some((v,i)=>v!==fixtureState[i])
  if(!workCache&&!rolling){
   drawParts(g,w,false,'body',mark);workCache=bodyBuffer=g.save(bodyBuffer)
   targets.forEach(t=>{if(t.g===g)t.body=bodyBuffer});workState=signature
  }
  if(repaint){
   if(staticWork)g.load(workCache)
   drawParts(g,w,rolling,rolling?'all':'fixtures')
   fixtureState=fixtures
  }
  if(repaint||!host.surface)sceneCtx.putImageData(image,host.surface?0:L,host.surface?0:top)
  if(host.surface&&repaint){
   still=0;busy++
   let cost=performance.now()-started
   slow=clip(slow+(cost>18?1:cost<7?-.1:-.02),-5,4)
   if(slow>=4&&live<3){live++;slow=0}else if(slow<=-5&&live>0){live--;slow=0}
  }else busy=0
  hud()
 }
 // Put the tool where the pointer meets the visible surface.
 function placeAt(x,y){
  let p=part(),b=stats(p),q=view.id(x-L,y-top)===selected?view.pick(x-L,y-top):null,real=!!q
  let pose=toolPose(p,op,obj)
  if(!q)q=view.ray(x-L,y-top,toBench(p,pose.P)[1])
  q=fromBench(p,q)
  if(!q.every(Number.isFinite))return
  const step=(v,k)=>snap?b.lo[k]+round((v-b.lo[k])/snap)*snap:v
  tool.setSnap(null)
  let n=null
  if(real&&tab===1&&(isRound(op)||op===8)){
   n=faceNormal(p,q,unit(sub(q,fromBench(p,view.eye()))))
   if(n&&n[1]>-.2&&isRound(op)){
    let face=n.map(v=>v.toFixed(2)).join()
    if(face!==lastFace){
     lastFace=face
     let tilt=round(Math.acos(clip(n[1],-1,1))/rad*10)/10
     if(tilt<1)settleTilt(),lastFace=face
     else{obj.tilt=min(90,tilt);obj.angle=round(Math.atan2(n[2],n[0])/rad*10)/10}
     obj.rise=0
    }
   }
  }
  if(tab===1&&isRound(op)&&abs(obj.tilt)>=45){
   let u=rot(Z,obj.angle*rad),along=dot(q,u),want=snap?round(along/snap)*snap:along
   if(real){q=add(q,mul(u,want-along));obj.x=+q[0].toFixed(3);obj.z=+q[2].toFixed(3);obj.rise=+(clip(step(q[1],1),b.lo[1]+.1,b.hi[1]-.1)-b.mid[1]).toFixed(3)}
   return
  }
  if(tab===1&&pose.flat){if(real)obj.rise=+(q[1]-b.mid[1]).toFixed(1);return}
  if(snap&&(!n||n[1]>.7)){
   let near=null
   for(let f of features(p)){let s=view.project(toBench(p,f.q)),d=hypot(s[0]-x+L,s[1]-y+top);if(d<(compact?18:9)&&(!near||d<near.d))near={...f,d}}
   if(near){obj.x=+near.q[0].toFixed(3);obj.z=+near.q[2].toFixed(3);tool.setSnap(near.name);return}
  }
  obj.x=+clip(step(q[0],0),b.lo[0],b.hi[0]).toFixed(2);obj.z=+clip(step(q[2],2),b.lo[2],b.hi[2]).toFixed(2)
 }
 function tapPart(i,x,y){
  if(tab===3&&i!==selected){obj.other=i+1;return info('相手を #'+(i+1)+' にしました')}
  if(i!==selected)choose(i)
  if(tab===6){let q=fromBench(part(),view.pick(x-L,y-top));obj.axleX=round(q[0]/(snap||1))*(snap||1);return}
  placeAt(x,y)
 }
 function handleAt(x,y){
  if(tab!==1||grab||help||rolling||walk||ruler||x<L||y<top||x>=R||y>=bottom)return null
  if(hit.some(b=>!b.soft&&x>=b.x&&y>=b.y&&x<b.x+b.w&&y<b.y+b.h))return null
  return tool.hit(part(),op,obj,x-L,y-top)
 }
 // how: false = pointer tool, true = orbit, 'pan' = slide the view.
 function down(x,y,how=false){
  mx=x;my=y;drag=null;hold=null
  let h=how?null:handleAt(x,y)
  if(!h&&!(compact&&how))for(let b of [...hit].reverse())if(x>=b.x&&y>=b.y&&x<b.x+b.w&&y<b.y+b.h){
   if(b.soft){drag={x,y,A,B,tap:-1,press:b.fn};return}
   try{b.fn()}catch(e){info(e.message)}
   if(b.rep)hold={fn:b.fn,next:now+.4}
   return
  }
  if(help||rolling||x<L||y<top||x>=R||y>=bottom)return
  if(how==='pan'){drag={x,y,pan:true};return}
  if(ruler&&!how){
   let q=view.pick(x-L,y-top)
   if(q){if(ruler.length===2)ruler=[];ruler.push(q)}
   return
  }
  if(h){
   drag={x,y,handle:h,point:!!h.center,off:[h.s[0]+L-x,h.s[1]+top-y],spot:[h.s[0]+L,h.s[1]+top]};return
  }
  let idx=view.id(x-L,y-top)
  if(walk&&!how&&idx>=0){choose(idx);focus();return}
  if(how||idx<0||walk||!grab){drag={x,y,A,B,tap:!how&&!walk&&idx>=0?idx:-1};return}
  if(idx!==selected)choose(idx)
  let p=part(),height=view.pick(x-L,y-top)[1]
  drag={x,y,h:height,q:view.ray(x-L,y-top,height),pos:p.pos.slice()}
 }
 function move(x,y){
  mx=x;my=y
  if(!drag)return
  let d=drag
  if(d.pan){pan(x-d.x,y-d.y,1);d.x=x;d.y=y;return}
  if(d.handle){
   let X=x+d.off[0],Y=y+d.off[1],h=d.handle,p=part()
   if(h.center)placeAt(X,Y)
   else if(h.aim)Object.assign(obj,tool.aim(p,h,X-L,Y-top,snap))
   else obj[h.key]=tool.solve(p,h,X-L,Y-top,snap)
   let q=h.center||h.aim?null:tool.at(p,h.at(obj[h.key]))
   d.spot=q?[q[0]+L,q[1]+top]:[X,Y];d.moved=true
   return
  }
  if(!d.moved&&hypot(x-d.x,y-d.y)<4)return
  d.moved=true
  if(!d.q){A=d.A-(x-d.x)*.008;B=clip(d.B+(y-d.y)*.008,walk?-1.4:.05,1.55);return}
  if(!d.saved){checkpoint();d.saved=true}
  let ids=rigidIsland(w,selected),fix=v=>snap?round(v/snap)*snap:+v.toFixed(2)
  let raw=sub(view.ray(x-L,y-top,d.h),d.q);raw[1]=0
  let have=sub(part().pos,d.pos),step=sub(raw,have),tol=(compact?16:9)*D*2*Math.tan(24*rad)/min(vw,vh)
  let near=alignTo(w,ids,step,snap?tol:0),out=step.map((v,k)=>near.lines.some(l=>l.k===k)?near.delta[k]:fix(raw[k])-have[k])
  out[1]=0;guides2=near.lines
  displace(w,ids,out)
 }
 function up(cancel=false){
  let d=drag;drag=hold=null;guides2=[];tool.setSnap(null)
  if(!d||cancel===true||d.moved)return
  if(d.press){try{d.press()}catch(e){info(e.message)}}else if(d.tap>=0)tapPart(d.tap,d.x,d.y)
 }
 function press(k,on,ctrl=false){
  k=k.toLowerCase().replace('arrow','')
  if(on&&ctrl){
   if(k==='z')back();else if(k==='y')forward();else if(k==='s'){host.save('w'+obj.slot,serialize(w));info('設計 '+obj.slot+' に保存しました')}
   return
  }
  key[k]=on?1:0
  if(!on)return
  if(k==='v'&&rolling)fpvMode=!fpvMode
  else if(k==='m'&&!rolling)ruler=ruler?null:[]
  else if(k==='f8')benchmark=benchmark?null:{ms:0,times:[],W,H}
  else if(k==='g'&&!rolling&&!walk)grab=!grab
  else if(k==='f'||k==='escape'){help=false;ruler=null;focus()}
  else if(k===' ')run()
  else if(k==='enter'&&tab===1&&!help)perform()
  else if(['up','down','left','right'].includes(k)&&!rolling&&!walk&&(tab===1||grab))nudge(k)
  else if(k.length===1&&'wasd'.includes(k)&&!rolling){if(!walk){walk=true;B=.25;A=0}}
  else if(k==='tab')choose(selected+1)
  else if(k==='delete')removePart()
 }
 function nudge(k){
  let s=snap||.1,d=[k==='left'?-s:k==='right'?s:0,0,k==='up'?-s:k==='down'?s:0]
  if(grab)act(()=>displace(w,rigidIsland(w,selected),d),'微動 '+s+' mm')
  else{obj.x=+(obj.x+d[0]).toFixed(3);obj.z=+(obj.z+d[2]).toFixed(3)}
 }
 function controls(){
  entries=[]
  menu()
  let items=entries;entries=null
  let advice=guideOpen?guidance(w,lesson,selected,playing,rolling,experiments):null
  let readout=ruler?(ruler.length===2?fmt(norm(sub(...ruler)),2)+' mm':'測る面を2点タップ'):timer>0?toast:materials[part().mat].name+'   '+fmt(stats(part()).mass,3)+' kg   '+fmt(max(...part().T))+' ℃'
  return {items,readout,tab,rolling,playing,walk,fpvMode,ruler:!!ruler,advice,lab:!!originalBench,snap,selected,count:w.parts.length,scope:w.scope,
   invoke(fn){try{fn()}catch(e){info(e.message)}},
   select:i=>{tab=i},choose,back,forward,run,focus,grab,setGrab:v=>{grab=v;if(v)ruler=null},quick:tab===0||tab===1||tab===3,repeat,
   start:i=>{lesson=i;openLab()},leaveLab,
   view:(a,b)=>{focus();A=a;B=b},
   snapNext:()=>snap=({0:1,1:5,5:10,10:0})[snap],
   home:()=>{focus();ruler=null},
   walkOn:()=>{walk=true;A=0;B=.25;ruler=null},
   save:()=>{host.save('w'+obj.slot,serialize(w));info('保存しました')}
  }
 }
 function resize(width,height,scale=1){
  if(width===W&&height===H&&scale===ui)return
  W=width;H=height;ui=scale;drag=null
  canvas.width=round(W*ui);canvas.height=round(H*ui);ctx.setTransform(ui,0,0,ui,0,0)
  layout()
 }
 // Scaling the camera about the point under the pointer keeps that point still.
 function zoom(factor,x,y){
  let d=clip(D*factor,70,4000),k=d/D
  if(x!==undefined&&!walk&&!rolling&&x>=L&&x<R&&y>=top&&y<bottom){
   let q=view.pick(x-L,y-top)
   if(!q||norm(sub(q,target))>D*1.5)q=view.ray(x-L,y-top,target[1])
   if(q.every(Number.isFinite)&&norm(sub(q,target))<D*3)target=add(target,mul(sub(q,target),1-k))
  }
  D=d
 }
 function pan(dx,dy,ratio,x,y){
  if(walk||rolling)return
  let span=2*D*Math.tan(24*rad)/min(vw,vh)
  target=add(target,rot([-dx*span,dy*span*cos(B),-dy*span*sin(B)],-A))
  zoom(1/ratio,x,y)
 }
 return {controls,resize,pan,render,down,move,up,press,wheel:(d,x,y)=>zoom(exp(clip(d,-400,400)*.001),x,y),grip:(x,y)=>!!handleAt(x,y),grabbing:()=>grab,probe:(x,y)=>{let q=view.pick(x-L,y-top);return q&&fromBench(part(),q)},world:()=>w,buttons:()=>hit,tool:()=>({...obj,op,selected}),spot:(i,q)=>{let a=view.project(toBench(w.parts[i],q));return [a[0]+L,a[1]+top]},handles:()=>tool.list(part(),op,obj).map(h=>({id:h.id,x:h.s[0]+L,y:h.s[1]+top}))}
}
if(typeof document!=='undefined'&&!new URLSearchParams(location.search).has('bench')){
 document.title='FORGE | 風の開拓地'
 let screen=document.getElementById('screen')
 if(new URLSearchParams(location.search).get('old')==='1')launchAdventure(screen);else launchPlay(screen)
}else if(typeof document!=='undefined'){
 const canvas=document.getElementById('screen')
 function createCanvas(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
 function editor(text,accept){
  const dlg=document.createElement('dialog')
  dlg.style.cssText='margin:auto;padding:25px;background:#17232e;color:white;border:1px solid #506070;border-radius:12px;font:16px sans-serif'
  dlg.innerHTML='<b>AVR　プログラム</b><br><br><textarea spellcheck="false" style="padding:15px;color:#72efd5;background:#09121a;font:17px monospace" cols="46" rows="15"></textarea><br><br><button style="padding:10px 22px">反映する</button>　<button style="padding:10px 22px">キャンセル</button>'
  dlg.style.maxWidth='82vw';dlg.style.maxHeight='80dvh'
  let area=dlg.querySelector('textarea');area.style.maxWidth='72vw';area.style.maxHeight='47dvh';area.value=text
  let buttons=dlg.querySelectorAll('button');buttons[0].onclick=()=>{accept(area.value);dlg.close()};buttons[1].onclick=()=>dlg.close()
  document.body.append(dlg);dlg.onclose=()=>dlg.remove();dlg.showModal();area.focus()
 }
 // Number pad: works with a keyboard, and without one on phones.
 function ask(label,value,accept){
  const dlg=document.createElement('dialog');dlg.className='pad'
  dlg.innerHTML='<style>.pad{margin:auto;padding:18px;width:min(290px,84vw);background:#17232e;color:#eef6fa;border:1px solid #506070;border-radius:14px;font:15px sans-serif}.pad::backdrop{background:#0008}.pad input{box-sizing:border-box;width:100%;margin:10px 0;padding:10px;font:22px monospace;text-align:right;color:#72efd5;background:#09121a;border:1px solid #506070;border-radius:8px}.pad div{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.pad button{min-height:46px;border:0;border-radius:8px;background:#2b3d4d;color:#fff;font:600 17px sans-serif;touch-action:manipulation}.pad .ok{background:#ff964c;color:#18212b}</style><label></label><input><div></div>'
  let input=dlg.querySelector('input'),fresh=true,done=ok=>{let v=input.value;dlg.close();if(ok)accept(v.replace(/[０-９．－]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/[−ー]/g,'-').trim())}
  dlg.querySelector('label').textContent=label;input.value=value
  if(touch)input.readOnly=true
  for(let t of ['7','8','9','⌫','4','5','6','±','1','2','3','取消','0','.','C','決定']){
   let b=document.createElement('button');b.textContent=t;if(t==='決定')b.className='ok';dlg.querySelector('div').append(b)
   b.onclick=()=>{
    if(t==='決定')return done(true)
    if(t==='取消')return done(false)
    if(t==='C')input.value='';else if(t==='⌫')input.value=input.value.slice(0,-1)
    else if(t==='±')input.value=input.value.startsWith('-')?input.value.slice(1):'-'+input.value
    else input.value=(fresh?'':input.value)+t
    fresh=false
   }
  }
  input.onkeydown=e=>{fresh=false;if(e.key==='Enter'&&!e.isComposing){e.preventDefault();done(true)}}
  document.body.append(dlg);dlg.onclose=()=>dlg.remove();dlg.showModal();if(!touch){input.focus();input.select()}
 }
 // A laptop with a touch screen still has a mouse: ask for the primary pointer.
 const wish=new URLSearchParams(location.search).get('touch')
 const touch=wish==='1'||wish!=='0'&&(matchMedia('(pointer: coarse)').matches||innerWidth<700||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1)
 function sizes(){
  let s=max(1120/innerWidth,760/innerHeight,.8)
  return [round(innerWidth*s),round(innerHeight*s),min(devicePixelRatio||1,2)/s]
 }
 const size=touch?[400,400,1]:sizes(),surface=createCanvas(1,1)
 canvas.width=round(size[0]*size[2]);canvas.height=round(size[1]*size[2])
 canvas.before(surface)
 surface.style.cssText='position:fixed;pointer-events:none;image-rendering:auto'
 canvas.style.cssText='position:relative;touch-action:none'
 let shape=size
 const host={touch,surface,size,goWild:()=>{location.search=''},record:report=>{
  const link=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}))
  link.href=url;link.download='Forge-timing.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 },place(x,y,w,h){
  if(touch)return
  let k=100/shape[0],v=100/shape[1]
  Object.assign(surface.style,{left:x*k+'vw',top:y*v+'vh',width:w*k+'vw',height:h*v+'vh'})
 },canvas:createCanvas,edit:editor,ask,save:(k,s)=>localStorage.setItem('forge1:'+k,s),load:k=>{let s=localStorage.getItem('forge1:'+k);if(!s)throw Error('このスロットには保存がありません');return s}}
 let app=game(canvas,host),last=performance.now()
 if(touch)mountTouch(app,canvas,surface)
 else{
  const coords=e=>[e.clientX*shape[0]/innerWidth,e.clientY*shape[1]/innerHeight]
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);e.preventDefault();app.down(...coords(e),e.button===0&&!e.shiftKey?false:'pan')}
  canvas.onpointermove=e=>app.move(...coords(e))
  canvas.onpointerup=()=>app.up();canvas.onpointercancel=()=>app.up(true)
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.addEventListener('wheel',e=>{e.preventDefault();app.wheel(e.deltaY*(e.deltaMode===1?30:1)*(e.ctrlKey?4:1),...coords(e))},{passive:false})
  window.addEventListener('resize',()=>{shape=sizes();app.resize(...shape)})
 }
 window.onkeydown=e=>{if(document.querySelector('dialog'))return;let combo=e.ctrlKey||e.metaKey;if(e.altKey)return;if(e.key==='Tab'||e.key===' '||combo&&'szy'.includes(e.key.toLowerCase()))e.preventDefault()
  if(combo&&e.shiftKey&&e.key.toLowerCase()==='z')return app.press('y',true,true);if(!e.repeat)app.press(e.key,true,combo)}
 window.onkeyup=e=>app.press(e.key,false)
 window.onblur=()=>{for(let k of ['w','s','a','d','up','down','left','right'])app.press(k,false)}
 function update(time){let elapsed=max(0,(time-last)/1000);last=time;app.render(min(elapsed,.05),elapsed);requestAnimationFrame(update)}
 requestAnimationFrame(update)
}
