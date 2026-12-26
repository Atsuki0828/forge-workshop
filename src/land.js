const wildColors=[0x2f8261,0x697589,0x22cee5],partColors=[0x273445,0xf49237,0x557689,0xffdf94,0x21abae,0x9aabb4,0xd24f39,0x7fbf51]
function landscape(g,s,orbit=0,elevation=.225,zoom=1,inspect=false){
 let {block:B,rod:R,face:F,project}=g
 let a=s.a+orbit,stats=wildStats(s),ride=stats.drive||stats.thrust
 let floor=groundWild(s.x,s.z),h=floor+s.y
 let range=(inspect?7.5:ride?9:6.7)*zoom*max(1,.82*g.H/g.W)
 let dy=range*sin(elevation),flat=range*cos(elevation)
 let eye=[s.x-sin(a)*flat,h+1.1+dy,s.z+cos(a)*flat]
 eye[1]=max(eye[1],groundWild(eye[0],eye[2])+1)
 let aim=[s.x,h+(inspect?.72:1.45),s.z]
 g.look(eye,aim,57,.12)
 let horizon=project(add(eye,[sin(a)*100,0,-cos(a)*100]))[1]
 for(let y=0;y<g.H;y++){
  let k=clip((horizon-y)/g.H*2.3,0,1)
  g.pixels.fill(pack(205-133*k,232-66*k,228-10*k),y*g.W,(y+1)*g.W)
 }
 function visible(x,z,r){
  let dx=x-eye[0],dz=z-eye[2],d=dx*sin(a)-dz*cos(a)
  return d+r> -dy&&abs(dx*cos(a)+dz*sin(a))<max(0,d+dy)*.6*g.W/g.H+r
 }
 function cone(x,y,z,r,height,color,segments=7,cap=0){
  let ring=[]
  for(let i=0;i<segments;i++){
   let t=i*2*PI/segments;ring.push([x+cos(t)*r,y,z+sin(t)*r])
  }
  let upper=ring.map(v=>[x+(v[0]-x)*cap,y+height,z+(v[2]-z)*cap])
  for(let i=0;i<segments;i++){
   let j=(i+1)%segments
   F(cap?[ring[i],upper[i],upper[j],ring[j]]:[ring[i],upper[i],ring[j]],color)
  }
  if(cap)F(upper.reverse(),color)
 }
 function shadow(x,z,r){
  let v=[]
  for(let i=0;i<10;i++){
   let t=i*.62832,X=x+cos(t)*r,Z=z-sin(t)*r*.65
   v.push([X,groundWild(X,Z)+.065,Z])
  }
  F(v,0x557f52)
 }
 for(let i=0;i<30;i++){
  let t=i*PI/15,x=s.x+cos(t)*118,z=s.z+sin(t)*118
  if(!visible(x,z,30))continue
  let n=wildRandom(i,3),high=15+19*n
  cone(x,-9,z,30,high,0x536782,6)
  cone(x,-9+high*.68,z,9.8,high*.33,0xfafffe,6)
  if(i%3===0)for(let j=0;j<3;j++)B(x+j*7,33+10*n+j%2*2,z,12,3+j,9,0xffffff)
 }
 const step=5,ix=Math.floor(s.x/step),iz=Math.floor(s.z/step)
 let terrain=(x,z)=>[x,groundWild(x,z),z]
 for(let i=ix-19;i<=ix+19;i++)for(let j=iz-19;j<=iz+19;j++){
  let x=i*step,z=j*step
  if(!visible(x,z,10))continue
  let p=terrain(x,z),q=terrain(x,z+step),r=terrain(x+step,z+step),t=terrain(x+step,z)
  let n=wildRandom(i,j),palette=x>67?[0xcf9c5e,0xd8ad69,0xdba860]:z< -135?[0x74958a,0x89ada3,0x80a69b]:x< -65?[0x6aa37e,0x78ab89,0x67977b]:[0x91b962,0x9abc66,0xa6c76b]
  let col=palette[Math.floor(n*3)]
  F([p,q,r],col);F([p,r,t],col)
  if(hypot(x-s.x,z-s.z)<26&&n>.24){
   for(let k=0;k<4;k++){
    let X=x+wildRandom(i,j,k+1)*5,Z=z+wildRandom(j,i,k+5)*5,y=groundWild(X,Z)
    F([[X-.07,y-.05,Z],[X+.09,y-.05,Z],[X+.1,y+.22*n,Z]],k===2&&n>.86?0xffdc80:0x729847)
   }
  }
 }
 for(let o of wildPickups(s,79)){
  let {x,y,z,type}=o
  if(!visible(x,z,4))continue
  let d=wd(s,o),n=wildRandom(round(x),round(z))
  if(d<35)shadow(x,z,1.25)
  if(type===0){
   let H=3+n*2.8
   if(d<45)B(x,y+.7,z,.42,2,.42,0x855436)
   cone(x,y+H*.2,z,H*.37,H*.65,0x246a54)
   cone(x,y+H*.46,z,H*.28,H*.56,0x368759)
   if(d<30)cone(x,y+H*.69,z,H*.19,H*.38,0x63a859)
  }else if(type===1){
   cone(x,y-.32,z,1.25,1.46,0x667786,6,.55)
   if(d<36){cone(x+.83,y-.18,z+.47,.67,.87,0x859398,5,.56);B(x,y+1.12,z,.76,.18,.34,0xffae42)}
  }else{
   cone(x,y-.28,z,.55,1.93,0x18aec2,5,.83)
   cone(x,y+1.64,z,.46,.78,0xa3fafe,5)
   if(d<32){cone(x-.54,y-.1,z+.25,.35,1.42,0x4ddbe8,5,.37);cone(x+.37,y-.1,z+.42,.26,1,0x008599,5,.52)}
  }
 }
 if(hypot(s.x,s.z)<86){
  B(-8,1.6,-5,5.8,3.2,4.2,0xf2d4a0)
  B(-8,3.4,-5,6.4,.42,4.9,0x384662)
  B(-8,1.3,-2.85,3,2.6,.12,0x38586a)
  for(let i=0;i<5;i++)B(-8,.25+i*.5,-2.75,3,.06,.08,0x192e40)
  B(-8,2.79,-2.66,3.6,.28,.18,orange)
  for(let x of [-10.52,-5.48])B(x,1.6,-2.85,.28,3.25,.25,0xdd6730)
  cone(-10,3.5,-5,.37,3,0x455863,7,.9)
  for(let i=0;i<3;i++)B(-5.5+i, .42,-1.5,.9,.84,.84,0xc98143)
  for(let [x,z] of [[8,-9],[15,-17],[-19,-21]]){
   let y=groundWild(x,z)
   cone(x,y-.4,z,.56,9.4,0xe7ecdc,8,.36)
   R([x,y+9,z],[x,y+9,z+.8],.4,orange)
   for(let j=0;j<3;j++){
    let t=s.t*.66+j*2*PI/3
    let tip=k=>[x+cos(t)*k,y+9+sin(t)*k,z+.65]
    R(tip(0),tip(3.4),.16,white,4);R(tip(3.4),tip(4),.16,orange,4)
   }
  }
 }
 for(let [i,[x,z]] of towersWild.entries()){
  if(hypot(x-s.x,z-s.z)>113)continue
  let y=groundWild(x,z),col=s.flags.includes(i)?0x3ae8bd:0xff6441
  cone(x,y-.6,z,2.2,10,0x374764,6,.52)
  for(let k of [1,6,9.6])cone(x,y+k,z,2.3-k*.09,.55,col,6,1)
  R([x,y+10,z],[x,y+39,z],.17,col,5)
  for(let j=0;j<4;j++){
   let t=s.t+j*PI/2
   B(x+sin(t)*2,y+11,z+cos(t)*2,.7,2,.7,col)
  }
 }
 if(s.race)for(let i=s.race.index;i<skyPath.length;i++){
  let r=skyRing(i)
  if(wd(s,r)>137)continue
  function rim(j){
   let a=j*PI/12
   return [r.x+cos(a)*9*r.nz,r.y+9*sin(a),r.z-cos(a)*9*r.nx]
  }
  for(let j=0;j<24;j++)R(rim(j),rim(j+1),.42,i===s.race.index?(j%4?0xffb52b:0xfffee0):0x6bb7ca,5)
 }
 for(let e of s.enemies){
  if(!visible(e.x,e.z,3))continue
  let y=groundWild(e.x,e.z)+e.y+.12*sin(3*s.t),k=e.boss?2:1
  let tr=q=>add([e.x,y,e.z],mul(rot(q,Math.atan2(e.x-s.x,s.z-e.z)),k))
  shadow(e.x,e.z,k)
  B(0,0,0,1.4,.78,1.1,e.flash?white:0x912c3a,tr)
  B(0,0,.57,1,.42,.1,ink,tr);B(0,0,.65,.62,.22,.1,0xffdd72,tr)
  for(let side of [-1,1]){
   B(side*.9,.24,0,.56,.45,1.44,0xef513f,tr)
   R([side*.9,.45,0],[side*.9,.65,0],.53,ink,8,tr)
  }
 }
 for(let b of s.shots)B(b.x,b.y,b.z,.37,.37,.37,b.player?0xfff17b:0xff3030)
 shadow(s.x,s.z,ride?1.68:.56)
 function tr(q){
  let bank=s.y>1?clip((s.bank||0)*-.36,-.45,.45):0
  let tilt=clip(s.vy*.03,-.27,.27)
  let [x,y,z]=rot([q[0],q[2],q[1]-1],bank)
  return add([s.x,h,s.z],rot([x,1+z*cos(tilt)-y*sin(tilt),y*cos(tilt)+z*sin(tilt)],s.a))
 }
 if(ride||s.slots.some(v=>v>=0)){
  B(0,.74,0,2.35,.42,3.54,ink,tr);B(0,.97,0,2.4,.18,3.58,orange,tr)
  B(0,1.36,0,1.1,.72,1.2,0xe16726,tr);B(0,1.84,0,1,.42,.91,0x2a576c,tr)
  B(0,2.08,0,1.22,.12,1.1,white,tr)
  for(let side of [-1,1]){
   B(side*.82,.76,1.8,.46,.22,.13,0xff4422,tr)
   if(stats.tires)for(let z of [-1.2,1.2]){
    R([side*1.02,.52,z],[side*1.6,.52,z],.54,0x202839,10,tr)
    R([side*1.58,.52,z],[side*1.64,.52,z],.3,orange,8,tr)
   }
  }
  for(let [idx,k] of s.slots.entries())if(k>=0){
   let X=(idx%3-1)*.82,Z=(Math.floor(idx/3)-2)*.73
   B(X,1.2,Z,.72,.32,.63,partColors[k],tr)
   if(k===2)R([X,1.51,Z],[X,1.51,Z-1.3],.14,metal,7,tr)
   if(k===3)for(let side of [-1,1]){
    B(side*2.45,1.28,Z,3.5,.16,1.08,white,tr);B(side*4.12,1.5,Z,.25,.56,1.14,orange,tr)
   }
   if(k===4){
    let t=s.t*30
    R([X,1.63,Z],[X,1.63,Z+.6],.24,ink,8,tr)
    R([X+sin(t)*.76,1.63+cos(t)*.76,Z+.64],[X-sin(t)*.76,1.63-cos(t)*.76,Z+.64],.08,orange,4,tr)
   }
  }
 }else{
  for(let side of [-1,1]){
   let stride=sin(s.travel*2.6)*side*.23
   B(side*.19,.35,stride,.28,.65,.31,ink,tr);B(side*.44,.99,-stride,.22,.6,.33,orange,tr)
   B(side*.19,.12,stride-.08,.31,.23,.46,0x273446,tr)
  }
  B(0,1,0,.71,.8,.48,0xf57028,tr);B(0,1,.3,.58,.62,.3,0x3a566c,tr)
  B(0,1,.47,.45,.13,.06,0x53e9e4,tr)
  B(0,1.7,0,.67,.59,.61,0xffb036,tr);B(0,1.69,-.12,.7,.23,.57,ink,tr)
  B(0,1.82,0,.76,.1,.78,0xff9123,tr)
 }
 return project
}
