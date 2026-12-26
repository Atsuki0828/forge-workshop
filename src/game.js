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
 let entries=null,W=canvas.width,H=canvas.height
 let L=compact?0:90,R=compact?W:W-304,top=compact?0:66,bottom=compact?H:H-54,vw=R-L,vh=bottom-top
 const sceneCtx=host.surface?.getContext('2d')||ctx
 let image=sceneCtx.createImageData(vw,vh),g=raster(vw,vh,new Uint32Array(image.data.buffer))
 let w=scene(),selected=0,tab=1,op=0,jt=1,mat=0,kind=0,el=0,snap=5,playing=false,rolling=false,walk=false,help=false,lesson=0,challenge=false
 let follow=true,experiments={},originalBench=null
 let fixtureState,workCache,bodyBuffer,workState,fpvMode=false,benchmark=null,guideStep=1,guideOpen=false,displayed,simRemainder=0,ruler=null
 let A=.43,B=.68,D=680,target=[0,4,0],walkPos=[0,740,1350],mx=-1,my=-1,drag=null,hit=[],undo=[],cache,base,fpv,toast='',timer=0,cam,now=0,cool=0,clock=0,frames=0,fps='—'
 const defaults={rise:0,len:320,wide:150,high:12,x:45,z:0,angle:0,tilt:0,r:12,deep:6,deg:30,joule:80,temp:900,back:350,other:2,length:20,amps:60,speed:12,diameter:5,stress:40,a:1,b:0,c:0,value:5,N:500,probe:1,ref:0,slot:1,step:1,axleX:80}
 let obj={...defaults}
 const key={},pal={body:'#151d26',panel:'#1c2731',edge:'#344450',muted:'#a0b3bd',text:'#ecf3f6',hot:'#ff964c',teal:'#67dec8',dim:'#253441'}
 const {body,panel,edge,muted,hot,teal,dim}=pal
 const part=()=>w.parts[selected],dev=()=>w.elec[el],name=i=>'#'+String(i+1).padStart(2,'0'),fmt=(n,k=1)=>Number(n).toFixed(k)
 function openLab(){
  if(!originalBench)originalBench={w,selected,el,undo,obj,tab,op,mat,kind,jt}
  w=scene();undo=[];playing=rolling=false;el=selected=kind=mat=op=0;jt=1
  obj={...defaults}
  focus();ruler=null;guideStep=1;experiments={};follow=guideOpen=true;help=false
  tab=guidance(w,lesson,selected,false,false).tab
 }
 function leaveLab(){
  if(originalBench){
   ;({w,selected,el,undo,obj,tab,op,mat,kind,jt}=originalBench)
   originalBench=null;playing=rolling=false;focus()
  }
  help=challenge=guideOpen=false;experiments={};ruler=null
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
 function checkpoint(){undo.push([snapshot(w),selected,el]);if(undo.length>35)undo.shift()}
 function back(){
  if(!undo.length)return info('元に戻す操作はありません')
  let [s,i,j]=undo.pop();w=s;selected=i;el=j;rolling=playing=false;info('1つ戻しました')
 }
 function act(fn,msg){
  checkpoint()
  try{fn();info(typeof msg==='function'?msg():msg||'更新しました')}
  catch(e){back();info(e.message)}
 }
 function focus(){if(rolling)playing=false;walk=rolling=false;target=worldPoint(part(),stats(part()).mid);D=max(170,max(...stats(part()).size)*2.1);A=.43;B=.68}
 function choose(i){selected=(i+w.parts.length)%w.parts.length;obj.other=(selected+1)%w.parts.length+1
  let b=stats(part());obj.x=b.mid[0];obj.z=b.mid[2];obj.rise=0
 }
 function process(){
  let p=part(),b=stats(p),n=rot(X,obj.angle*rad),at=[obj.x,b.mid[1]+obj.rise,obj.z],axis=add(mul(Y,cos(obj.tilt*rad)),mul(n,sin(obj.tilt*rad)))
  let h=dot(at,n),m=materials[p.mat]
  if(p.broken)throw Error('破断した部材です')
  switch(op){
   case 0:{
    let normal=add(mul(n,cos(obj.tilt*rad)),mul(Y,sin(obj.tilt*rad)))
    let q=dividePart(w,selected,normal,dot(at,normal));q.pos=add(p.pos,mul(rot(n,p.a),1));obj.other=w.parts.length;break}
   case 1:bore(p,at,obj.r,axis);break
   case 2:bend(p,n,h,obj.deg);break
   case 3:bore(p,add(at,mul(Y,(b.size[1]-obj.deep)/2)),obj.r,axis,obj.deep);break
   case 4:{let gn=add(mul(n,cos(obj.tilt*rad)),mul(Y,sin(obj.tilt*rad)));p.cells=slice(p.cells,gn,dot(gn,at));break}
   case 5:forge(p,n,h,obj.joule);break
   case 6:{
    if(!m.mp||!p.liquid?.every(f=>f>=1))throw Error('全体を融点以上に加熱し、液相率を100%にしてください')
    let height=b.V/(obj.len*obj.wide)
    p.cells=[box(obj.len,height,obj.wide)];p.T.fill(20);p.liquid.fill(0);p.pool=false;delete p.oxide2;break
   }
   case 7:thread(p,at,obj.r,obj.step,axis);break
   case 8:{
    let q=add(at,[0,b.size[1]/2+obj.deep/2,0])
    deposit(p,q,obj.angle*rad,obj.len,obj.wide,obj.deep)
    break
   }
  }
  if(!p.cells.length||stats(p).V<.01||p.cells.length>4500)throw Error('加工範囲を調整してください')
  p.history.push(ops[op])
 }
 function bond(){
  let a=selected,b=obj.other-1,p=w.parts[a],q=w.parts[b]
  if(!q||a===b)throw Error('別の相手部材を選んでください')
  let j=connection(joins[jt],p,q,obj)
  const A=placedBounds(p),B=placedBounds(q)
  let gap=O.map((_,i)=>max(0,A.lo[i]-B.hi[i],B.lo[i]-A.hi[i]))
  if(norm(gap)>max(j.width||0,obj.diameter,2)&&jt<9)throw Error('部材を近づけてください')
  j.anchor=O.map((_,i)=>(max(A.lo[i],B.lo[i])+min(A.hi[i],B.hi[i]))/2)
  j.a=a;j.b=b;j.angle=0;j.omega=0;j.rest=norm(sub(A.mid,B.mid));j.k=obj.stress
  if(jt<3){
   fitWeld(p,q,j)
   for(let q of [p,w.parts[b]]){
    addHeat(q,nearestThermalCell(q,j.anchor),j.Jmm*j.length/2)
   }
  }
  jointSetup(w,j);w.links.push(j)
 }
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
 function button(t,x,y,w,h,fn,active=false,size=14){
  if(entries){entries.push({t:String(t).replace(/  +(Enter|V)$/,''),y:y+h/2,w,fn,active});return}
  let over=mx>=x&&mx<x+w&&my>=y&&my<y+h
  rect(x,y,w,h,active?hot:over?'#435361':dim,5)
  txt(t,x+w/2,y+h/2,size,active?'#18212b':pal.text,'center',active,w-5)
  hit.push({x,y,w,h,fn,t})
 }
 function field(o,k,label,step=1,low=-1000,high=1000,y=0,x=R+16,width=272){
  function change(val){
   val=clip(val,low,high)
   if(o===part().pos){
    let d=O.slice();d[Number(k)]=val-o[k]
    act(()=>displace(w,rigidIsland(w,selected),d))
   }else if(o===part()&&k==='a')act(()=>spin(w,selected,val-o[k]))
   else{if(o===w)checkpoint();o[k]=val}
  }
  let edit=()=>host.ask(label,o[k],val=>{
   if(val!==''&&Number.isFinite(+val))change(+val)
  })
  txt(label,x,y+13,13,muted,'left',false,width-136)
  let b=x+width-131
  button('−',b,y,27,26,()=>change(o[k]-step))
  button(+o[k].toFixed(3),b+30,y,71,26,edit,false,13)
  button('+',b+104,y,27,26,()=>change(o[k]+step))
 }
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
    row('＋   作業台に追加',()=>act(()=>{w.parts.push(stock(mat,obj.len,obj.high,obj.wide,[0,0,-165]));choose(w.parts.length-1)}),true)
    pair('複製','撤去',duplicate,removePart)
    break
   case 1:
    grid(ops,op,i=>op=i)
    fieldAt('x','加工点 X  mm',snap||.1);fieldAt('z','加工点 Z  mm',snap||.1)
    fieldAt('angle','方向  °',5,-180,180)
    if([0,1,3,4,7,8].includes(op))fieldAt('rise',[3,8].includes(op)?'上面から Y  mm':'中央から Y  mm',.5,-800,800)
    if([0,1,3,4,7].includes(op))fieldAt('tilt','傾斜  °',5,-90,90)
    if([1,3,7].includes(op))fieldAt('r','半径  mm',1,.5,100)
    if(op===2)fieldAt('deg','曲げ角  °',5,-150,150)
    if(op===5)fieldAt('joule','打撃仕事  J',10,1,5000)
    if(op===7)fieldAt('step','ピッチ  mm',.25,.5,10)
    if(op===6||op===8){fieldAt('len','長さ  mm',5,2,600);fieldAt('wide','幅  mm',5,2,500)}
    if(op===3||op===8)fieldAt('deep','深さ・積層厚  mm',1,.2,200)
    row(ops[op]+'する  Enter',()=>act(process,ops[op]+'しました'),true)
    text('クリックで加工点を指定・ドラッグで移動')
    title('寸法と位置')
    text(s.size.map(a=>fmt(a)).join(' × ')+' mm   ( X / Y / Z )',pal.text)
    text('重心  '+s.com.map(a=>fmt(a)).join(' , ')+' mm')
    fieldAt('a','回転  rad',PI/12,-7,7,p)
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
    text('右ドラッグ  視点   /   ホイール  拡大')
    text('WASD  歩く   /   F  選択部材に戻る')
    text('Ctrl+Z  戻す   /   Space  通電')
    text('F8  10秒間の描画速度を記録')
    break
  }
 }

 function duplicate(){act(()=>choose(appendModule(w,moduleOf(w,selected),[0,0,stats(part()).size[2]+5])))}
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
 function preview(p,s){
   if(tab===1){
    const point=q=>g.project(worldPoint(p,[q[0],s.size[1]+5,q[2]]))
    let c=[obj.x,0,obj.z],a=point(c),n=rot(Z,obj.angle*rad)
    let inclined=[1,3,7].includes(op),axis=rot(X,obj.angle*rad),slope=cos(obj.tilt*rad)
    if(inclined&&abs(slope)>.05){
     const dy=op===3?obj.deep/2-obj.rise:s.size[1]/2-obj.rise
     c=add(c,mul(axis,dy*Math.tan(obj.tilt*rad)));a=point(c)
    }
    if(a[0]>0&&a[0]<vw&&a[1]>0&&a[1]<vh){
     ctx.save();ctx.beginPath();ctx.rect(L,top,vw,vh);ctx.clip()
     if([0,2,4,5].includes(op)){
      let b=point(add(c,mul(n,220))),d=point(add(c,mul(n,-220)))
      ctx.setLineDash([6,5]);stroke(L+b[0],top+b[1],L+d[0],top+d[1],hot,2);ctx.setLineDash([])
     }else if(op===8){
      let pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([dx,dz])=>g.project(worldPoint(p,add([c[0],s.size[1]+3+obj.rise,c[2]],rot([dx*obj.len/2,0,dz*obj.wide/2],obj.angle*rad)))))
      let prev=pts.at(-1)
      for(let q of pts){stroke(L+prev[0],top+prev[1],L+q[0],top+q[1],teal,2);prev=q}
     }else if([1,3,7].includes(op)){
      const rim=t=>point(add(c,add(mul(axis,obj.r*cos(t)/max(.05,slope)),mul(n,obj.r*sin(t)))))
      let b=rim(0)
      for(let j=1;j<=32;j++){let d=rim(j*PI/16);stroke(L+b[0],top+b[1],L+d[0],top+d[1],hot,2);b=d}
     }
     let x=L+a[0],y=top+a[1]
     rect(x-4,y-4,8,8,hot,4);rect(x+10,y-26,114,24,body,3);txt(fmt(obj.x,1)+' , '+fmt(obj.z,1),x+17,y-14,12,hot)
     ctx.restore()
    }
   }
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
   if(!rolling&&!walk)preview(part(),stats(part()))
   monitor()
   if(ruler)for(let q of ruler){let [x,y]=g.project(q);rect(x-5,y-5,10,10,teal,5)}
   return
  }
  hit=[]
  rect(0,0,W,top,body);rect(0,top,L,vh,body);rect(R,top,W-R,vh,panel);rect(0,bottom,W,H-bottom,body)
  for(let i=0;i<3;i++)stroke(20+i*9,46,30+i*9,19,hot,5)
  txt('FORGE',63,31,24,pal.text,'left',true);txt('工作室',160,33,14,muted)
  button('自由工作',240,15,90,36,leaveLab,!challenge&&!help)
  button('ガイド',336,15,85,36,()=>{help=!help;challenge=guideOpen=false},help&&!challenge)
  button('課題',427,15,75,36,()=>{challenge=help=true;guideOpen=false},challenge)
  button('戻す',W-334,15,86,36,back)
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
  if(!rolling){
   button(ruler?'計測を終了':'2点計測  M',R-262,top+16,112,35,()=>ruler=ruler?null:[],!!ruler,13)
   if(ruler){
    let pts=ruler.map(g.project)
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
   for(let [i,q] of w.parts.entries())if(w.parts.length>1&&!(tab===1&&i===selected)){
    let b=stats(q),pt=g.project(worldPoint(q,[b.mid[0],b.size[1]+3,b.mid[2]]))
    if(pt[0]>22&&pt[0]<vw-22&&pt[1]>58&&pt[1]<vh-55){
     rect(L+pt[0]-17,top+pt[1]-11,34,22,i===selected?'#fc944de6':'#15212bdb',4)
     txt(name(i),L+pt[0],top+pt[1],12,i===selected?body:pal.text,'center',true)
    }
   }
  }
  if(!rolling&&!walk){
   let p=part(),s=stats(p)
   preview(p,s)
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
  txt(rolling?'↑ ↓ 前後   ← → 操舵   V 映像   Esc 帰還':'右ドラッグ  視点    ホイール  拡大    WASD  歩く',470,bottom+27,13,muted,'left',false,W-605)
  txt(fps+' fps',W-20,bottom+27,13,teal,'right')
  if(timer>0&&!help&&!rolling){let x=(L+R)/2;rect(x-190,bottom-98,380,34,body,5);txt(toast,x,bottom-81,14,hot,'center',true,364)}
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
  let signature=w.parts.map(p=>[stats(p),p.a,...p.pos,p.broken,...p.T,...(p.oxide2||[])])
  let staticWork=k===cache&&workCache&&signature.length===workState.length&&signature.every((s,i)=>s.every((v,j)=>v===workState[i][j]))
  if(!staticWork)workCache=null
  if(k!==cache){
   g.look(pos,aim,rolling||walk?65:compact?2*Math.atan(Math.tan(24*rad)*max(1,vh/vw))/rad:48);if(rolling)simpleRoom(g);else room(g,true)
   if(!rolling){base=g.save(base);cache=k}else cache=null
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
   drawParts(g,w,false,'body');workCache=bodyBuffer=g.save(bodyBuffer);workState=signature
  }
  if(repaint){
   if(staticWork)g.load(workCache)
   drawParts(g,w,rolling,rolling?'all':'fixtures')
   fixtureState=fixtures
  }
  if(repaint||!host.surface)sceneCtx.putImageData(image,L,top)
  hud()
 }
 function down(x,y,right=false){
  mx=x;my=y
  for(let b of [...hit].reverse())if(x>=b.x&&y>=b.y&&x<b.x+b.w&&y<b.y+b.h){
   try{b.fn()}catch(e){info(e.message)}return
  }
  if(help||rolling||x<L||y<top||x>=R||y>=bottom)return
  if(ruler&&!right){
   let q=g.pick(x-L,y-top)
   if(q){if(ruler.length===2)ruler=[];ruler.push(q)}
   return
  }
  let idx=g.ids[Math.floor(y-top)*vw+Math.floor(x-L)]-1
  if(walk&&!right&&idx>=0){choose(idx);focus();return}
  if(right||idx<0||walk){drag={x,y,A,B};return}
  choose(idx)
  let p=part(),s=stats(p),h=p.pos[1]+s.size[1]+3,q=g.ray(x-L,y-top,h),d=rot(sub(q,p.pos),-p.a)
  let fix=a=>snap?round(a/snap)*snap:+a.toFixed(2)
  obj.x=fix(d[0]);obj.z=fix(d[2])
  drag={x,y,h,q,pos:p.pos.slice(),fix}
 }
 function move(x,y){
  mx=x;my=y
  if(!drag)return
  let d=drag
  if(!d.q){A=d.A-(x-d.x)*.008;B=clip(d.B+(y-d.y)*.008,walk?-1.4:.05,1.55);return}
  if(hypot(x-d.x,y-d.y)<4)return
  if(!d.saved){checkpoint();d.saved=true}
  let delta=sub(g.ray(x-L,y-top,d.h),d.q)
  displace(w,rigidIsland(w,selected),sub(add(d.pos,delta.map(d.fix)),part().pos))
 }
 function press(k,on,ctrl=false){
  k=k.toLowerCase().replace('arrow','')
  key[k]=on?1:0
  if(!on)return
  if(k==='v'&&rolling)fpvMode=!fpvMode
  else if(k==='m'&&!rolling)ruler=ruler?null:[]
  else if(k==='f8')benchmark=benchmark?null:{ms:0,times:[],W,H}
  else if(ctrl&&k==='z')back()
  else if(k==='f'||k==='escape'){help=false;ruler=null;focus()}
  else if(k===' ')run()
  else if(k==='enter'&&tab===1&&!help)act(process,ops[op]+'しました')
  else if('wasd'.includes(k)&&!rolling){if(!walk){walk=true;B=.25;A=0}}
  else if(k==='tab')choose(selected+1)
  else if(k==='delete')removePart()
 }
 function controls(){
  entries=[]
  menu()
  let items=entries;entries=null
  let advice=guideOpen?guidance(w,lesson,selected,playing,rolling,experiments):null
  let readout=ruler?(ruler.length===2?fmt(norm(sub(...ruler)),2)+' mm':'測る面を2点タップ'):timer>0?toast:materials[part().mat].name+'   '+fmt(stats(part()).mass,3)+' kg   '+fmt(max(...part().T))+' ℃'
  return {items,readout,tab,rolling,playing,walk,fpvMode,ruler:!!ruler,advice,lab:!!originalBench,snap,selected,count:w.parts.length,scope:w.scope,
   invoke(fn){try{fn()}catch(e){info(e.message)}},
   select:i=>{tab=i},choose,back,run,focus,
   start:i=>{lesson=i;openLab()},leaveLab,
   view:(a,b)=>{focus();A=a;B=b},
   snapNext:()=>snap=({0:1,1:5,5:10,10:0})[snap],
   home:()=>{focus();ruler=null},
   walkOn:()=>{walk=true;A=0;B=.25;ruler=null},
   save:()=>{host.save('w'+obj.slot,serialize(w));info('保存しました')}
  }
 }
 function resize(width,height){
  if(!compact||width===W&&height===H)return
  W=R=vw=canvas.width=width;H=bottom=vh=canvas.height=height
  if(host.surface){host.surface.width=W;host.surface.height=H}
  image=sceneCtx.createImageData(W,H);g=raster(W,H,new Uint32Array(image.data.buffer))
  cache=base=workCache=bodyBuffer=fixtureState=null
 }
 function pan(dx,dy,ratio){
  if(walk||rolling)return
  let span=2*D*Math.tan(24*rad)/min(vw,vh)
  target=add(target,rot([-dx*span,dy*span*cos(B),-dy*span*sin(B)],-A))
  D=clip(D/ratio,70,4000)
 }
 return {controls,resize,pan,render,down,move,up:()=>drag=null,press,wheel:d=>D=clip(D*exp(d*.001),70,4000),world:()=>w,buttons:()=>hit}
}
if(typeof document!=='undefined'&&!new URLSearchParams(location.search).has('bench')){
 document.title='FORGE | 風の開拓地'
 launchAdventure(document.getElementById('screen'))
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
 function resize(){
  let s=max(1120/innerWidth,760/innerHeight)
  canvas.width=round(innerWidth*s);canvas.height=round(innerHeight*s)
 }
 const touch=new URLSearchParams(location.search).get('touch')==='1'||navigator.maxTouchPoints>0||innerWidth<850
 if(touch)canvas.width=canvas.height=400
 else resize()
 const surface=createCanvas(canvas.width,canvas.height)
 canvas.before(surface)
 surface.style.cssText='position:fixed;inset:0;pointer-events:none'
 canvas.style.cssText='position:relative'
 const host={touch,surface,goWild:()=>{location.search=''},record:report=>{
  const link=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}))
  link.href=url;link.download='Forge-timing.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 },canvas:createCanvas,edit:editor,ask:(t,v,f)=>{let a=prompt(t,v);if(a!==null)f(a)},save:(k,s)=>localStorage.setItem('forge1:'+k,s),load:k=>{let s=localStorage.getItem('forge1:'+k);if(!s)throw Error('このスロットには保存がありません');return s}}
 let app=game(canvas,host),last=performance.now()
 if(touch)mountTouch(app,canvas,surface)
 else{
 const coords=e=>[e.clientX*canvas.width/innerWidth,e.clientY*canvas.height/innerHeight]
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);app.down(...coords(e),e.button!==0)}
 canvas.onpointermove=e=>app.move(...coords(e));canvas.onpointerup=canvas.onpointercancel=app.up
 canvas.oncontextmenu=e=>e.preventDefault();canvas.onwheel=e=>app.wheel(e.deltaY)
 }
 window.onkeydown=e=>{if(document.querySelector('dialog'))return;if(e.key==='Tab'||e.key===' ')e.preventDefault();if(!e.repeat)app.press(e.key,true,e.ctrlKey||e.metaKey)}
 window.onkeyup=e=>app.press(e.key,false)
 window.onblur=()=>{for(let k of ['w','s','a','d','up','down','left','right'])app.press(k,false)}
 function update(time){let elapsed=max(0,(time-last)/1000);last=time;app.render(min(elapsed,.05),elapsed);requestAnimationFrame(update)}
 requestAnimationFrame(update)
}
