// The adventure's controls, camera and 2D overlay. The 3D picture comes from host.view (view3d.js),
// which only reads the state; without one (node tests) everything else still runs.
const settingsDefault={quality:'auto',shadow:1,grass:1,explosion:1,dust:1,muzzle:1,shake:1,bgm:1,sfx:1}
const settingsLight={quality:'low',shadow:0,grass:0,explosion:0,dust:0,muzzle:0,shake:0}
function adventure(canvas,host){
 const c=canvas.getContext('2d'),navy='#112433',mint='#79edcd',gold='#ffc56c',paper='#f7fcff',muted='#bdd2dc',red='#ff6f5c',cyan='#5ee6e0'
 const colors=['#9fe797','#ffc170','#7eecff']
 const view=host.view||{draw(){},resize(){},settings(){},event(){},clear(){}},audio=host.audio
 let s=wildScene(),page=host.title?'title':'',keys={},hit=[],touches=new Map(),messages=[],floats=[],time=0,autoSave=0
 let H=600,W=800,fitK=1,inT=0,inR=0,inB=0,inL=0,orbit=0,pitch=.27,zoom=1,quiet=0,selected=0,slot=7,picked=false,saveFail=false,resumed=false,back=''
 let camA=0,camY=0,cam,shake=0,buildYaw=.55,buildPitch=.78,mapImage
 let nearSlot=[7,10,4,6,8,1,13,3,5,9,11,0,2,12,14]
 let storage='windward-v1',set={...settingsDefault}
 try{
  let loaded=JSON.parse(host.load(storage)||'null')
  if(loaded?.version===1&&loaded?.slots?.length===15){s=loaded;resumed=true}
 }catch{}
 try{Object.assign(set,JSON.parse(host.load(storage+'-settings')||'{}'))}catch{}
 camA=s.a;camY=groundWild(s.x,s.z)+s.y
 function applySettings(change){
  Object.assign(set,change)
  try{host.save(storage+'-settings',JSON.stringify(set))}catch{}
  view.settings(set);audio?.settings(set)
  if(!set.shake)shake=0
 }
 applySettings({})
 function save(){
  try{host.save(storage,JSON.stringify(s));saveFail=false}catch{saveFail=true}
 }
 function jolt(k){if(set.shake)shake=min(1,shake+k)}
 function event(msg,type,o){
  if(msg&&!(type==='loot'&&o)){messages.push({msg,end:time+2.6});if(messages.length>2)messages.shift()}
  if(type){audio?.play(type);view.event(type,o,s)}
  if(type==='loot'&&o){floats.push({text:lootNames[o.type]+' +'+o.amount,col:colors[o.type],x:o.x,y:o.y+2.4,z:o.z,t:-floats.length*.12});if(floats.length>6)floats.shift()}
  if(type==='kill')jolt(max(0,(o.boss?.9:.55)-wd(o,s)/90))
  if(type==='hit')jolt(.45)
  if(type==='bump')jolt(.4)
  if(type==='win'){page='win';jolt(.3);save()}
 }
 // w and h are the visible size; inset is what the notch and home bar cover (top, right, bottom, left).
 // Screens too short or narrow for the controls get a proportionally smaller overlay.
 function resize(w,h,inset=[0,0,0,0]){
  let turned=(w<h)!==(W<H)||abs(w-W*fitK)>1
  let [t,r,b,l]=inset,high=h-t-b,wide=w-l-r
  fitK=w<h?min(1,high/530,wide/350):min(1,high/330,wide/600)
  fitK=max(.45,fitK)
  W=w/fitK;H=h/fitK;inT=t/fitK;inR=r/fitK;inB=b/fitK;inL=l/fitK
  let scale=min(2,host.dpr||1,2200/max(w,h))
  canvas.width=round(w*scale);canvas.height=round(h*scale)
  c.setTransform(scale*fitK,0,0,scale*fitK,0,0)
  view.resize(w,h,host.dpr||1)
  // A browser bar sliding in or out must not drop the stick that is being held.
  if(turned)reset()
 }
 function reset(){keys={};touches.clear()}
 const right=()=>W-inR,base=()=>H-inB
 const tall=()=>W<H,compact=()=>H<500

 // ---- camera: the same numbers drive the 3D view and the overlay's projection
 function camera(dt){
  let stats=wildStats(s),ride=stats.drive||stats.thrust,floor=groundWild(s.x,s.z)
  let turn=Math.atan2(sin(s.a-camA),cos(s.a-camA))
  camA+=turn*(dt?min(1,dt*7):0);camY+=(floor+s.y-camY)*(dt?min(1,dt*10):0)
  if(abs(floor+s.y-camY)>6||abs(turn)>2.5){camY=floor+s.y;camA=s.a}
  if(page==='build'){
   let lens=H/(2*Math.tan(20*rad)),pw=tall()?0:panelWidth(),aw=W-pw,ah=tall()?H-sheetHeight()-60-inT:H-20
   let wide=s.slots.includes(3)||selected===3?9.4:4.6
   let d=max(wide*lens/aw,5.4*lens/ah)
   let a=s.a+buildYaw,aim=[s.x,floor+s.y+1,s.z],flat=d*cos(buildPitch)
   cam={eye:[s.x-sin(a)*flat,aim[1]+d*sin(buildPitch),s.z+cos(a)*flat],aim,fov:40,
    shiftX:pw/2/W,shiftY:tall()?(H/2-(60+inT+H-sheetHeight())/2)/H:0}
   return cam
  }
  if(page==='title'){
   let a=time*.09+.6,d=tall()?13:11
   return cam={eye:[s.x-sin(a)*d,floor+s.y+3.4,s.z+cos(a)*d],aim:[s.x,floor+s.y+2.6,s.z],fov:tall()?62:52}
  }
  let a=camA+orbit,h=camY
  let range=(ride?9.4:6.6)*zoom*(tall()?1.3:1)
  let eye
  // Pull the camera in when a wall or tower would get between it and the player.
  for(let k of [1,.78,.56,.38]){
   let flat=range*k*cos(pitch)
   eye=[s.x-sin(a)*flat,h+1.5+range*k*sin(pitch),s.z+cos(a)*flat]
   if(!solidPush(eye[0],eye[2],eye[1]-groundWild(eye[0],eye[2]),.5))break
  }
  eye[1]=max(eye[1],groundWild(eye[0],eye[2])+1)
  let aim=[s.x,h+(tall()?2.3:1.9),s.z]
  let j=shake*shake*.5,dx=sin(time*71)*j,dy=sin(time*53+1)*j
  return cam={eye:[eye[0]+dx,eye[1]+dy,eye[2]],aim:[aim[0]+dx*.6,aim[1]+dy*.6,aim[2]],fov:(tall()?64:54)+min(11,abs(s.v)*.28)}
 }
 function project(p){
  let f=unit(sub(cam.aim,cam.eye)),r=unit(cross(f,Y)),up=cross(r,f),d=sub(p,cam.eye),z=dot(d,f)
  if(z<=.2)return [0,0,-1]
  let lens=H/(2*Math.tan(cam.fov*rad/2))
  return [W/2+dot(d,r)*lens/z-(cam.shiftX||0)*W,H/2-dot(d,up)*lens/z-(cam.shiftY||0)*H,z]
 }

 // ---- drawing helpers
 function rect(x,y,w,h,col,r=10,line){
  c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,min(r,w/2,h/2));c.fill()
  if(line){c.strokeStyle=line;c.lineWidth=1.5;c.stroke()}
 }
 const font=(size,bold)=>(bold?'bold ':'')+size+'px "Noto Sans CJK JP","Hiragino Sans",system-ui,sans-serif'
 function label(t,x,y,size=14,col=paper,align='left',width=W,bold=true){
  c.fillStyle=col;c.font=font(size,bold)
  c.textAlign=align;c.textBaseline='middle';c.fillText(String(t),x,y,max(1,width))
 }
 function wrap(text,width,size){
  c.font=font(size,true)
  let lines=[''],parts=String(text).split(/(?<=[。、 　])/)
  for(let p of parts){
   if(c.measureText(lines.at(-1)+p).width<=width||!lines.at(-1)){lines[lines.length-1]+=p}else lines.push(p)
  }
  return lines.flatMap(l=>{
   // A long run is cut into lines of similar length, so no single character is left over.
   let n=Math.ceil(c.measureText(l).width/width),each=Math.ceil(l.length/max(1,n)),out=[]
   for(let ch of l){if(!out.length||out.at(-1).length>=each||c.measureText(out.at(-1)+ch).width>width)out.push(ch);else out[out.length-1]+=ch}
   return out
  })
 }
 function dotAt(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill()}
 function ringAt(x,y,r,col,width=2){c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.arc(x,y,r,0,2*PI);c.stroke()}
 // Icons are drawn in a 24×24 box centred on the origin; an image in assets/ replaces the drawing.
 function icon(name,x,y,size,col){
  let img=host.icon?.(name)
  if(img){c.drawImage(img,x-size/2,y-size/2,size,size);return}
  c.save();c.translate(x,y);c.scale(size/24,size/24)
  c.strokeStyle=c.fillStyle=col;c.lineWidth=2.3;c.lineCap=c.lineJoin='round'
  const path=(pts,close,fill)=>{c.beginPath();pts.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));if(close)c.closePath();fill?c.fill():c.stroke()}
  const circ=(a,b,r,fill)=>{c.beginPath();c.arc(a,b,r,0,7);fill?c.fill():c.stroke()}
  const draw={
   attack:()=>{circ(0,0,7);circ(0,0,2,1);for(let [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])path([[a*5,b*5],[a*11,b*11]])},
   build:()=>{path([[-8,8],[2,-2]]);c.lineWidth=2.3;c.beginPath();c.arc(5,-5,5.5,-.1,PI*1.6);c.stroke()},
   auto:()=>{c.beginPath();c.arc(0,0,8,.5,PI*1.75);c.stroke();path([[4,-10],[9,-6],[3,-4]],1,1);circ(0,0,2.4,1)},
   takeoff:()=>{path([[-10,9],[10,9]]);path([[-8,3],[7,-6]]);path([[1,-8],[9,-7],[5,0]])},
   land:()=>{path([[-10,9],[10,9]]);path([[-8,-7],[6,3]]);path([[8,-4],[8,4],[0,4]])},
   up:()=>path([[-8,4],[0,-5],[8,4]]),down:()=>path([[-8,-4],[0,5],[8,-4]]),
   cruise:()=>path([[0,-10],[8,9],[0,4],[-8,9]],1,1),
   menu:()=>{for(let b of [-6,0,6])path([[-8,b],[8,b]])},
   heart:()=>{c.beginPath();c.moveTo(0,8);c.bezierCurveTo(-13,0,-9,-11,0,-4);c.bezierCurveTo(9,-11,13,0,0,8);c.fill()},
   wood:()=>{c.save();c.rotate(-.6);c.beginPath();c.roundRect(-10,-5,20,10,4);c.fill();c.fillStyle='#8a5a39';circ(6,0,2.6,1);c.restore()},
   iron:()=>path([[-9,6],[-6,-5],[2,-9],[9,-2],[7,7],[-1,9]],1,1),
   crystal:()=>path([[0,-11],[7,-3],[4,9],[-4,9],[-7,-3]],1,1),
   part0:()=>{circ(-7,0,4.5);circ(7,0,4.5);path([[-2,0],[2,0]])},
   part1:()=>{c.strokeRect(-9,-4,15,11);path([[6,1],[11,1]]);for(let a of [-6,-2,2])path([[a,-8],[a,-4]])},
   part2:()=>{path([[-9,8],[5,8]]);c.beginPath();c.arc(-2,6,6,PI,0);c.stroke();path([[0,1],[10,-8]])},
   part3:()=>path([[0,-8],[3,-1],[11,3],[11,6],[2,4],[0,9],[-2,4],[-11,6],[-11,3],[-3,-1]],1,1),
   part4:()=>{circ(0,0,2.4,1);for(let i=0;i<3;i++){c.save();c.rotate(i*PI*2/3);c.beginPath();c.ellipse(0,-6.5,2.8,5.2,0,0,7);c.fill();c.restore()}},
   part5:()=>path([[0,-10],[9,-6],[7,4],[0,10],[-7,4],[-9,-6]],1),
   part6:()=>{c.lineWidth=4.5;c.beginPath();c.moveTo(-6,-8);c.lineTo(-6,1);c.arc(0,1,6,PI,0,true);c.lineTo(6,-8);c.stroke()},
   part7:()=>{c.lineWidth=5;path([[0,-7],[0,7]]);path([[-7,0],[7,0]])}
  }
  draw[name]?.()
  c.restore()
 }
 function btn(t,x,y,w,h,fn,on=false,sz=14){
  rect(x,y,w,h,on?gold:'#16334aee',12,on?'#fff3':'#ffffff22')
  label(t,x+w/2,y+h/2,sz,on?navy:paper,'center',w-10)
  hit.push({t,x,y,w,h,fn})
 }
 function round_(t,name,x,y,r,fn,on=false,caption=t,pulse){
  dotAt(x,y+2,r,'#0004');dotAt(x,y,r,on?'#ffc56cf2':'#10293ce0');ringAt(x,y,r-1,on?'#fff8':'#ffffff38')
  if(pulse)ringAt(x,y,r+3+sin(time*5)*2,gold,3)
  icon(name,x,y-(caption?6:0),r*(caption?.82:1),on?navy:paper)
  if(caption)label(caption,x,y+r*.52,max(9,r*.29),on?navy:paper,'center',r*1.7)
  hit.push({t,x:x-r,y:y-r,w:r*2,h:r*2,fn})
 }
 function chips(x,y,w,values){
  for(let i=0;i<3;i++){
   let a=x+(w+6)*i
   rect(a,y,w,26,'#0d2436d8',13)
   icon(['wood','iron','crystal'][i],a+15,y+13,15,colors[i]);label(values[i],a+w-10,y+13,13,paper,'right',w-30)
  }
 }
 function menu(p){
  if(p==='settings')back=page
  page=p;reset();save()
  if(p==='build'){
   selected=[0,1,2,3,4,6,5,7].find(i=>!s.slots.includes(i))??2
   picked=false;slot=suggest(selected)
   buildYaw=.55;buildPitch=.78
  }
 }
 // The free mount that leaves the machine best balanced for part k.
 function suggest(k){
  let best=slot,score=Infinity
  for(let i of nearSlot)if(s.slots[i]<0){
   let slots=s.slots.slice();slots[i]=k
   let b=wildBalance({slots}),v=hypot(b.x,b.z)
   if(v<score-.005){score=v;best=i}
  }
  return best
 }
 function craft(k){
  try{
   installWild(s,slot,k)
   event(k<0?'解体して資源を返却':modulesWild[k][0]+'を装着','loot')
   selected=[0,1,2,3,4,6,5,7].find(i=>!s.slots.includes(i))??2
   picked=false;if(k>=0)slot=suggest(selected)
   save()
  }catch(e){event(e.message)}
 }

 // ---- in-play overlay
 function radar(x,y,r){
  dotAt(x,y,r,'#0d2436d0');ringAt(x,y,r-1,'#ffffff40')
  c.save();c.beginPath();c.arc(x,y,r-3,0,2*PI);c.clip()
  function ping(p,color,size,edge=false){
   let dx=p.x-s.x,dz=p.z-s.z,k=r/(edge?max(60,hypot(dx,dz)*1.14):60)
   dotAt(x+dx*k,y+dz*k,size,color)
  }
  for(let o of wildSolids)if(o.hx)ping(o,paper,3.5)
  for(let n of wildPickups(s,60))ping(n,colors[n.type],1.7)
  for(let e of s.enemies)ping(e,red,3.4)
  ping(wildTarget(s),gold,4.5,true)
  c.translate(x,y);c.rotate(s.a);c.beginPath();c.moveTo(0,-8);c.lineTo(5.5,6);c.lineTo(0,3);c.lineTo(-5.5,6);c.fillStyle=paper;c.fill();c.restore()
  hit.push({t:'地図',x:x-r,y:y-r,w:r*2,h:r*2,fn:()=>menu('map')})
 }
 let markerBox=null
 function marker(){
  markerBox=null
  let q=wildTarget(s),dist=round(wd(s,q))
  if(dist<9)return
  let [x,y,z]=project([q.x,groundWild(q.x,q.z)+(q.y?q.y-groundWild(q.x,q.z):11),q.z])
  let top=inT+(compact()?86:tall()?200:150),bottom=max(top,base()-(compact()?120:300)),left=inL+30,edge=right()-30
  let on=z>0&&x>left&&x<edge
  if(on)y=clip(y,top,bottom)
  else{
   let a=Math.atan2(q.x-s.x,s.z-q.z)-camA-orbit;a=Math.atan2(sin(a),cos(a))
   x=a>0?edge:left;y=clip(H*.36,top,bottom)
  }
  c.save();c.translate(x,y)
  if(on){c.rotate(PI/4);c.fillStyle=gold;c.fillRect(-7,-7,14,14);c.strokeStyle=navy;c.lineWidth=2;c.strokeRect(-7,-7,14,14)}
  else{let k=x>W/2?1:-1;c.fillStyle=gold;c.beginPath();c.moveTo(k*14,0);c.lineTo(-k*6,-11);c.lineTo(-k*6,11);c.fill()}
  c.restore()
  c.font=font(12,true)
  let text=q.name+'  '+dist+' m',w=c.measureText(text).width+18,tx=clip(x-w/2,inL+8,right()-w-8)
  markerBox=[tx,y-10,w,46]
  rect(tx,y+14,w,22,'#0d2436cc',11);label(text,tx+w/2,y+25,12,paper,'center')
 }
 function worldLabels(dt){
  for(let e of s.enemies){
   let [x,y,z]=project([e.x,groundWild(e.x,e.z)+e.y+(e.boss?2.6:1.35),e.z])
   if(z<=0||wd(e,s)>47)continue
   let w=e.boss?90:44
   // Keep the boss bar and name clear of the goal marker.
   if(e.boss&&markerBox){
    let [mx,my,mw,mh]=markerBox
    if(x+60>mx&&x-60<mx+mw&&y+8>my&&y-20<my+mh)y=my-12
   }
   rect(x-w/2,y,w,7,'#0d2436e0',3);rect(x-w/2+1,y+1,(w-2)*e.hp/e.max,5,red,2)
   if(e.boss)label('ストームガード',x,y-12,12,paper,'center')
  }
  if(s.travel<25)for(let o of wildPickups(s,11)){
   let [x,y,z]=project([o.x,o.y+(o.type?2.5:4.4),o.z])
   if(z>0&&y>120&&x>28&&x<W-28){rect(x-24,y-11,48,22,'#0d2436c0',11);label(lootNames[o.type],x,y,11,colors[o.type],'center')}
  }
  floats=floats.filter(f=>(f.t+=dt)<1.3)
  for(let f of floats)if(f.t>0){
   let [x,y,z]=project([f.x,f.y,f.z])
   if(z<=0){x=W/2;y=H*.55}
   x=clip(x,50,W-50);y=clip(y,100,H-100)-f.t*44
   c.globalAlpha=min(1,(1.3-f.t)*2.5)
   c.font=font(15,true);c.textAlign='center';c.textBaseline='middle';c.lineWidth=4;c.strokeStyle=navy;c.strokeText(f.text,x,y)
   label(f.text,x,y,15,f.col,'center')
   c.globalAlpha=1
  }
 }
 function hud(dt){
  let m=wildStats(s),ride=m.drive||m.thrust,small=compact()
  marker();worldLabels(dt)
  // status card
  let L=inL,T=inT,R=right(),D=base()
  let ww=min(330,small?(R-L)*.42:R-L-104)
  let msg=!s.race&&s.travel<.2?(host.touch?'左下のスティックで前進。近づくと自動で採集':'W で前進、A D で旋回。近づくと自動で採集'):wildGoal(s)
  let lines=wrap(msg,ww-24,12.5).slice(0,2),ch=36+lines.length*17
  rect(L+10,T+10,ww,ch,'#0d2436dd',14)
  lines.forEach((t,i)=>label(t,L+22,T+24+i*17,12.5,paper,'left',ww-24))
  icon('heart',L+27,T+ch-7,13,s.hp<30?red:mint)
  rect(L+40,T+ch-11,ww-96,8,'#ffffff22',4)
  if(s.hp>0)rect(L+40,T+ch-11,(ww-96)*s.hp/m.maxHP,8,s.hp<30?red:mint,4)
  label(s.flags.length+'/4 解放',L+ww,T+ch-7,11,muted,'right')
  chips(L+10,T+ch+16,small?64:min(74,(ww-12)/3),s.bag)
  // top right
  round_('メニュー','menu',R-30,T+30,21,()=>menu('pause'),false,'')
  if(small)radar(R-(m.area?152:100),T+48,38);else radar(R-50,T+104,tall()?40:58)
  // actions
  let X=R-58,Ybase=D-78
  round_('攻撃','attack',X,Ybase,38,'fire',!!keys.fire)
  let nextPart=!m.tires?0:!m.drive?1:!m.gun?2:-1
  round_('組立','build',X,Ybase-84,29,()=>menu('build'),false,host.touch?'組立':'組立 B',nextPart>=0&&modulesWild[nextPart][1].every((v,i)=>v<=s.bag[i]))
  round_('自動射撃','auto',X-78,Ybase+12,27,()=>{s.auto=!s.auto},s.auto,s.auto?'自動 ON':'自動 OFF')
  if(!s.race)round_('案内','cruise',X-76,Ybase-57,26,()=>s.cruise=!s.cruise,s.cruise,s.cruise?'停止':'案内')
  if(m.area){
   round_(s.flight?'着陸':'離陸',s.flight?'land':'takeoff',X,Ybase-154,29,()=>{s.flight=!s.flight;if(s.flight)s.alt=24},s.flight)
   if(s.flight){
    let fx=small?X-150:X-68,fy=small?Ybase-36:Ybase-176
    round_('上昇','up',fx,fy,25,'rise',!!keys.rise,'上昇')
    round_('下降','down',fx,fy+56,25,'sink',!!keys.sink,'下降')
   }
  }
  if(host.touch){
   if(abs(orbit)>.12||abs(pitch-.27)>.04||abs(zoom-1)>.1)btn('視点リセット',L+10,T+ch+46,104,28,()=>{pitch=.27;zoom=1;orbit=0},false,12)
   let j=[...touches.values()].find(v=>v.type==='joy')
   dotAt(L+82,D-86,58,'#0d243688');ringAt(L+82,D-86,57,'#ffffff55')
   dotAt(L+82+(j?.dx||0)*38,D-86+(j?.dy||0)*38,25,'#ffffffcc')
   if(s.travel<.2&&!j)ringAt(L+82,D-86,64+sin(time*4)*4,gold,3)
   hit.push({t:'操縦',x:0,y:D-168,w:L+166,h:H-D+168,fn:'joy'})
  }else if(!small&&W>900){
   let text='WASD 移動 ・ Space 攻撃 ・ B 組立 ・ M 地図 ・ F 離着陸'+(s.flight?' ・ Q E 高度':'')+' ・ ドラッグで見回し'
   c.font=font(12,true);let w=min(W-240,c.measureText(text).width+28)
   rect(10,H-42,w,30,'#0d2436b8',15);label(text,24,H-27,12,paper,'left',w-28)
  }
  if(ride){
   let y=host.touch?D-188:D-78
   let speed=round(abs(s.v)*3.6)+' km/h'+(s.y>1?'　高度 '+round(s.y)+' m':'')
   c.font=font(13,true);let w=c.measureText(speed).width+24
   rect(L+12,y,w,28,'#0d2436c8',14);label(speed,L+24,y+14,13,paper)
  }
  if(s.hurt>3.45){
   let g=c.createRadialGradient(W/2,H/2,min(W,H)*.35,W/2,H/2,max(W,H)*.7)
   g.addColorStop(0,'rgba(255,60,40,0)');g.addColorStop(1,'rgba(255,60,40,'+min(.55,(s.hurt-3.45)*1.1)+')')
   c.fillStyle=g;c.fillRect(0,0,W,H)
  }
  if(s.dead)label('工房へ帰還中',W/2,H*.42,26,paper,'center')
 }

 // ---- assembly: the machine is shown in 3D, parts and figures in a sheet beside it
 const sheetHeight=()=>min(292,(H-inT-inB)*.54)+inB,panelWidth=()=>min(380,(W-inL-inR)*.52)+inR
 function slotPoint(i){
  let [x,z]=slotAt(i)
  return project([s.x+x*cos(s.a)-z*sin(s.a),groundWild(s.x,s.z)+s.y+1.3,s.z+x*sin(s.a)+z*cos(s.a)])
 }
 function preview(){
  let a=s.slots.slice()
  if(a[slot]<0)a[slot]=selected
  return a
 }
 function build(){
  let port=tall(),sh=sheetHeight(),pw=panelWidth()
  let x=port?0:W-pw,y=port?H-sh:0,w=port?W:pw-inR,h=(port?sh:H)-inB
  // markers on the machine
  for(let i=0;i<15;i++){
   let [u,v,z]=slotPoint(i),k=s.slots[i]
   if(z<=0)continue
   if(i===slot){ringAt(u,v,17+sin(time*5)*1.5,gold,3);if(k<0){rect(u-26,v-42,52,18,'#0d2436e0',9);label('仮置き',u,v-33,10.5,gold,'center')}}
   else if(k<0){dotAt(u,v,9,'#0d2436a0');ringAt(u,v,9,cyan,1.5);label('＋',u,v+.5,11,paper,'center')}
   else dotAt(u,v,4,mint)
  }
  rect(x,y,W-x,H-y+20,'#0c1f30f4',port?22:0)
  let X=x+12,inner=w-24,Y=y+10+(port?0:inT)
  if(port){
   btn('戻る',W-86,inT+9,76,40,()=>menu(''))
   chips(10,inT+16,min(78,(W-108)/3),s.bag)
  }else{
   label('組み立て',X,Y+17,16,paper)
   btn('戻る',x+w-84,Y,72,34,()=>menu(''))
   chips(inL+10,inT+10,min(74,(W-pw-inL-32)/3),s.bag)
   Y+=40
  }
  let data=modulesWild[selected],old=s.slots[slot],back_=modulesWild[old]?.[1]||O
  let available=data[1].every((v,i)=>v<=s.bag[i]+back_[i])
  let cw=(inner-18)/4,ch=port?min(70,(h-150)/2):min(64,(h-inT-206)/2)
  for(let i=0;i<8;i++){
   let cx=X+(i%4)*(cw+6),cy=Y+Math.floor(i/4)*(ch+6),on=selected===i,cost=modulesWild[i][1]
   rect(cx,cy,cw,ch,on?gold:'#17344a',12,on?'#fff6':'#ffffff1c')
   icon('part'+i,cx+cw/2,cy+ch*.27,min(26,ch*.38),on?navy:paper)
   label(modulesWild[i][0],cx+cw/2,cy+ch*.6,11,on?navy:paper,'center',cw-6)
   let need=cost.map((v,j)=>[v,j]).filter(v=>v[0]),step=min(26,(cw-8)/need.length)
   need.forEach(([v,j],n)=>{
    let a=cx+cw/2+(n-(need.length-1)/2)*step
    icon(['wood','iron','crystal'][j],a-6,cy+ch*.83,10,on?navy:colors[j])
    label(v,a+5,cy+ch*.83,10.5,v>s.bag[j]+back_[j]?(on?'#a3200e':red):on?navy:paper,'center')
   })
   hit.push({t:modulesWild[i][0],x:cx,y:cy,w:cw,h:ch,fn:()=>{selected=i;if(!picked)slot=suggest(i);audio?.play('click')}})
  }
  let ty=Y+ch*2+20
  let after=wildStats({...s,slots:s.slots.map((v,i)=>i===slot?selected:v)})
  label(data[3],X,ty,12,paper,'left',inner)
  let flight=after.area?'・離陸 '+round(after.takeoff*3.6)+' km/h':''
  label('取付後 '+round(after.mass)+' kg・耐久 '+after.maxHP+'・推力 '+round(after.thrust+after.drive)+' N'+flight,X,ty+19,11.5,muted,'left',inner)
  let good=balanceName(after.balance)
  label(good,X,ty+38,11.5,good.endsWith('良好')?mint:gold,'left',inner)
  let by=y+h-56
  btn('外す',X,by,72,46,()=>{if(s.slots[slot]>=0)craft(-1)})
  btn(available?(old>=0?'交換':'取付')+'  '+data[0]:'材料が足りない',X+80,by,inner-80,46,()=>craft(selected),available,15)
 }

 // ---- full-screen pages
 function card(w,h){
  c.fillStyle='#06162480';c.fillRect(0,0,W,H)
  w=min(right()-inL-20,w);h=min(base()-inT-16,h)
  let x=(inL+right()-w)/2,y=(inT+base()-h)/2
  rect(x,y,w,h,'#0f2638f8',20,'#ffffff22')
  return [x,y,w,h]
 }
 function list(items,x,y,w,h,cols){
  let rows=Math.ceil(items.length/cols),r=min(54,h/rows),cw=(w-(cols-1)*8)/cols
  items.forEach(([t,fn,on],i)=>btn(t,x+(i%cols)*(cw+8),y+Math.floor(i/cols)*r,cw,r-7,fn,on,13.5))
 }
 function pause(){
  let cols=H<560?2:1
  let [x,y,w,h]=card(cols>1?560:400,cols>1?340:524)
  label('メニュー',x+18,y+28,19,paper)
  label('撃破 '+s.kills+'　採集 '+s.found+'　解放 '+s.flags.length+'/4'+(saveFail?'　端末保存不可':''),x+18,y+54,12,saveFail?red:muted,'left',w-36)
  list([['冒険に戻る',()=>menu(''),true],['地図と目的地',()=>menu('map')],[s.race?'空の輪をやめる':'空の輪レース'+(s.record?'  '+s.record.toFixed(1)+' 秒':''),race],['設定（演出・音）',()=>menu('settings')],['操作と作り方',()=>menu('help')],['工房へ帰還',()=>{s.race=null;s.x=0;s.z=3;s.v=s.y=s.a=s.vy=0;s.cruise=false;s.flight=false;s.mark=null;s.shots=[];camA=0;menu('')}],['精密工作モード ↗',()=>{save();host.bench?.()}],['冒険を最初から',()=>menu('confirm')]],x+14,y+76,w-28,h-84,cols)
 }
 function race(){
  if(s.race){s.race=null;menu('');return}
  let m=wildStats(s)
  menu('')
  if(!m.area||!m.thrust){event('主翼対と推進器を取り付けよう');return}
  Object.assign(s,{x:0,z:3,a:0,y:0,v:0,vy:0,alt:24,cruise:false,flight:true,mark:null,shots:[],race:{index:0,start:s.t}})
  orbit=0;pitch=.27;zoom=1;camA=0;save();event('前進し続けて離陸。金の輪を順に通過！')
 }
 function settings(){
  let [x,y,w,h]=card(420,452),X=x+14,b=w-28
  label('設定',x+18,y+26,19,paper)
  label('重いと感じたら切ってください',x+w-16,y+27,11,muted,'right',w-100)
  const toggle=(name,key)=>[name+'　'+(set[key]?'ON':'OFF'),()=>applySettings({[key]:set[key]?0:1}),!!set[key]]
  let step=(h-52)/8.2
  list([toggle('爆発','explosion'),toggle('砂ぼこり','dust'),toggle('発射光・噴射','muzzle'),toggle('画面揺れ','shake'),toggle('影','shadow'),toggle('草と花','grass'),toggle('BGM','bgm'),toggle('効果音','sfx')],X,y+48,b,step*4,2)
  label('画質（解像度）',X+4,y+48+step*4+8,12,muted)
  list([['自動','auto'],['高','high'],['軽い','low']].map(([t,v])=>[t,()=>applySettings({quality:v}),set.quality===v]),X,y+48+step*4+20,b,step,3)
  list([['軽量モード',()=>applySettings(settingsLight)],['すべてON',()=>applySettings(settingsDefault)]],X,y+48+step*5+24,b,step,2)
  btn('閉じる',X,y+h-step+2,b,step-10,()=>menu(back==='title'?'title':'pause'))
 }
 function help(){
  let [x,y,w,h]=card(440,480),b=w-32
  label('操作と作り方',x+18,y+28,19,paper)
  let text=['前進して木・岩・青い結晶に近づくと、自動で採集します。','「組立」で部品を選び、機体の＋をタップして「取付」。外すと材料は全て戻ります。','タイヤ対とモーターで走れます。部品を片側に寄せると重心がずれて曲がります。','砲を付けて塔の赤い警備機を倒し、塔の足元へ。','主翼対と推進器で離陸。上昇・下降で高さを変えます。','画面の空いた所をドラッグで見回し、2本指で拡大縮小。']
  let ty=y+62
  for(let t of text){
   let lines=wrap(t,b-16,12.5)
   dotAt(x+20,ty,3,mint)
   for(let l of lines){label(l,x+30,ty,12.5,paper,'left',b-16);ty+=17}
   ty+=7
  }
  btn('閉じる',x+14,y+h-52,w-28,42,()=>menu(''),true)
 }
 function mapPicture(){
  if(mapImage)return mapImage
  mapImage=host.canvas(140,140)
  let ctx=mapImage.getContext('2d'),img=ctx.createImageData(140,140)
  for(let j=0;j<140;j++)for(let i=0;i<140;i++){
   let x=(i/139-.5)*560,z=(j/139-.5)*560,h=groundWild(x,z),lit=1+(h-groundWild(x-3,z-3))*.035
   // Soft, slightly wandering borders between the regions.
   let wx=x+sin(z*.045)*14,wz=z+sin(x*.05)*12,mix=(a,b,k)=>a.map((v,q)=>v+(b[q]-v)*clip(k,0,1))
   let col=mix([140,184,90],[96,150,112],(-55-wx)/22)
   col=mix(col,[188,214,219],(-124-wz)/22);col=mix(col,[214,170,105],(wx-58)/22)
   let k=(j*140+i)*4
   for(let q=0;q<3;q++)img.data[k+q]=clip(col[q]*lit,0,255)
   img.data[k+3]=255
  }
  ctx.putImageData(img,0,0)
  return mapImage
 }
 function map(){
  let [x,y,w,h]=card(460,560),X=x+14,b=w-28
  label('地図　塔を選ぶと道案内',x+18,y+28,16,paper,'left',b)
  let size=min(h-114,b),cx=W/2,cy=y+50+size/2,k=size/560
  c.save();c.beginPath();c.roundRect(cx-size/2,cy-size/2,size,size,14);c.clip()
  c.drawImage(mapPicture(),cx-size/2,cy-size/2,size,size)
  for(let [i,[a,z,n]] of [...towersWild,[0,0,'工房']].entries()){
   let u=cx+a*k,v=cy+z*k,col=i===4?paper:s.flags.includes(i)?cyan:i===s.flags.length?red:'#9a86c8'
   dotAt(u,v,9,navy);dotAt(u,v,6,col)
   if(i===s.flags.length&&i<4)ringAt(u,v,13+sin(time*4)*2,gold)
   c.font=font(11,true);let tw=c.measureText(n).width+10
   rect(u-tw/2,v+11,tw,17,'#0d2436cc',8);label(n,u,v+20,11,paper,'center')
   hit.push({x:u-34,y:v-16,w:68,h:44,t:n,fn:()=>{s.cruise=false;s.mark={x:a,z,name:n};menu('')}})
  }
  c.translate(cx+s.x*k,cy+s.z*k);c.rotate(s.a);c.beginPath();c.moveTo(0,-10);c.lineTo(7,8);c.lineTo(0,4);c.lineTo(-7,8);c.fillStyle=gold;c.fill();c.strokeStyle=navy;c.stroke()
  c.restore()
  btn('目標に戻す',X,y+h-55,b*.55,43,()=>{s.cruise=false;s.mark=null;menu('')})
  btn('閉じる',X+b*.58,y+h-55,b*.42,43,()=>menu(''),true)
 }
 function win(){
  let [x,y,w,h]=card(420,330)
  label(s.flags.length===4?'全域解放！':'塔を解放！',W/2,y+h*.2,30,gold,'center')
  label('撃破 '+s.kills+'　走行 '+round(s.travel)+' m　飛行 '+round(s.air)+' 秒',W/2,y+h*.42,14,paper,'center',w-30)
  label('全資源 +5　耐久を全回復',W/2,y+h*.55,15,mint,'center')
  btn(s.flags.length===4?'自由探索を続ける':'次の塔へ',x+16,y+h*.7,w-32,52,()=>menu(''),true)
 }
 function confirm_(){
  let [x,y,w,h]=card(400,220)
  label('進行を消して最初から始めますか？',W/2,y+48,15,paper,'center',w-24)
  list([['キャンセル',()=>menu('pause'),true],['進行を消して開始',()=>{s=wildScene();camA=0;view.clear();menu('')}]],x+16,y+92,w-32,108,1)
 }
 function title(){
  let art=host.picture?.(tall()?'title_tall':'title_wide')
  if(art){let k=max(W/art.width,H/art.height);c.drawImage(art,(W-art.width*k)/2,(H-art.height*k)/2,art.width*k,art.height*k)}
  let g=c.createLinearGradient(0,0,0,H)
  g.addColorStop(0,'rgba(8,24,40,.55)');g.addColorStop(.35,'rgba(8,24,40,0)');g.addColorStop(.65,'rgba(8,24,40,0)');g.addColorStop(1,'rgba(8,24,40,.7)')
  c.fillStyle=g;c.fillRect(0,0,W,H)
  let logo=host.picture?.('logo'),top=H*(compact()?.2:.17)
  if(logo){let w=min(W*.86,420),h=w*logo.height/logo.width;c.drawImage(logo,(W-w)/2,top-h/2,w,h)}
  else{
   let size=min(64,W*.17)
   c.font=font(size,true);c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=8;c.strokeStyle=navy;c.strokeText('FORGE',W/2,top)
   label('FORGE',W/2,top,size,gold,'center')
   c.font=font(20,true);c.lineWidth=6;c.strokeText('風の開拓地',W/2,top+size*.8);label('風の開拓地',W/2,top+size*.8,20,paper,'center')
  }
  let w=min(280,W-60),y=base()-(compact()?112:170)
  btn(resumed?'つづきから':'はじめる',(W-w)/2,y,w,56,()=>menu(''),true,18)
  btn('設定',(W-w)/2,y+66,w,40,()=>menu('settings'))
 }
 const pages={build,pause,settings,help,map,win,confirm:confirm_,title}

 function frame(dt){
  time+=dt;hit=[];shake*=exp(-dt*5)
  if(!page){
   if(time>quiet&&!touches.size&&abs(s.v)>1)orbit*=exp(-dt*3)
   let n=max(1,Math.ceil(dt*60))
   for(let i=0;i<n&&!page;i++)wildStep(s,{up:keys.w||keys.up,down:keys.s||keys.down,left:keys.a||keys.left,right:keys.d||keys.right,fire:keys.fire,rise:keys.e||keys.rise,sink:keys.q||keys.sink},dt/n,event)
   if(time-autoSave>4){save();autoSave=time}
  }
  camera(dt)
  let ghost=page==='build'?preview():null
  view.draw(s,cam,!page||page==='build'||page==='title'?dt:0,{mode:page==='build'?'build':page||'play',slot,preview:ghost,realDt:dt})
  audio?.update({battle:!page&&s.enemies.some(e=>wd(e,s)<34)?1:0,speed:page?0:s.v,engine:!page&&!!(wildStats(s).drive||wildStats(s).thrust),air:!page&&s.y>2})
  c.clearRect(0,0,W,H)
  if(!page)hud(dt);else pages[page]?.()
  messages=messages.filter(e=>time<e.end)
  if(messages.length&&(!page||page==='build')){
   let msg=messages[messages.length-1].msg
   let area=page&&!tall()?W-panelWidth():W
   c.font=font(13,true)
   // Phones: below the radar when upright, between stick and buttons when sideways.
   let from=0,to=area
   if(!page&&compact()){from=inL+150;to=right()-(s.flight?240:170)}
   let mid=(from+to)/2
   let w=min(to-from-20,c.measureText(msg).width+30),y=page?(tall()?H-sheetHeight()-24:base()-26):compact()?base()-24:tall()?inT+170:H*.66
   rect(mid-w/2,y-17,w,34,'#0b2034ee',17)
   label(msg,mid,y,13,mint,'center',w-20)
  }
 }
 function down(id,x,y){
  x/=fitK;y/=fitK
  audio?.unlock()
  let b=hit.slice().reverse().find(q=>x>=q.x&&x<q.x+q.w&&y>=q.y&&y<q.y+q.h)
  if(s.dead&&!page)return
  if(b&&typeof b.fn==='function'){messages=[];if(page!=='build')audio?.play('click');b.fn();return}
  if(page&&page!=='build')return
  if(page==='build'){
   if(tall()?y>H-sheetHeight():x>W-panelWidth())return
   touches.set(id,{type:'turn',x,y,x0:x,y0:y,moved:false});return
  }
  let type=b?.fn||'look'
  touches.set(id,{type,x,y})
  if(type==='fire'||type==='rise'||type==='sink')keys[type]=1
  if(type==='joy')move(id,x*fitK,y*fitK)
 }
 function move(id,x,y){
  x/=fitK;y/=fitK
  let p=touches.get(id);if(!p)return
  if(p.type==='joy'){
   let dx=clip((x-inL-82)/42,-1,1),dy=clip((y-base()+86)/42,-1,1)
   p.dx=dx;p.dy=dy;keys.left=max(0,-dx-.08)*1.09;keys.right=max(0,dx-.08)*1.09
   keys.up=max(0,-dy);keys.down=max(0,dy)
  }else if(p.type==='look'){
   let q=[...touches.values()].find(v=>v!==p&&v.type==='look')
   if(q)zoom=clip(zoom*hypot(p.x-q.x,p.y-q.y)/max(1,hypot(x-q.x,y-q.y)),.6,2)
   else{orbit-=(x-p.x)*.008;pitch=clip(pitch-(y-p.y)*.005,.06,1.1)}
   quiet=time+2.5
  }else if(p.type==='turn'){
   if(hypot(x-p.x0,y-p.y0)>8)p.moved=true
   if(p.moved){buildYaw-=(x-p.x)*.01;buildPitch=clip(buildPitch-(y-p.y)*.006,.3,1.45)}
  }
  p.x=x;p.y=y
 }
 function up(id){
  let p=touches.get(id)
  if(p?.type==='joy')keys.left=keys.right=keys.up=keys.down=0
  if(p?.type==='fire'||p?.type==='rise'||p?.type==='sink')keys[p.type]=0
  if(p?.type==='turn'&&!p.moved&&page==='build'){
   let best=36,pick=-1
   for(let i=0;i<15;i++){let [u,v,z]=slotPoint(i),d=hypot(u-p.x,v-p.y);if(z>0&&d<best){best=d;pick=i}}
   if(pick>=0){slot=pick;picked=true;audio?.play('click')}
  }
  touches.delete(id)
 }
 function press(k,on){
  k=k.toLowerCase().replace('arrow','')
  if(k===' ')k='fire'
  keys[k]=on?1:0
  if(!on)return
  audio?.unlock()
  if(page==='title'){if(k==='enter'||k==='fire')menu('');return}
  if(k==='escape')menu(page?'':'pause')
  if(k==='b')menu(page==='build'?'':'build')
  if(k==='m')menu(page==='map'?'':'map')
  if(!page&&k==='r'){pitch=.27;zoom=1;orbit=0}
  if(!page&&k==='f'&&wildStats(s).area){s.flight=!s.flight;if(s.flight)s.alt=24}
 }
 resize(canvas.width,canvas.height)
 return {resize,frame,down,move,up,press,save,reset,world:()=>s,buttons:()=>hit,settings:()=>set,project,slotPoint,page:()=>page,wheel:d=>zoom=clip(zoom*exp(d*.001),.6,2)}
}
// Keeps canvases exactly as large as the visible part of the page.
function fitScreen(canvases,apply){
 // 100vh would include the area behind a phone's browser bars, so both canvases follow the visible size.
 const probe=document.createElement('div')
 probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'
 document.body.append(probe)
 let shown=''
 function fit(){
  let v=window.visualViewport,h=v?min(innerHeight,round(v.height*v.scale)):innerHeight,w=innerWidth
  let q=getComputedStyle(probe),inset=[q.paddingTop,q.paddingRight,q.paddingBottom,q.paddingLeft].map(x=>parseFloat(x)||0)
  let key=[w,h,...inset].join()
  if(key===shown||!w||!h)return
  shown=key
  for(let e of canvases){e.style.width=w+'px';e.style.height=h+'px'}
  apply(w,h,inset)
 }
 fit()
 for(let e of ['resize','orientationchange','pageshow'])window.addEventListener(e,fit)
 window.visualViewport?.addEventListener('resize',fit)
 setInterval(fit,500) // some phones report the new size late after turning
}
function launchAdventure(canvas){
 const files=typeof assetFiles==='undefined'?[]:assetFiles,pictures={}
 const make=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return c}
 for(let f of files)if(/^(ui_|logo|title_)/.test(f)){
  let img=new Image(),name=f.slice(0,f.lastIndexOf('.'))
  img.onload=()=>pictures[name]=img;img.src=typeof assetData!=='undefined'&&assetData[f]||'assets/'+f
 }
 const stage=document.createElement('canvas')
 canvas.before(stage)
 stage.style.cssText='position:fixed;left:0;top:0;touch-action:none'
 canvas.style.cssText='position:fixed;left:0;top:0;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none'
 let view
 try{view=view3d(stage,{files,base:'assets/'})}
 catch(e){
  let c=canvas.getContext('2d');canvas.width=innerWidth;canvas.height=innerHeight;canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px'
  c.fillStyle='#fff';c.font='15px system-ui';c.textAlign='center'
  c.fillText('この端末のブラウザでは3D表示（WebGL）を開始できません。',innerWidth/2,innerHeight/2-12,innerWidth-20)
  c.fillText('別のブラウザか、URLの末尾に ?bench=1 を付けた精密工作モードをお使いください。',innerWidth/2,innerHeight/2+14,innerWidth-20)
  return
 }
 const audio=soundKit()
 const host={view,audio,title:true,canvas:make,dpr:devicePixelRatio,
  touch:matchMedia('(pointer: coarse)').matches||innerWidth<700||location.search.includes('touch=1'),
  icon:n=>pictures['ui_'+n],picture:n=>pictures[n],
  load:k=>localStorage.getItem(k),save:(k,v)=>localStorage.setItem(k,v),bench:()=>location.search='bench=1'}
 let app=adventure(canvas,host),last=performance.now()
 fitScreen([stage,canvas],(w,h,inset)=>app.resize(w,h,inset))
 canvas.onpointerdown=e=>{try{canvas.setPointerCapture(e.pointerId)}catch{}app.down(e.pointerId,e.clientX,e.clientY);e.preventDefault()}
 canvas.onpointermove=e=>app.move(e.pointerId,e.clientX,e.clientY)
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>app.up(e.pointerId)
 canvas.addEventListener('wheel',e=>{app.wheel(e.deltaY);e.preventDefault()},{passive:false});canvas.oncontextmenu=e=>e.preventDefault()
 // Physical key positions, so WASD keeps working while a Japanese input method is switched on.
 const keyName=e=>/^Key[A-Z]$/.test(e.code)?e.code.slice(3):e.code==='Space'?' ':e.key
 window.onkeydown=e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(!e.repeat)app.press(keyName(e),true);if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()}
 window.onkeyup=e=>app.press(keyName(e),false)
 window.onblur=()=>{app.reset();app.save()}
 window.onpagehide=app.save
 document.addEventListener('visibilitychange',()=>{if(document.hidden){app.save();audio.suspend()}else audio.unlock()})
 function update(t){app.frame(min(.1,max(0,(t-last)/1000)));last=t;requestAnimationFrame(update)}
 requestAnimationFrame(update)
}
