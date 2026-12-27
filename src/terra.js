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
  ['hematite',1,[.28,.45,.3,.25,.7]],['pyrite',1,[.3,.3,.35,.25,.6]],['clay',3,[.8,.1,.2,.8,.1]],['sandstone',3,[0,.6,0,0,.05]],['boom',2,[0,.12,.03,0,.45]]
 ]
 const starter=[['branch',2.2,-6],['branch',-2.6,-8],['branch',4.4,-10.5],['pebble',.4,-5],['pebble',1.4,-7.4],['pebble',-1.2,-6.6],['pebble',3.4,-4.6],['tree',-5.5,-13],['tree',7.5,-15],['pyrite',-7.5,-6],['hematite',9.5,-6.5],['boulder',-10,-11]]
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
  return list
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
  if(o.kind==='boom')return rock(8,.13+r(6)*.12,1.25,.3)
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
 return {seed,height,slope,climate,warmth,biome,biomeNames,objects,make}
}
