const ink=0x26323e,metal=0x899eae,orange=0xf77e32,white=0xe4eced
const pack=(r,g,b)=>0xff000000|clip(r|0,0,255)|(clip(g|0,0,255)<<8)|(clip(b|0,0,255)<<16)
function tint(c,f=1,h=0){
 return pack((c>>16)*f+h,((c>>8)&255)*f+h,(c&255)*f+h)
}
function raster(W,H,pixels=new Uint32Array(W*H)){
 let zbuf=new Float32Array(W*H),ids=new Int32Array(W*H)
 let nearPlane=3,haze=false
 let eye,u,v,f,lens,cx=W/2,cy=H/2,id=0
 function look(at,target,fov=48,near=3){
  nearPlane=near;haze=near<1
  eye=at;f=unit(sub(target,eye));u=unit(cross(f,Y));v=cross(f,u)
  lens=H/(2*Math.tan(fov*rad/2))
  zbuf.fill(0);pixels.fill(tint(ink));ids.fill(0)
 }
 function project(q){
  let x=q[0]-eye[0],y=q[1]-eye[1],h=q[2]-eye[2],z=1/(x*f[0]+y*f[1]+h*f[2])
  return [cx+(x*u[0]+y*u[1]+h*u[2])*lens*z,cy+(x*v[0]+y*v[1]+h*v[2])*lens*z,z]
 }
 function ray(x,y,h){
  let D=add(f,add(mul(u,(x-cx)/lens),mul(v,(y-cy)/lens)))
  return add(eye,mul(D,(h-eye[1])/D[1]))
 }
 let finish=null
 function material(p,mark){
  if(!p){finish=null;return}
  let b=stats(p),c=cos(p.a),s=sin(p.a),scale=strainScale(p)
  let colors=p.T.map((t,i)=>{
   let oxide=1-exp(-sqrt(p.oxide2?.[i]||0)/8)
   let base=materials[p.mat].color
   let glow=clip((t-430)/1000,0,1)
   return [0,1,2].map(k=>{
    let metal=(base>>(16-8*k))&255
    let cold=metal*(1-oxide)+[46,56,68][k]*oxide
    return cold*(1-glow)+[420*glow,215*glow**2,110*glow**4][k]
   })
  })
  finish={p,b,c,s,scale,colors,mark}
 }
 function tri(a,b,c,col,light){
  if(a[1]>b[1]){let t=a;a=b;b=t}
  if(b[1]>c[1]){let t=c;c=b;b=t}
  if(a[1]>b[1]){let t=a;a=b;b=t}
  let y0=max(0,Math.ceil(a[1]-.5)),y1=min(H,Math.ceil(c[1]-.5))
  if(y0>=y1)return
  let dy=c[1]-a[1],ax=(c[0]-a[0])/dy,az=(c[2]-a[2])/dy
  for(let y=y0;y<y1;y++){
   let h=y+.5,up=h<b[1],q=up?a:b,r=up?b:c,k=(h-q[1])/(r[1]-q[1])
   let L=a[0]+(h-a[1])*ax,R=q[0]+k*(r[0]-q[0]),l=a[2]+(h-a[1])*az,s=q[2]+k*(r[2]-q[2])
   if(R<L){let t=L;L=R;R=t;t=l;l=s;s=t}
   let x=max(0,Math.ceil(L-.5)),end=min(W,Math.ceil(R-.5))
   let dz=(s-l)/(R-L),z=l+(x+.5-L)*dz
   if(finish&&x<end){
    let {p,b,c:ca,s:sa,scale,colors,mark}=finish
    let ry=f[1]+v[1]*(h-cy)/lens,oy=eye[1]-p.pos[1]-3
    let dx=(x+.5-cx)/lens,dy=(h-cy)/lens
    let rx=f[0]+u[0]*dx+v[0]*dy,rz=f[2]+u[2]*dx+v[2]*dy
    let ox=eye[0]-p.pos[0],oz=eye[2]-p.pos[2],du=u[0]/lens,dv=u[2]/lens
    for(let i=y*W+x,stop=y*W+end;i<stop;i++,z+=dz,rx+=du,rz+=dv){
     if(z<=zbuf[i])continue
     let wx=ox+rx/z,wz=oz+rz/z,X=(ca*wx+sa*wz)/scale,Z=(ca*wz-sa*wx)/scale
     let t=clip((X-b.lo[0])*16/b.size[0]-.5,0,15),j=t|0,r=t-j
     let a=colors[j],d=colors[min(15,j+1)]
     let grain=(Math.imul(Math.floor(Z*7),1193377)^Math.imul(Math.floor(X*.11),67493))&31
     let band=rx*.88+rz*.46+.62
     let shine=p.mat<6?44/(1+band*band*36)+grain*.43-10:p.mat===6?sin(Z*2+sin(X*.055+Z*.3)*2)*14+grain*.35-6:grain*.2-3
     let cr=(a[0]+(d[0]-a[0])*r)*light+shine,cg=(a[1]+(d[1]-a[1])*r)*light+shine,cb=(a[2]+(d[2]-a[2])*r)*light+shine
     let tag=mark?mark([X,(oy+ry/z)/scale+b.lo[1],Z]):0
     if(tag){
      let [tr,tg,tb,m]=markColors[tag]
      cr+=(tr*light-cr)*m;cg+=(tg*light-cg)*m;cb+=(tb*light-cb)*m
     }
     pixels[i]=pack(cr,cg,cb)
     zbuf[i]=z;ids[i]=id
    }
    continue
   }
   for(let i=y*W+x,stop=y*W+end;i<stop;i++,z+=dz){
    if(z>zbuf[i]){zbuf[i]=z;pixels[i]=col;ids[i]=id}
   }
  }
 }
 function face(F,color,shiny=false){
  let a=F[0],n=cross(sub(F[1],a),sub(F[2],a))
  if(dot(n,sub(eye,a))<=0)return
  n=unit(n)
  let L=.63+.4*n[1]-.18*n[0]+.13*n[2],hot=0
  if(shiny){
   let refl=unit(add(unit(sub(eye,mean(F))),[-.35,.85,-.35]))
   hot=65*max(0,dot(n,refl))**12
  }
  let col=tint(color,L,hot)
  if(haze){
   let fog=clip((dot(sub(a,eye),f)-23)/105,0,.94)
   col=pack((col&255)*(1-fog)+192*fog,((col>>8)&255)*(1-fog)+221*fog,((col>>16)&255)*(1-fog)+218*fog)
  }
  let clipped=false
  for(let q of F)if((q[0]-eye[0])*f[0]+(q[1]-eye[1])*f[1]+(q[2]-eye[2])*f[2]<nearPlane){clipped=true;break}
  if(clipped){
   let next=[],prev=F.at(-1),pd=dot(sub(prev,eye),f)-nearPlane
   for(let q of F){
    let d=dot(sub(q,eye),f)-nearPlane
    if((d>=0)!==(pd>=0))next.push(add(prev,mul(sub(q,prev),pd/(pd-d))))
    if(d>=0)next.push(q)
    prev=q;pd=d
   }
   F=next
  }
  let A=F.map(project)
  for(let i=2;i<A.length;i++)tri(A[0],A[i-1],A[i],col,L)
 }
 function solid(cells,color,fn=x=>x,shine=false){
  const transform=cells.length<10?fn:(()=>{
   let vertices=new Map()
   return p=>{
    let q=vertices.get(p)
    if(!q){q=fn(p);vertices.set(p,q)}
    return q
   }
  })()
  for(let c of cells)for(let F of c)face(F.map(transform),color,shine)
 }
 function block(x,y,z,w,h,d,col,fn){
  solid([box(w,h,d,[x,y,z])],col,fn)
 }
 function rod(p,q,r,color,k=12,fn=a=>a){
  let n=unit(sub(q,p)),i=mul(unit(cross(n,abs(n[1])<.9?Y:X)),r),j=cross(n,i)
  let A=[],B=[]
  for(let l=0;l<k;l++){
   let a=l*2*PI/k,t=add(mul(i,cos(a)),mul(j,sin(a)))
   A.push(fn(add(p,t)));B.push(fn(add(q,t)))
  }
  for(let l=0;l<k;l++){let s=(l+1)%k;face([A[l],A[s],B[s],B[l]],color,true)}
  face(A.reverse(),color);face(B,color)
 }
 function line(p,q,color,width=1){
  let [x,y,z]=project(p),[r,s,t]=project(q)
  if(min(z,t)<=0)return
  let steps=min(5000,Math.ceil(max(abs(x-r),abs(y-s))))
  for(let i=0;i<=steps;i++){
   let m=i/(steps||1),a=round(x+(r-x)*m),b=round(y+(s-y)*m)
   if(a>=0&&a<W-width&&b>=0&&b<H-width)for(let j=0;j<width;j++)for(let k=0;k<width;k++){
    let ix=(b+j)*W+a+k
    if(zbuf[ix]<(z+(t-z)*m)*1.001)pixels[ix]=tint(color)
   }
  }
 }
 function save(buff){
  if(!buff)return [zbuf.slice(),pixels.slice(),ids.slice()]
  buff[0].set(zbuf);buff[1].set(pixels);buff[2].set(ids)
  return buff
 }
 function load(buff){zbuf.set(buff[0]);pixels.set(buff[1]);ids.set(buff[2])}
 function pick(x,y){
  let inv=zbuf[Math.floor(y)*W+Math.floor(x)]
  if(!(inv>0))return null
  let direction=add(f,add(mul(u,(Math.floor(x)+.5-cx)/lens),mul(v,(Math.floor(y)+.5-cy)/lens)))
  return add(eye,mul(direction,1/inv))
 }
 return {material,eye:()=>eye,W,H,pixels,ids,look,project,ray,pick,face,solid,block,rod,line,save,load,select:i=>id=i}
}
let workshopFaces
function simpleRoom(g){
 if(!workshopFaces){
  let batch=[]
  room({select(){},block(x,y,z,w,h,d,c){
   for(let f of box(w,h,d,[x,y,z]))batch.push([f,c])
  }},false)
  workshopFaces=batch
 }
 g.select(0)
 for(let [f,c] of workshopFaces)g.face(f,c)
}
function room(g,detail=true){
 const {block:B,rod:R,line:L}=g
 g.select(0)
 B(0,-880,0,8200,60,8200,0x68727b)
 for(let x=-4000;x<=4000;x+=500){
  B(x,-849,0,3,1,8000,0x454f57);B(0,-849,x,8000,1,3,0x454f57)
 }
 for(let s of [-1,1]){
  B(0,700,s*4050,8100,3100,100,0xb1c0c3)
  B(s*4050,700,0,100,3100,8100,0x96a8b2)
  B(0,-320,s*3990,8000,1060,30,0x355367)
  B(s*3990,-320,0,30,1060,8000,0x355367)
  B(0,235,s*3990,8000,45,30,orange)
  B(s*3990,235,0,30,45,8000,orange)
  B(s*1200,-847,0,40,2,7300,0xf3c965)
  for(let x=-3000;x<=3000;x+=1500){
   B(x,1100,s*3985,1310,1150,40,ink)
   for(let i of [-1,1])B(x+i*316,1100,s*3955,596,1060,35,0xd1efff)
   B(s*3940,600,x,100,3000,100,0x495563)
  }
  for(let i of [-1,1])B(i*700,-442,s*325,75,805,75,ink)
  B(s*3320,-310,-2200,920,1080,750,s>0?orange:0x237678)
  for(let i=0;i<6;i++){
   B(s*3320,-730+i*160,-1815,840,130,38,ink)
   B(s*3320,-713+i*160,-1790,400,25,20,metal)
  }
 }
 B(0,2300,0,8000,50,8000,0x64737d)
 for(let i=-3;i<=3;i++)B(i*1000,2220,0,220,60,7100,white)
 B(0,-44,0,1600,40,840,ink)
 B(0,-14,0,1620,28,860,0xc58650)
 if(detail){
  for(let z=-400;z<=400;z+=50){
   L([-800,.1,z],[800,.1,z],0x915635)
   for(let i=1;i<9;i++){
    let a=z+i*5.4,prev=[-800,.2,a]
    for(let x=-700;x<=800;x+=100){
     let next=[x,.2,a+sin(x*.008+i*9+z)*1.6]
     L(prev,next,i%3?0xba7848:0xd99762);prev=next
    }
   }
  }
 }
 B(0,1,0,960,2,585,0x284955)
 B(0,-305,0,1390,35,640,0x374b54)
 if(!detail)return
 for(let i=-19;i<=19;i++)L([25*i,2.1,-275],[25*i,2.1,275],i%4?0x375967:0x537581)
 for(let i=-11;i<=11;i++)L([-475,2.1,i*25],[475,2.1,i*25],i%4?0x375967:0x537581)
 for(let i=0;i<42;i++)L([-410+i*20,2.2,277],[-410+i*20,2.2,i%5?272:266],0x9ab3ac)
 // machined bench vise
 B(-470,21,-86,176,41,135,0x303942)
 B(-470,62,-86,110,49,194,orange)
 for(let z of [-164,-15]){
  B(-470,94,z,155,64,39,0xe06828);B(-470,127,z,156,11,39,metal)
  B(-470,115,z+(z<-90?23:-23),156,30,8,ink)
 }
 R([-470,70,-60],[-470,70,62],19,metal)
 R([-566,70,50],[-381,70,50],6,metal)
 for(let x of [-566,-381])R([x-8,70,50],[x+8,70,50],11,ink)
 // pegboard, parts bins, wrenches
 B(0,320,-403,1500,640,24,0x334352)
 for(let j=0;j<5;j++)B(0,38+j*85,-385,1480,7,15,0x1f2b38)
 for(let i=-3;i<=3;i++){
  let x=i*138
  B(x,36,-327,124,72,106,i%3?0x427589:orange)
  B(x,72,-327,110,2,92,0x192933)
  B(x,40,-273,62,22,3,white)
  for(let t=0;t<3;t++)R([x-35+t*34,66,-327],[x-35+t*34,85,-327],12,metal,6)
  let y=175+abs(i)*12
  R([x,y,-365],[x,y+174,-365],11,metal,8)
  R([x,y,-369],[x,y,-357],24,metal,10)
  R([x,y,-356],[x,y,-355],13,ink,6)
 }
 // steel rule, driver, brass offcuts
 B(8,4,226,390,3,30,0xadbcc0)
 for(let i=-38;i<=38;i++)L([8+i*5,6,211],[8+i*5,6,i%5?217:226],ink)
 R([237,15,150],[445,15,150],5,metal)
 R([333,15,150],[458,15,150],17,orange)
 R([345,15,150],[435,15,150],18,ink,8)
 for(let i=0;i<4;i++)R([345+i*28,16,-225],[345+i*28,16,56],13,0xd9a85b)
 for(let x of [-300,-255,-210]){R([x,2,158],[x,15,158],15,metal,6);R([x,15,158],[x,16,158],7,ink,10)}
}
function drawParts(g,w,rolling=false,pass='all',mark=null){
 const {block:B,rod:R,line:L}=g,car=w.car,pads=new Map()
 let G=rolling?assembly(w).group:null
 const carPos=q=>add(rot(q,car.a+PI/2),[car.x*1000,-850+w.radius*2,car.z*1000])
 for(let [i,p] of w.parts.entries()){
  let b=stats(p),s=strainScale(p),shift=p.broken?30:0
  function transform(q){
   let a=worldPoint(p,mul(q,s))
   a[1]+=3-b.lo[1]*s;a[0]+=shift
   return rolling&&G.has(i)?carPos(a):a
  }
  if(pass!=='fixtures'){
  if(!rolling){
   g.select(0)
   // Project the silhouette onto the mat along the key light.
   const shell=exterior.get(p.cells)||p.cells
   g.solid(shell,0x132d37,q=>{
    let v=transform(q)
    return [v[0]+.48*v[1],2.35,v[2]-.32*v[1]]
   })
  }
  g.select(i+1)
  g.material(p,mark?.id===i?mark.fn:null)
  g.solid(exterior.get(p.cells)||p.cells,materials[p.mat].color,transform)
  g.material(null)
  }
  if(pass==='body')continue
  g.select(i+1)
  for(let ax of w.axles.filter(a=>a.part===i)){
   let radius=w.radius,t=b.size[2]/2+15
   let axis=q=>transform(add(q,[ax.x,b.lo[1]+(rolling?-radius-3:radius),b.mid[2]]))
   R([0,0,-t],[0,0,t],4,metal,8,axis)
   for(let side of [-1,1]){
    let steering=ax.role==='操舵'?(car.steering||0)*rad:0
    let wheel=q=>axis(add(rot(q,steering),[0,0,side*t]))
    R([0,0,-12],[0,0,12],radius,0x20282e,18,wheel)
    R([0,0,-14],[0,0,14],radius*.61,orange,12,wheel)
    R([0,0,-15],[0,0,15],radius*.29,ink,6,wheel)
   }
  }
  for(let d of w.elec.filter(e=>e.mount===i)){
   let pos=add(b.mid,[d.pos[0],b.size[1]/2,d.pos[2]]),fn=q=>transform(add(q,pos)),type=d.type
   let paint=d.burn?0x372926:type==='AVR'?0x187866:type==='電池'?0xcb5041:0x33495a
   B(0,4,0,42,8,31,paint,fn)
   for(let x of [-15,15])R([x,8,10],[x,10,10],3,0xffc969,8,fn)
   if(!rolling)for(let [pin,left] of [[d.a,-15],[d.b,15]]){
    let from=fn([left,10,10]),to=pads.get(pin)
    if(to){
     let crown=add(mean([from,to]),[0,19+pin%4*2,0]),prev=from
     for(let i=1;i<=6;i++){
      let t=i/6,pt=add(add(mul(from,(1-t)**2),mul(to,t*t)),mul(crown,2*t*(1-t)))
      R(prev,pt,1.25,[0x1a1d24,0xe44835,0xf7bc3c,0x5ae6d9][pin%4],5);prev=pt
     }
    }
    pads.set(pin,from)
   }
   if(type==='モーター'){
    R([0,19,-20],[0,19,18],13,metal,16,fn)
    R([0,19,18],[0,19,32],4,ink,10,fn)
    R([0,19,32],[cos(d.angle)*12,19+sin(d.angle)*12,32],3,orange,6,fn)

   }else if(type==='サーボ'){
    B(0,17,0,28,20,24,0x3065a5,fn)
    R([0,28,0],rot([22,28,0],d.angle*rad),4,white,8,fn)
   }else if(type==='カメラ'){
    B(0,22,0,26,29,29,ink,fn);R([-12,22,0],[-24,22,0],10,0x446279,16,fn)
   }else if(type==='LED')R([0,7,0],[0,24,0],9,d.burn?ink:d.I>.001?0xff3b26:0x86292b,14,fn)
   else if(type==='無線')R([0,7,0],[0,75,0],3,ink,8,fn)
   else if(type==='抵抗'){
    R([-16,13,0],[16,13,0],6,0xd4ac74,8,fn)
    for(let x of [-9,-4,2])R([x,13,0],[x+2,13,0],6.4,0x883328,8,fn)
   }else B(0,13,0,22,10,16,ink,fn)
  }
 }
 if(pass==='body')return
 g.select(0)
 for(let j of w.links)if(!j.broken){
  let a=w.parts[j.a],b=w.parts[j.b]
  let pt=p=>{let s=stats(p);return worldPoint(p,[s.mid[0],s.size[1]+4,s.mid[2]])}
  if(['ばね','軸受','関節','歯車'].includes(j.type)){
   let x=pt(a),y=pt(b),n=unit(sub(y,x)),u=cross(n,Y),prev=x
   if(j.type==='ばね'){
    for(let i=1;i<=72;i++){
     let q=add(add(x,mul(sub(y,x),i/72)),add(mul(Y,8+sin(i*PI/4)*6),mul(u,cos(i*PI/4)*6)))
     R(prev,q,1.5,metal,5);prev=q
    }
   }else{
    R(add(x,[0,8,0]),add(y,[0,8,0]),3,metal)
    for(let v of [x,y])R(v,add(v,[0,15,0]),j.width,orange,12)
   }
   continue
  }
  let mid=j.anchor||mean([pt(a),pt(b)]),d=mul(rot(j.direction||Z,a.a),j.length/2)
  if(j.anchor&&!j.direction)mid=[mid[0],min(pt(a)[1],pt(b)[1]),mid[2]]
  R(sub(mid,d),add(mid,d),max(1,j.width/2),0xa6a9a9,10,rolling?carPos:undefined)
 }
}
function cameraView(g,w){
 let camera=w.elec.find(e=>e.type==='カメラ'&&live(e))
 let mount=camera?w.parts[camera.mount]:w.parts[0],b=stats(mount)
 let a=w.car.a+mount.a,p=[w.car.x*1000,-850+w.radius*2+b.size[1]+25,w.car.z*1000]
 if(camera){
  let offset=worldPoint(mount,add(b.mid,[camera.pos[0]-24,0,camera.pos[2]]))
  p=add(p,rot(offset,w.car.a+PI/2))
 }
 g.look(p,add(p,[sin(a),-.085,-cos(a)]),68)
 simpleRoom(g)
 return g.pixels
}
