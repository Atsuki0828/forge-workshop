// CPU triangle renderer for machines without a WebGL2 context.
// All coordinates stay in world metres until the camera transform. The
// reciprocal depth buffer is shared by terrain, rigid bodies and effects.
function softwareView(canvas){
 const ctx=canvas.getContext('2d',{alpha:false}),{floor,ceil}=Math,handPose=handAnimator()
 const palette=[0x90512e,0x788995,0x994f38,0xe1aa43,0x8fa7ba,0xc6724c,0xe4ba7a,0x529344,0x59464a,0xdbba54,0xb24e35,0x94d6d9,0xeb9e44,0xec4640,0x46c6ff,0xf05143,0x89e34a,0xffcf28,0x69899e,0xe77639,0x4276a6,0x485073,0x37539b,0xbac6c7,0x8a78bf,0xffb543,0xf59037,0xcfc8b3,0xc73954,0x455167,0x8babb4,0xc9f653]
 const sun=unit([-.48,.84,.32]),near=.045
 let W,H,w,h,pixels,rgb,zbuf,sim,set={},eye,right,up,front,lens,light,fog,time=0,held,cache=new Map(),effects=[]
 const normals=new WeakMap()
 function resize(a,b){
  W=a;H=b
  let scale=min(1,(set.quality==='low'?510:set.quality==='high'?1120:820)/max(a,b))
  w=canvas.width=max(1,round(W*scale));h=canvas.height=max(1,round(H*scale))
  pixels=ctx.createImageData(w,h);rgb=new Uint32Array(pixels.data.buffer);zbuf=new Float32Array(w*h)
 }
 function colour(c,k=1,mist=0,sky=fog){
  let a=k*(1-mist)
  let r=min(255,(c>>16)*a+(sky>>16)*mist),g=min(255,((c>>8)&255)*a+((sky>>8)&255)*mist),b=min(255,(c&255)*a+(sky&255)*mist)
  return 0xff000000|(b<<16)|(g<<8)|r
 }
 function view(v){
  let d=sub(v,eye)
  return [dot(d,right),-dot(d,up),dot(d,front)]
 }
 function project(v){let iz=1/v[2];return [w*.5+v[0]*lens*iz,h*.5+v[1]*lens*iz,iz]}
 function tri(a,b,c,col,alpha){
  if(a[1]>b[1]){let t=a;a=b;b=t}
  if(b[1]>c[1]){let t=b;b=c;c=t}
  if(a[1]>b[1]){let t=a;a=b;b=t}
  let y0=max(0,ceil(a[1]-.5)),y1=min(h,ceil(c[1]-.5))
  if(y0>=y1||max(a[0],b[0],c[0])<0||min(a[0],b[0],c[0])>w)return
  let inv=1/(c[1]-a[1])
  for(let y=y0;y<y1;y++){
   let f=y+.5,t=(f-a[1])*inv,m=f<b[1]?a:b,n=f<b[1]?b:c,q=(f-m[1])/(n[1]-m[1])
   let x=a[0]+(c[0]-a[0])*t,u=m[0]+(n[0]-m[0])*q,z=a[2]+(c[2]-a[2])*t,v=m[2]+(n[2]-m[2])*q
   let start=max(0,ceil(min(x,u)-.5)),end=min(w,ceil(max(x,u)-.5))
   if(start>=end)continue
   let dz=(v-z)/(u-x),d=z+dz*(start+.5-x)
   for(let i=y*w+start,k=y*w+end;i<k;i++,d+=dz)if(d>zbuf[i]){
    zbuf[i]=d
    if(col!==null)rgb[i]=alpha?0xff000000|((rgb[i]&0xfefefe)>>>1)+((col&0xfefefe)>>>1):col
   }
  }
 }
 function face(points,col,alpha=false){
  let inside=0,left=true,bottom=true,top=true,rightmost=true
  for(let p of points){
   if(p[2]>=near)inside++
   let x=p[2]*w*.5,y=p[2]*h*.5
   if(p[0]*lens>=-x)left=false
   if(p[0]*lens<=x)rightmost=false
   if(p[1]*lens>=-y)top=false
   if(p[1]*lens<=y)bottom=false
  }
  if(!inside||left||rightmost||top||bottom)return
  if(inside<points.length){
   let clipped=[],prev=points.at(-1)
   for(let p of points){
    if((prev[2]<near)!==(p[2]<near)){
     let t=(near-prev[2])/(p[2]-prev[2])
     clipped.push([prev[0]+t*(p[0]-prev[0]),prev[1]+t*(p[1]-prev[1]),near])
    }
    if(p[2]>=near)clipped.push(p)
    prev=p
   }
   points=clipped
  }
  let a=project(points[0]),b=project(points[1])
  for(let i=2;i<points.length;i++){let c=project(points[i]);tri(a,b,c,col,alpha);b=c}
 }
 function terrain(x,z){
  let key=x+','+z,q=cache.get(key)
  if(!q){
   let y=sim.land.height(x,z),zone=sim.land.biome(x,z),r=wildRandom(x,z,77)
   let c=y<.35?0xd8b878:[0x90bd52,0xe0ad5e,0xe7f3fa,0x568d4d,0x756472][zone]
   let bx=x+1.6*wildRandom(x,z,95)-.8,bz=z+1.6*wildRandom(x,z,91)-.8
   q={p:[x,y,z],c,v:.96+.07*r,zone,r,tuft:[bx,sim.land.height(bx,bz),bz]};cache.set(key,q)
   if(cache.size>18000)cache.delete(cache.keys().next().value)
  }
  return q
 }
 function landscape(){
  let scale=2**max(0,floor(Math.log2(max(1,eye[1]/24)))),step=scale*2,n=22,cx=round(eye[0]/step)*step,cz=round(eye[2]/step)*step
  // Stretch the outer rows instead of leaving cracks between detail levels.
  let offsets=[]
  for(let i=-n;i<=n;i++)offsets.push(step*(i+Math.sign(i)*max(0,abs(i)-15)**2))
  let row=[],water=[]
  for(let j=0;j<offsets.length;j++){
   let last=row;row=[]
   for(let i=0;i<offsets.length;i++){
    let x=cx+offsets[i],z=cz+offsets[j],p=terrain(x,z)
    row.push({q:p,v:view(p.p)})
    if(!i||!j)continue
    let a=last[i-1],b=last[i],c=row[i],d=row[i-1],dist=max(a.v[2],b.v[2],c.v[2],d.v[2])
    if(dist<near)continue
    let normal=unit(cross(sub(d.q.p,a.q.p),sub(b.q.p,a.q.p))),k=light*(.68+.38*max(0,dot(normal,sun)))*p.v,mist=clip((dist/scale-16)/106,0,.97)
    let base=normal[1]<.78?0x76828a:a.q.c
    face([a.v,d.v,b.v],colour(base,k,mist));face([b.v,d.v,c.v],colour(base,k*.976,mist))
    if(min(a.q.p[1],b.q.p[1],p.p[1],d.q.p[1])<.01)water.push([a,b,c,d].map(v=>view([v.q.p[0],0,v.q.p[2]])))
    else if(set.grass&&scale===1&&dist<19&&(p.zone===0||p.zone===3)){
     let [bx,y,bz]=p.tuft
     for(let k=-1;k<=1;k++){
      let top=view([bx+.1*k+.025*sin(time+x),y+.07+.1*p.r-.04*abs(k),bz])
      face([view([bx-.05,y-.025,bz]),top,view([bx+.05,y-.025,bz])],colour(k?0x739b38:0xcce86b,light))
     }
     if(p.r>.82)ball([bx,y+.18,bz],.033,colour(p.r>.92?0xffc737:0xfffcdf,light))
    }
   }
  }
  return water
 }
 function piece(q,p,r,ghost=false){
  let center=add(p,qRot(r,q.c)),v=view(center),size=q.V**(1/3)
  if(v[2]<-6||v[2]>100||abs(v[0])*lens>(v[2]+7)*w/2+4*lens||size*lens<v[2]*.7)return
  let local=qRot(qInv(r),sub(eye,p)),sunny=qRot(qInv(r),sun),mist=clip((v[2]-13)/63,0,.97)
  for(let f of q.f){
   let n=normals.get(f)
   if(!n){n=faceOut(f.p);normals.set(f,n)}
   if(dot(n,sub(local,f.p[0]))<0)continue
   let c=ghost?0x53ffdf:q.fu?0xff8b25:q.T>550?0xf55f30:q.m===0&&f.k?0xf2c987:palette[q.m]
   if(isDev(q.m)&&dot(n,qRot(q.o||qId,Y))>.9)c=q.on?0x5ef4df:0xf69b33
   let k=q.fu||ghost?1:light*(.63+.47*max(0,dot(n,sunny))+.12*n[1])
   face(f.p.map(t=>view(add(p,qRot(r,t)))),colour(c,k,mist),ghost||q.m===GLASS)
  }
 }
 function body(b){
  let dist=norm(sub(b.p,eye))
  if(dist>90||dist>28&&b.mass<12)return
  if(set.shadow&&dist<29&&b.pieces.length){
   let x=b.p[0],z=b.p[2],y=sim.land.height(x,z),r=min(2.2,Math.cbrt(b.mass/500)*.65)
   if(y>=0&&b.p[1]-y<7)face(Array.from({length:8},(_,i)=>view([x+r*cos(i*PI/4),y+.03,z+r*sin(i*PI/4)])),colour(0x273e34,.8),true)
  }
  b.pieces.forEach((q,i)=>{let k=sim.poseOf(b,i);piece(q,k.p,k.q)})
 }
 function ball(p,size,c){
  let q=view(p);if(q[2]<near)return
  let [x,y,d]=project(q),r=min(90,size*lens*d)
  for(let j=max(0,floor(y-r));j<min(h,y+r);j++)for(let i=max(0,floor(x-r));i<min(w,x+r);i++){
   let k=i+w*j
   if((i-x)**2+(j-y)**2<r*r&&d>=zbuf[k])rgb[k]=c
  }
 }
 function draw(cam,dt,info={}){
  if(!sim||!w)return
  time+=dt
  eye=cam.eye;right=[cos(cam.yaw),0,sin(cam.yaw)]
  front=[sin(cam.yaw)*cos(cam.pitch),sin(cam.pitch),-cos(cam.yaw)*cos(cam.pitch)];up=cross(right,front)
  lens=h*.5/Math.tan(cam.fov*PI/360)
  let day=sim.daylight(),space=clip((eye[1]-300)/900,0,1)
  light=.4+.6*day;fog=space>.6?0x111832:day>.35?0xc7e6ea:0x394469
  zbuf.fill(0)
  for(let y=0;y<h;y++){
   let k=clip((.5*h-y)/lens+cam.pitch,0,1)
   rgb.fill(colour(fog,light*(1-.75*space),k,day>.35&&!space?0x4298dc:0x101931),y*w,(y+1)*w)
  }
  if(day>.1)ball(add(eye,mul(sun,90)),4,colour(0xffefb2))
  if(!space){
   // Long, irregular cloud banks above the horizon.
   for(let i=0;i<18;i++){
    let a=i*2.4+time*.001,y=12+wildRandom(i,7,2)*32
    let x=eye[0]+cos(a)*90,z=eye[2]+sin(a)*90
    for(let j=-2;j<=2;j++){
     let r=4+wildRandom(i,j,17)*5
     ball([x+sin(a)*j*5,y-abs(j)*2,z-cos(a)*j*5],r,colour(0xfaffff,light))
    }
   }
   zbuf.fill(0)
  }
  let water=landscape()
  for(let c of sim.chunks.values())for(let b of c.wild)body(b)
  for(let b of sim.bodies.values())body(b)
  if(water.length)drySections(sim,points=>face(points.map(p=>view([p[0],.002,p[2]])),null))
  for(let p of water)face(p,colour(0x329fc1,light*(1+.035*sin(time+p[0][0]*2))),true)
  for(let b of sim.life.bolts())ball(b.p,.09,colour(0xff5434))
  for(let f of sim.life.fires())ball(add(f.p,[0,.17,0]),.13+.04*sin(time*15),colour(0xffc157))
  for(let e of effects){e.t+=dt;ball(add(e.p,[0,e.t,0]),e.size*sin(e.t*PI/.42),colour(0xffb546))}
  effects=effects.filter(e=>e.t<.42)
  if(info.play&&sim.hand.b&&!sim.me.ride){
   let b=sim.hand.b,cq=qBasis(right,up,mul(front,-1))
   let pose=info.ghost||handPose({...cam,q:{x:cq[0],y:cq[1],z:cq[2],w:cq[3]}},dt,sim,W,H,set,time,[0,0],held)
   held=b
   if(!info.ghost)zbuf.fill(0)
   for(let q of b.pieces)piece(q,pose.p,pose.q,!!info.ghost)
  }
  ctx.putImageData(pixels,0,0)
  if(info.plan&&info.planAt){
   let k=info.planAt,line=info.plan.plane.ring.map(p=>view(add(k.p,qRot(k.q,p))))
   if(line.every(v=>v[2]>near)){
    ctx.beginPath();for(let q of line){let [a,b]=project(q);ctx.lineTo(a,b)}
    ctx.closePath();ctx.lineWidth=2;ctx.strokeStyle='#ffcd50';ctx.stroke()
   }
  }
 }
 return {software:true,draw,resize,attach(s){sim=s;cache.clear();held=null;effects=[]},
  settings(next){let changed=next.quality!==set.quality;set={...next};if(changed&&W)resize(W,H)},
  event(k,o){if(o?.p&&((k==='explode'&&set.explosion)||(k==='spark'&&set.muzzle)))effects.push({p:o.p,t:0,size:k==='explode'?o.k: .12})}}
}
