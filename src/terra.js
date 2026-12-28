// The endless world: height, climate and what grows or lies where. Everything follows from the seed.
const CHUNK=32
function terra(seed=1){
 const s0=seed|0
 function value(x,z,n){
  let i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j
  a=a*a*(3-2*a);b=b*b*(3-2*b)
  let r=(p,q)=>wildRandom(p,q,n+s0*101)
  return (r(i,j)*(1-a)+r(i+1,j)*a)*(1-b)+(r(i,j+1)*(1-a)+r(i+1,j+1)*a)*b
 }
 const layered=(x,z,n)=>value(x,z,n)*.6+value(x*2.1+7,z*2.1-3,n+1)*.28+value(x*4.3-5,z*4.3+9,n+2)*.12
 const ease=(a,b,x)=>{let t=clip((x-a)/(b-a),0,1);return t*t*(3-2*t)}
 const home=(x,z)=>1-ease(60,150,hypot(x,z))
 // Weights: [meadow, desert, snow, forest, vents], summing to 1.
 function climate(x,z){
  let t=layered(x/430,z/430,11)*(1-home(x,z))+.5*home(x,z),w=layered(x/300+40,z/300,17),v=layered(x/210-20,z/210+60,23)*(1-home(x,z))
  let vent=ease(.68,.74,v),sand=ease(.57,.62,t)*(1-vent),frost=ease(.43,.38,t)*(1-vent),rest=1-vent-sand-frost
  let moss=ease(.52,.6,w)*rest*(1-home(x,z)*.8)
  return [rest-moss,sand,frost,moss,vent]
 }
 function warmth(x,z){let c=climate(x,z);return round(c[0]*17+c[1]*38-c[2]*9+c[3]*14+c[4]*31)}
 function height(x,z){
  let k=home(x,z),big=layered(x/330,z/330,31),hill=layered(x/95,z/95,37),small=layered(x/21,z/21,41)
  let h=(big-.38)*46+(hill-.5)*15*ease(.36,.7,big)*1.4+(small-.5)*2.4
  // A pond near home, dry ground around it.
  let calm=3.2+(small-.5)*1.5-3.9*(1-ease(5,13,hypot(x-26,z+30)))
  return h*(1-k)+calm*k
 }
 const slope=(x,z)=>hypot(height(x+.8,z)-height(x-.8,z),height(x,z+.8)-height(x,z-.8))/1.6
 const biomeNames=['草原','砂漠','雪原','森','噴気孔']
 const biome=(x,z)=>{let c=climate(x,z),k=0;c.forEach((v,i)=>{if(v>c[k])k=i});return k}

 // ---- objects. kind, attempts per chunk, chance in each biome
 const table=[
  ['tree',6,[.3,.05,.42,.85,.04]],['boulder',2,[.25,.35,.4,.3,.55]],['pebble',5,[.7,.4,.45,.6,.6]],['branch',4,[.45,.1,.3,.8,.05]],
  ['hematite',1,[.28,.45,.3,.25,.7]],['pyrite',1,[.3,.3,.35,.25,.6]],['clay',3,[.8,.1,.2,.8,.1]],['sandstone',3,[0,.6,0,0,.05]],['boom',2,[0,.12,.03,0,.45]],
  ['hay',3,[.5,.3,.05,.25,.1]],['fruit',2,[.35,.03,.05,.5,0]],['resin',1,[.1,0,.3,.55,0]],['fumarole',1,[0,0,0,0,.6]]
 ]
 const starter=[['branch',2.2,-6],['branch',-2.6,-8],['branch',4.4,-10.5],['pebble',.4,-5],['pebble',1.4,-7.4],['pebble',-1.2,-6.6],['pebble',3.4,-4.6],['tree',-5.5,-13],['tree',7.5,-15],['pyrite',-7.5,-6],['hematite',9.5,-6.5],['boulder',-10,-11],['hay',5.6,-4.4],['hay',-4.4,-4.2],['hay',-9.2,-8],['fruit',-3.4,-11],['hematite',11.2,-9.4],['boulder',6.2,-11.5],['pebble',.48,-3.55],['branch',1.6,-2.5],['pebble',-1.2,-3.48]]
 function objects(cx,cz){
  let list=[]
  table.forEach(([kind,tries,odds],t)=>{
   for(let i=0;i<tries;i++){
    let r=k=>wildRandom(cx*37+i*7+k,cz*41+t*13,60+s0*101),x=(cx+r(1))*CHUNK,z=(cz+r(2))*CHUNK
    if(hypot(x,z)<19||r(3)>odds.reduce((a,o,j)=>a+o*climate(x,z)[j],0))continue
    let h=height(x,z)
    if(h<.35||(kind==='clay'&&h>4.5)||(kind==='tree'&&slope(x,z)>.75))continue
    list.push({id:t*16+i,kind,x,z,h,seed:floor(r(4)*1e6),b:biome(x,z)})
   }
  })
  starter.forEach(([kind,x,z],i)=>{
   if(floor(x/CHUNK)===cx&&floor(z/CHUNK)===cz)list.push({id:200+i,kind,x,z,h:height(x,z),seed:900+i*13,b:0})
  })
  let mark=landmark(cx,cz)
  if(mark)list.push(...site(mark))
  return list
 }
 // ---- places worth finding
 // The first places are always near home and on dry land: a flooded one moves along its circle.
 const known={'0,0':'space'}
 for(let [cx,cz,kind] of [[1,-2,'wreck'],[3,-3,'ruin'],[-4,-3,'factory'],[2,5,'sky']]){
  let r=hypot(cx+.5,cz+.5),a0=Math.atan2(cz+.5,cx+.5)
  for(let n=0;n<48;n++){
   let a=a0+(n&1?1:-1)*Math.ceil(n/2)*.26,q=r+(n>24?1.6:0),x=n?Math.floor(cos(a)*q):cx,z=n?Math.floor(sin(a)*q):cz,h=height((x+.5)*CHUNK,(z+.5)*CHUNK)
   if(known[x+','+z]||h<.9&&n<47)continue
   known[x+','+z]=kind;break
  }
 }
 const siteNames={wreck:'廃材置き場',ruin:'古代遺跡',factory:'ドローン工場',sky:'空中遺跡',space:'宇宙遺跡'}
 function landmark(cx,cz){
  let kind=known[cx+','+cz],r=k=>wildRandom(cx*31+k,cz*29-k,401+s0*101)
  if(!kind){
   if(max(abs(cx),abs(cz))<4||r(1)>.03)return null
   let p=r(2);kind=p<.35?'ruin':p<.55?'factory':p<.78?'sky':'wreck'
  }
  let x=(cx+.5)*CHUNK,z=(cz+.5)*CHUNK
  if(kind==='space'){x=60;z=0}
  if(kind!=='sky'&&kind!=='space'&&!known[cx+','+cz]&&height(x,z)<.6)return null
  let h=max(height(x,z),.4)
  // Machines keep watch at every factory and at some of the ruins; the first ruin near home is one of them.
  let guard=kind==='factory'?'drone':kind==='ruin'&&(known[cx+','+cz]||r(5)<.55)?'robot':null
  return {kind,guard,name:kind==='ruin'&&guard?'守られた遺跡':siteNames[kind],cx,cz,x,z,h:kind==='sky'?h+95+r(3)*35:kind==='space'?1500:h,ground:h,seed:floor(r(4)*1e6)}
 }
 const places=new Map()
 function landmarks(x,z,R=16){
  let cx=floor(x/CHUNK),cz=floor(z/CHUNK),key=[cx,cz].join()
  if(!places.has(key)){
   places.clear();let out=[];for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){let m=landmark(cx+i,cz+j);if(m)out.push(m)}places.set(key,out)
  }
  return places.get(key)
 }
 function site(m){
  let r=k=>wildRandom(m.seed,k,83),out=[{id:220,kind:m.kind,x:m.x,z:m.z,h:m.h,seed:m.seed,b:0}],n=0
  let loot=(d,x,z,y)=>out.push({id:230+n++,kind:'dev',m:d,x:m.x+x,z:m.z+z,h:y??max(height(m.x+x,m.z+z),.4),seed:n*7+m.seed,b:0})
  if(m.kind==='wreck'){loot(SEAT,0,-1);loot(ENGINE,1.6,.4);loot(BEARING,-1.2,.8);loot(BEARING,-1.6,.2);if(r(9)<.5)loot(MOTOR,.4,1.8)}
  if(m.kind==='ruin'){for(let [d,p] of [[SOLAR,.9],[BATTERY,1],[MOTOR,1],[MOTOR,.6],[SWITCH,.8],[LAMP,.9],[SEAT,.7],[GATE,.6],[ENGINE,.5]])if(r(20+n)<p)loot(d,(n%3-1)*1.5,(floor(n/3)-1)*1.5)}
  if(m.kind==='factory'||m.kind==='ruin')out.push({id:250,kind:'acid',x:m.x+2.4,z:m.z+2.4,h:max(height(m.x+2.4,m.z+2.4),m.h+.16),seed:m.seed,b:0})
  if(m.kind==='factory'){loot(BEARING,1.2,3.6);loot(BEARING,-1.2,3.6);loot(CORE,0,4.2)}
  if(m.kind==='sky')for(let [d,x,z] of [[ROCKET,-1.5,0],[ROCKET,1.5,0],[SOLAR,0,2],[BATTERY,0,-2],[SEAT,2,2]])loot(d,x,z,m.h+1)
  if(m.kind==='space')for(let [d,x,z] of [[ROCKET,-2,0],[ROCKET,2,0],[CORE,0,-2],[CORE,0,2],[SOLAR,-2,2],[LAMP,2,2]])loot(d,x,z,m.h+1)
  return out
 }
 function structure(o){
  let r=k=>wildRandom(o.seed,k,87),P=[],add_=(w,h,d,x,y,z,a=0,m=1)=>P.push({m,r:1,f:moveFaces(block(w,h,d,1),v=>add(rot(v,a),[x,y,z]))})
  if(o.kind==='wreck'){for(let i=0;i<5;i++)add_(.5+r(i)*.9,.25+r(i+9)*.3,.4+r(i+5)*.5,cos(i*1.3)*2.6,height(o.x+cos(i*1.3)*2.6,o.z+sin(i*1.3)*2.6)-o.h+.08,sin(i*1.3)*2.6,r(i+20)*3,i%2?0:4)
   // A dead crane that can be seen from afar, and the bones of an old cart half sunk beside it. Each group sits on the ground under it.
   let g=(x,z)=>height(o.x+x,o.z+z)-o.h,lay=(m,f,p,q)=>P.push({m,r:1,f:moveFaces(f,v=>add(qRot(q,v),p))}),a=g(3.5,-3),b=g(-3.7,-2.4),z20=qAxis(Z,.2)
   add_(1.5,1.4,1.5,3.5,a-.3,-3,.3,1);add_(.34,5.6,.34,3.5,a+2.9,-3,.3,10);lay(10,block(4.6,.26,.26,1),[2,a+5.2,-2.55],qMul(qAxis(Y,.3),z20));lay(10,block(.06,1.5,.06,1),[.05,a+4.1,-1.95],qId);add_(.3,.26,.3,.05,a+3.3,-1.95,.3,10)
   lay(0,block(1.1,.12,2.5,1),[-3.7,b+.42,-2.4],qMul(qAxis(Y,.7),z20));lay(0,prism(12,.5,.5,.16),[-4.5,b+.3,-1.9],qMul(qAxis(Y,.7),qMul(z20,qAxis(Z,PI/2))));lay(0,prism(12,.5,.5,.16),[-2.6,g(-2.6,-3.6)+.05,-3.6],qMul(qAxis(Y,1.9),qAxis(X,.25)))
   for(let [w,h,x,z,t] of [[1.5,1,-1.7,4,.15],[.9,.55,-.4,4.2,.15],[1.1,.7,1.5,3.9,-.3]])add_(w,h+1,.3,x,g(x,z)+(h-1)/2,z,t,1)}
  if(o.kind==='ruin'||o.kind==='factory'){
   let f=o.kind==='factory',m=f?10:1
   add_(9,3.6,9,0,-1.65,0)
   for(let i=0;i<4;i++){let x=i&1?3.7:-3.7,z=i&2?3.7:-3.7,h=f?3.4:1.6+r(i)*2.6;add_(.9,h,.9,x,.1+h/2,z,0,m)}
   if(f){add_(8.4,.6,8.4,0,3.8,0,0,m);add_(2.4,2.2,2.4,0,1.2,-1,0,4);add_(.8,3,.8,2.4,5.4,2.4,0,m)
    // a conveyor, a stack and rows of ribs so that it reads as a works, not a table
    add_(.7,.5,3.4,0,.4,2.4,0,4);add_(.55,2.1,.55,-2.4,5,2.4,0,m);for(let i=0;i<4;i++)add_(8.8,.16,.22,0,4.18,-3+i*2,0,4);add_(2.8,.3,2.8,0,2.45,-1,0,m);add_(.3,1,.3,-.8,3,-1,0,4);add_(.3,1,.3,.8,3,-1,0,4)}
   else{add_(8.2,.6,.9,0,2.2+r(9)*.6,-3.7);add_(.9,1.1,4,-3.7,.6,0);add_(1.7,.35,1.7,0,.32,0);add_(1.1,.5,1.1,0,.7,0);for(let i=0;i<3;i++)add_(.6+r(i+30)*.6,.4+r(i+33)*.3,.5+r(i+36)*.4,cos(i*2.1+r(40)*6)*3,.33,sin(i*2.1+r(40)*6)*3,r(i+41)*3)}
  }
  if(o.kind==='sky'||o.kind==='space'){
   let R=o.kind==='space'?9:6.5
   P.push({m:1,r:1,f:moveFaces(prism(10,R*.25,R,4),v=>add(v,[0,-1.2,0]))})
   for(let i=0;i<6;i++){let a=i*PI/3,h=1.4+r(i)*2;add_(.8,h,.8,cos(a)*R*.8,.8+h/2,sin(a)*R*.8,a,o.kind==='space'?11:1)}
  }
  for(let q of P)q.root=mean(q.f.map(x=>mean(x.p)))
  return makeBody(P,[],[o.x,o.h,o.z],qId)
 }
 const {floor}=Math,proto=new Map()
 const lump=(k,cuts,lo)=>{let key=k+','+cuts;if(!proto.has(key))proto.set(key,lumpFaces(k*17+cuts,cuts,lo));return proto.get(key)}
 const shape=(f,s,p=O,a=0)=>moveFaces(f,v=>add(rot([v[0]*s[0],v[1]*s[1],v[2]*s[2]],a),p))
 // Builds the solid pieces of a world object.
 function make(o){
  let r=k=>wildRandom(o.seed,k,71),y=o.h,yaw=r(1)*6.28,pieces=[],links=[]
  let rock=(m,size,flat=.8,sink=.25)=>{
   pieces.push({m,f:shape(lump(floor(r(2)*6),13,.74),[size*(.85+r(3)*.4),size*flat*(.85+r(4)*.35),size*(.85+r(5)*.4)])})
   return makeBody(pieces,links,[o.x,y+size*flat*(1-sink),o.z],qAxis(Y,yaw))
  }
  if(o.kind==='boulder')return rock(1,.5+r(6)*.55,.75,.4)
  if(o.kind==='pebble')return rock(1,.07+r(6)*.05,.8,.1)
  if(o.kind==='hematite')return rock(2,.26+r(6)*.2,.8,.4)
  if(o.kind==='pyrite')return rock(3,.15+r(6)*.12,.85,.3)
  if(o.kind==='clay')return rock(5,.24+r(6)*.18,.5,.3)
  if(o.kind==='sandstone')return rock(6,.3+r(6)*.35,.8,.35)
  if(o.kind==='acid')return makeBody([{m:ACID,f:prism(8,.09,.09,.22)}],[],[o.x,y+.12,o.z],qId)
  if(o.kind==='boom')return rock(8,.13+r(6)*.12,1.25,.3)
  if(o.kind==='dev'){let q=makeDevice(o.m),e=spanOf(q.f,Y);return makeBody([q],[],[o.x,o.h-e[0]+.25,o.z],qAxis(Y,r(1)*6))}
  if(siteNames[o.kind])return structure(o)
  if(o.kind==='hay'){pieces.push({m:HAY,f:shape(lump(floor(r(2)*6),13,.74),[.24+r(3)*.1,.16,.24+r(5)*.1])});return makeBody(pieces,links,[o.x,y+.12,o.z],qAxis(Y,yaw))}
  if(o.kind==='fruit')return rock(FRUIT,.065+r(6)*.02,1,0)
  if(o.kind==='resin')return rock(RESIN,.07+r(6)*.03,.7,.1)
  if(o.kind==='fumarole'){rock(1,.8+r(6)*.4,.45,.5);pieces[0].r=1;pieces[0].root=O;return makeBody(pieces,links,[o.x,y+.1,o.z],qAxis(Y,yaw))}
  if(o.kind==='branch'){
   let l=.85+r(6)*.45
   pieces.push({m:0,f:prism(6,.028+r(7)*.01,.022,l)})
   return makeBody(pieces,links,[o.x,y+.035,o.z],qMul(qAxis(Y,yaw),qAxis(X,PI/2)))
  }
  // Trees: rooted trunk segments, a few branches, leaf masses on top.
  let pine=o.b===2||(o.b===3&&r(8)<.4),dead=o.b===1||o.b===4,n=pine?3:2,seg=(pine?1.35:1.5)*(.85+r(9)*.35),r0=pine?.15:.17,at=-.3
  for(let i=0;i<n;i++){
   let a=r0*(1-i*.22),b=r0*(1-(i+1)*.22),l=seg+(i?0:.3)
   pieces.push({m:0,f:shape(prism(7,a,b,l,i),[1,1,1],[0,at+l/2,0])})
   if(i)links.push({a:i-1,b:i,p:[0,at,0]})
   else{pieces[0].r=1;pieces[0].root=[0,-.2,0]}
   at+=l
  }
  let limb=(i,h,a,tilt,l)=>{
   let d=[cos(a)*cos(tilt),sin(tilt),sin(a)*cos(tilt)],q=qBasis(...(()=>{let x=perp(d),z=cross(x,d);return [x,d,z]})()),mid=add([0,h,0],mul(d,l/2+.03))
   links.push({a:i,b:pieces.length,p:[0,h,0]})
   pieces.push({m:0,f:moveFaces(prism(6,.034,.02,l),v=>add(qRot(q,v),mid))})
  }
  let leaf=(i,f,s,p,a)=>{links.push({a:i,b:pieces.length,p});pieces.push({m:LEAF,f:shape(f,s,p,a),pine})}
  if(!pine||dead)for(let i=0;i<(dead?4:2);i++)limb(dead?i%n:0,seg*(.72+.2*i%.3)+(dead&&i%2?seg:0),yaw+i*2.2,.35+r(20+i)*.4,.8+r(24+i)*.5)
  if(dead)return makeBody(pieces,links,[o.x,y,o.z],qAxis(Y,yaw))
  if(pine){
   for(let i=0;i<3;i++)leaf(min(n-1,i+(i<2?0:0)),prism(8,1.25-i*.32,.1,1.55-i*.1,i),[1,1,1],[0,seg*.9+i*1.05+.4,0],0)
  }else{
   let R=1.05+r(30)*.35
   leaf(n-1,lump(floor(r(31)*5)+20,18,.8),[R,R*.8,R],[0,at+.25,0],0)
   leaf(n-1,lump(floor(r(32)*5)+20,18,.8),[R*.75,R*.62,R*.75],[cos(yaw)*R*.72,at-.2,sin(yaw)*R*.72],1)
   leaf(n-1,lump(floor(r(33)*5)+20,18,.8),[R*.68,R*.55,R*.68],[-cos(yaw+.6)*R*.75,at-.05,-sin(yaw+.6)*R*.75],2)
  }
  return makeBody(pieces,links,[o.x,y,o.z],qAxis(Y,yaw))
 }
 return {seed,landmark,landmarks,height,slope,climate,warmth,biome,biomeNames,objects,make}
}
