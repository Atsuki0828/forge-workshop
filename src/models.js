// Procedural meshes. Each model is merged into as few vertex-coloured geometries as possible.
function modelKit(T){
 const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),V=new T.Vector3(),S=new T.Vector3(),col=new T.Color()
 function build(){
  let P=[],N=[],C=[],U=[]
  const b={
   // add(geometry,colour,position,rotation,scale,shade): shade darkens towards the bottom of the piece.
   add(geo,color,p=O,r=O,s=1,shade=0){
    let g=geo.index?geo.toNonIndexed():geo.clone()
    if(!g.attributes.normal)g.computeVertexNormals()
    g.computeBoundingBox()
    let lo=g.boundingBox.min.y,h=g.boundingBox.max.y-lo||1,pos=g.attributes.position
    let shades=Array.from({length:pos.count},(_,i)=>1-shade*(1-(pos.getY(i)-lo)/h))
    M.compose(V.set(...p),Q.setFromEuler(E.set(...r)),Array.isArray(s)?S.set(...s):S.set(s,s,s));g.applyMatrix4(M)
    col.set(color)
    let nor=g.attributes.normal
    for(let i=0;i<pos.count;i++){
     P.push(pos.getX(i),pos.getY(i),pos.getZ(i));N.push(nor.getX(i),nor.getY(i),nor.getZ(i))
     C.push(col.r*shades[i],col.g*shades[i],col.b*shades[i])
    }
    return b
   },
   done(){
    let g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(P,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(N,3))
    g.setAttribute('color',new T.Float32BufferAttribute(C,3))
    g.computeBoundingSphere()
    return g
   }
  }
  return b
 }
 // Box with rounded vertical edges and a bevel, centred on the origin.
 function rbox(w,h,d,r=.08){
  r=min(r,w/2.2,h/2.2,d/2.2)
  let s=new T.Shape(),x=w/2-r,y=d/2-r
  s.absarc(x,y,r*.6,0,PI/2);s.absarc(-x,y,r*.6,PI/2,PI);s.absarc(-x,-y,r*.6,PI,PI*1.5);s.absarc(x,-y,r*.6,PI*1.5,PI*2)
  let g=new T.ExtrudeGeometry(s,{depth:h-r*.8,bevelThickness:r*.4,bevelSize:r*.4,bevelSegments:1,curveSegments:2})
  g.rotateX(-PI/2);g.translate(0,-(h-r*.8)/2,0)
  return g
 }
 const boxG=(w,h,d)=>new T.BoxGeometry(w,h,d)
 const cyl=(top,bottom,h,n=10,open=false)=>new T.CylinderGeometry(top,bottom,h,n,1,open)
 const ball=(r,n=12,m=8,...rest)=>new T.SphereGeometry(r,n,m,...rest)
 const torus=(r,t,n=8,m=18,arc=PI*2)=>new T.TorusGeometry(r,t,n,m,arc)
 // Flat-shaded lump: vertices are pushed in or out by an amount that depends only on their position.
 function lump(geo,amount,seed){
  let g=geo.index?geo.toNonIndexed():geo,p=g.attributes.position
  for(let i=0;i<p.count;i++){
   let x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   let k=1+(wildRandom(round(x*97)+seed,round(y*89),round(z*83))-.5)*amount
   p.setXYZ(i,x*k,y*k,z*k)
  }
  g.computeVertexNormals()
  return g
 }
 const ico=(r,detail=0)=>new T.IcosahedronGeometry(r,detail)
 function tree(variant){
  let b=build(),leaf=[[0x2a7a55,0x3b9460,0x5cb267],[0x1f6650,0x2c8059,0x49a066],[0x4d8a3f,0x6aa747,0x92c455]][variant]
  b.add(cyl(.14,.3,1.5,7),0x8a5a39,[0,.7,0],O,1,.35)
  for(let [i,[r,h,y]] of [[1.35,1.7,1.85],[1.08,1.5,2.75],[.76,1.35,3.6]].entries())
   b.add(lump(new T.ConeGeometry(r,h,9,2),.2,variant*7+i),leaf[i],[0,y,0],[0,i*.7,0],1,.28)
  return b.done()
 }
 function rock(){
  let b=build()
  b.add(lump(ico(1.05,1),.42,3),0x8793a1,[0,.45,0],[0,.4,0],[1.15,.82,1],.35)
  b.add(lump(ico(.62,0),.4,9),0x9aa4ae,[.9,.2,.55],[.3,1,0],1,.3)
  for(let [x,y,z,r] of [[-.25,1.17,.2,.3],[.48,.9,-.35,.24],[-.7,.62,.62,.22],[.35,.62,.86,.2],[1.08,.6,.62,.17]])
   b.add(ico(r,0),0xf2a23c,[x,y,z],[x,y,z])
  return b.done()
 }
 function crystal(){
  let b=build()
  for(let [x,z,h,r,tx,tz,c] of [[0,0,2.1,.36,0,0,0x58e3ea],[-.52,.2,1.35,.24,.05,.38,0x35c6de],[.45,.28,1.05,.2,.28,-.36,0x7ef4ef],[.12,-.46,.85,.18,-.45,-.08,0x2fb4d6]]){
   let r2=[tx,0,tz],up=new T.Vector3(0,1,0).applyEuler(new T.Euler(...r2))
   b.add(cyl(r,r*.82,h,6),c,[x+up.x*h/2,up.y*h/2-.1,z+up.z*h/2],r2,1,.3)
   b.add(new T.ConeGeometry(r,r*1.7,6),0xd5ffff,[x+up.x*(h+r*.8),up.y*(h+r*.85)-.1,z+up.z*(h+r*.8)],r2)
  }
  b.add(lump(ico(.55,0),.35,5),0x52707c,[0,0,0],O,[1.5,.55,1.4])
  return b.done()
 }
 // Curved blades for wind-blown tufts; base colour is set per instance.
 function tuft(){
  let P=[],N=[],C=[]
  for(let i=0;i<7;i++){
   let a=i*2.4,d=.05+.2*wildRandom(i,91),h=.28+.34*wildRandom(i,92),w=.05,x=cos(a)*d,z=sin(a)*d,lean=.2*h
   let l=[x-sin(a)*w,0,z+cos(a)*w],r=[x+sin(a)*w,0,z-cos(a)*w],t=[x+cos(a)*lean,h,z+sin(a)*lean]
   for(let [v,k] of [[l,.8],[r,.8],[t,1.35]]){P.push(...v);N.push(0,1,0);C.push(k,k,k)}
  }
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(P,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(N,3))
  g.setAttribute('color',new T.Float32BufferAttribute(C,3))
  return g
 }
 function flower(){
  let b=build()
  b.add(cyl(.012,.018,.32,4),0x4f8f3c,[0,.16,0])
  for(let i=0;i<5;i++)b.add(ball(.06,6,4),0xffffff,[cos(i*1.26)*.065,.33,sin(i*1.26)*.065],O,[1,.4,1])
  b.add(ball(.038,6,4),0xffc531,[0,.35,0])
  return b.done()
 }
 function bush(){
  let b=build()
  for(let [x,y,z,r] of [[0,.28,0,.46],[.42,.18,.12,.3],[-.36,.2,-.14,.34],[.05,.16,.36,.27]])
   b.add(lump(ico(r,1),.28,round(r*100)),0xffffff,[x,y,z],O,[1,.85,1],.45)
  return b.done()
 }
 const pebble=()=>build().add(lump(ico(.2,0),.5,13),0xffffff,[0,.05,0],O,[1.3,.7,1],.3).done()
 function workshop(){
  let b=build()
  b.add(rbox(6.2,.35,4.7,.1),0x7c828c,[0,.12,0])
  b.add(rbox(5.8,2.9,4.2,.12),0xf1d8a8,[0,1.7,0],O,1,.22)
  for(let x of [-2.92,2.92])for(let z of [-2.12,2.12])b.add(rbox(.26,3,.26,.06),0xc4632c,[x,1.72,z])
  // Gable roof.
  let gable=new T.Shape();gable.moveTo(-3,0);gable.lineTo(3,0);gable.lineTo(0,1.35)
  b.add(new T.ExtrudeGeometry(gable,{depth:4.2,bevelEnabled:false}),0xdcc08f,[0,3.14,-2.1])
  for(let side of [-1,1]){
   b.add(boxG(3.6,.2,5),0x34506b,[side*1.6,3.93,0],[0,0,-side*.42])
   for(let i=0;i<5;i++)b.add(boxG(3.6,.07,.08),0x274058,[side*1.6,4.05,-2.2+i*1.1],[0,0,-side*.42])
  }
  b.add(rbox(.34,.22,5.1,.05),0xf09236,[0,4.66,0])
  b.add(boxG(3.1,2.35,.1),0x2f5262,[0,1.42,2.12])
  for(let i=0;i<6;i++)b.add(boxG(3,.05,.06),0x1c3342,[0,.5+i*.37,2.18])
  b.add(rbox(3.6,.26,.3,.05),0xf09236,[0,2.75,2.2])
  b.add(cyl(.26,.3,1.6,9),0x49606f,[-1.9,4.3,-1]);b.add(cyl(.34,.34,.16,9),0x2b3a48,[-1.9,5.13,-1])
  for(let [x,y,z,s] of [[3.55,.45,1.2,.9],[4.25,.4,.35,.8],[3.6,1.22,1.1,.6]]){
   b.add(rbox(s,s,s,.04),0xc98a48,[x,y,z],[0,x,0])
   b.add(boxG(s*1.03,s*.12,s*1.03),0x8c5a2c,[x,y,z],[0,x,0])
  }
  for(let [x,z] of [[-3.6,1.6],[-3.75,.75]]){
   b.add(cyl(.38,.38,.95,12),0x2f8f9d,[x,.48,z])
   for(let y of [.18,.78])b.add(torus(.39,.04,6,14),0x1d3b47,[x,y,z],[PI/2,0,0])
  }
  return b.done()
 }
 function windmill(){
  let b=build()
  b.add(cyl(.3,.62,9.4,10),0xeef1e6,[0,4.3,0],O,1,.2)
  b.add(rbox(.8,.75,1.5,.2),0xdfe5e0,[0,9,.1])
  b.add(ball(.34,10,7),0xf08a2e,[0,9,.95],O,[1,1,1.5])
  let r=build()
  for(let j=0;j<3;j++){
   let a=j*PI*2/3,at=k=>[-sin(a)*k,cos(a)*k,0]
   r.add(boxG(.3,3.1,.07),0xf8faf6,at(1.75),[0,0,a]);r.add(boxG(.3,.7,.08),0xf08a2e,at(3.6),[0,0,a])
  }
  return {body:b.done(),rotor:r.done()}
 }
 function tower(final){
  let b=build(),dark=final?0x32304f:0x3b4b69,trim=final?0x8c6fd6:0x8fa3bd
  b.add(cyl(2.55,2.85,.7,8),0x808a93,[0,.1,0])
  b.add(cyl(1.55,2.2,4.2,8),dark,[0,2.4,0],O,1,.25)
  b.add(cyl(1.15,1.55,3.9,8),dark,[0,6.4,0],O,1,.2)
  for(let [y,r] of [[.95,2.3],[4.5,1.75],[8.4,1.35]])b.add(cyl(r,r,.34,8),trim,[0,y,0])
  for(let i=0;i<4;i++){
   let a=i*PI/2
   b.add(boxG(.3,4.4,.9),trim,[sin(a)*1.95,2.3,cos(a)*1.95],[-.16,a,0])
  }
  b.add(cyl(1.6,1.15,.7,8),trim,[0,8.9,0]);b.add(cyl(.12,.2,4,7),trim,[0,11.2,0])
  let glow=build()
  for(let i=0;i<8;i++){let a=i*PI/4+PI/8;glow.add(boxG(.16,1.3,.08),0xffffff,[sin(a)*1.83,2.7,cos(a)*1.83],[-.155,a,0])}
  for(let y of [4.72,9.28])glow.add(torus(y>8?1.5:1.76,.07,6,24),0xffffff,[0,y,0],[PI/2,0,0])
  glow.add(ico(.55,1),0xffffff,[0,13.4,0])
  let shields=build()
  for(let j=0;j<4;j++){
   let a=j*PI/2
   shields.add(rbox(1,1.7,.18,.06),trim,[sin(a)*2.5,10.3,cos(a)*2.5],[0,a,0])
  }
  return {body:b.done(),glow:glow.done(),shields:shields.done()}
 }
 function wheel(){
  let b=build(),across=[0,0,PI/2]
  b.add(cyl(.45,.45,.4,16),0x232a36,O,across)
  for(let side of [-1,1])b.add(torus(.4,.09,6,18),0x2b3442,[side*.16,0,0],[0,PI/2,0])
  for(let i=0;i<12;i++){
   let a=i*PI/6
   b.add(boxG(.44,.11,.15),0x1a1f29,[0,cos(a)*.47,sin(a)*.47],[a,0,0])
  }
  b.add(cyl(.27,.27,.45,12),0xf4922f,O,across)
  b.add(cyl(.1,.1,.52,8),0xf5e6c4,O,across)
  for(let i=0;i<5;i++){
   let a=i*PI*2/5
   for(let side of [-1,1])b.add(ball(.035,6,4),0x233044,[side*.235,cos(a)*.18,sin(a)*.18])
  }
  return b.done()
 }
 function chassis(){
  let b=build()
  b.add(rbox(2.1,.38,3.5,.16),0x2a3345,[0,.68,0])
  b.add(rbox(2.34,.24,3.62,.14),0xf4902f,[0,.95,0])
  b.add(rbox(2.0,.1,3.3,.05),0xffa84a,[0,1.09,0])
  for(let [x,z] of Array.from({length:15},(_,i)=>slotAt(i)))b.add(rbox(.66,.04,.6,.05),0xd9761f,[x,1.15,z])
  b.add(rbox(2.2,.3,.2,.08),0x45536b,[0,.7,-1.86]);b.add(rbox(2.2,.26,.2,.08),0x45536b,[0,.7,1.86])
  for(let s of [-1,1]){
   b.add(ball(.14,10,7),0xfff6c8,[s*.78,.92,-1.83],O,[1,.8,.6])
   b.add(rbox(.34,.16,.08,.03),0xff4a2e,[s*.8,.9,1.84])
   b.add(rbox(.12,.12,3.3,.04),0xf5e6c4,[s*1.14,1.14,0])
   for(let z of [-1.22,1.22]){
    // Mudguards and axles.
    b.add(torus(.62,.1,5,14,PI),0xe5781f,[s*1.3,.52,z],[0,PI/2,0],[1,1,1.9])
    b.add(cyl(.11,.11,.7,8),0x55647c,[s*.95,.55,z],[0,0,PI/2])
   }
  }
  return b.done()
 }
 // Seated or standing explorer. Limbs are separate so they can swing.
 function person(){
  let body=build(),leg=build(),arm=build()
  body.add(rbox(.62,.72,.42,.14),0xf5752b,[0,1.02,0],O,1,.18)
  body.add(rbox(.66,.12,.46,.03),0x2a3548,[0,.74,0])
  body.add(rbox(.52,.6,.28,.1),0x3f6a80,[0,1.08,.34]);body.add(rbox(.4,.12,.05,.02),0x5ee6e0,[0,1.16,.5])
  body.add(cyl(.11,.11,.56,8),0x8a5a39,[0,1.45,.34],[0,0,PI/2])
  body.add(ball(.31,14,10),0xffcf9a,[0,1.66,0])
  body.add(ball(.355,14,8,0,PI*2,0,PI*.52),0xffb23a,[0,1.73,0])
  body.add(torus(.34,.05,6,20),0xe4861f,[0,1.74,0],[PI/2,0,0])
  body.add(rbox(.46,.14,.08,.03),0x233044,[0,1.66,-.29])
  for(let s of [-1,1])body.add(ball(.038,8,6),0x6ff0ea,[s*.11,1.66,-.335])
  leg.add(cyl(.12,.11,.5,8),0x2b3a55,[0,-.25,0]);leg.add(rbox(.26,.2,.38,.07),0x222a38,[0,-.54,-.05])
  arm.add(cyl(.1,.09,.48,8),0xf5752b,[0,-.22,0]);arm.add(ball(.11,8,6),0x3a4358,[0,-.5,0])
  return {body:body.done(),leg:leg.done(),arm:arm.done()}
 }
 function part(k){
  let b=build(),extra=build()
  if(k===0)b.add(rbox(.5,.12,.4,.05),0x55647c,[0,.06,0]).add(cyl(.1,.1,.66,8),0x8b9ab3,[0,.14,0],[0,0,PI/2])
  if(k===1){
   b.add(rbox(.62,.34,.56,.08),0xd8a13c,[0,.19,0])
   for(let i=0;i<5;i++)b.add(boxG(.68,.06,.05),0x6d4a1a,[0,.4,-.2+i*.1])
   b.add(cyl(.07,.07,.34,8),0x8b9ab3,[.2,.52,.16]).add(cyl(.09,.09,.08,8),0x2a3345,[.2,.72,.16])
  }
  if(k===2){
   b.add(cyl(.27,.32,.22,12),0x3f5470,[0,.11,0])
   extra.add(rbox(.42,.28,.46,.1),0x6a86a3,[0,.34,0]).add(cyl(.09,.11,1.1,10),0x2a3a52,[0,.36,-.7],[PI/2,0,0])
   for(let z of [-.55,-.85,-1.15])extra.add(torus(.12,.035,6,12),0x63f0e8,[0,.36,z])
  }
  if(k===3){
   for(let s of [-1,1]){
    let wing=new T.Shape();wing.moveTo(0,-.6);wing.lineTo(3.1,-.2);wing.quadraticCurveTo(3.45,.1,3.1,.38);wing.lineTo(0,.58)
    let g=new T.ExtrudeGeometry(wing,{depth:.1,bevelThickness:.03,bevelSize:.03,bevelSegments:1,curveSegments:4})
    g.rotateX(PI/2)
    if(s<0){g.scale(-1,1,1);let a=g.attributes.position
     // Mirroring flips the winding, so swap two corners of every triangle.
     for(let i=0;i<a.count;i+=3)for(let n of [a,g.attributes.normal]){
      let t=[n.getX(i+1),n.getY(i+1),n.getZ(i+1)]
      n.setXYZ(i+1,n.getX(i+2),n.getY(i+2),n.getZ(i+2));n.setXYZ(i+2,...t)
     }
    }
    b.add(g,0xf6f1e2,[s*.45,.24,0],[0,0,s*.07])
    b.add(rbox(.2,.5,.8,.06),0xf4902f,[s*3.62,.62,.1],[0,0,s*.07])
    b.add(boxG(1.7,.015,.16),0x2bb8c4,[s*2,.36,.02],[0,s*.06,s*.07])
   }
  }
  if(k===4){
   b.add(rbox(.3,.36,.3,.08),0x55647c,[0,.18,0]).add(cyl(.26,.2,.7,12),0x25a6a8,[0,.5,.1],[PI/2,0,0])
   b.add(ball(.13,10,7),0xf5e6c4,[0,.5,.52])
   for(let i=0;i<3;i++){let a=i*PI*2/3;extra.add(boxG(.17,.85,.035),0xf4902f,[-sin(a)*.44,cos(a)*.44,0],[0,0,a])}
  }
  if(k===5){
   b.add(rbox(.72,.26,.66,.1),0xaab8c6,[0,.14,0])
   b.add(rbox(.54,.14,.48,.08),0x8797a8,[0,.32,0])
   for(let x of [-.26,.26])for(let z of [-.23,.23])b.add(ball(.05,8,6),0x4a5868,[x,.29,z])
  }
  if(k===6){
   b.add(rbox(.3,.16,.3,.06),0x55647c,[0,.08,0]).add(torus(.27,.1,8,18,PI),0xd8483a,[0,.62,0],[0,0,PI])
   for(let s of [-1,1])b.add(cyl(.1,.1,.2,10),0xf1f4f6,[s*.27,.72,0])
   b.add(cyl(.08,.08,.24,8),0x8b9ab3,[0,.28,0])
  }
  if(k===7){
   b.add(rbox(.6,.4,.5,.08),0xf4f7f2,[0,.22,0]).add(boxG(.34,.02,.11),0x3fae5a,[0,.43,0]).add(boxG(.11,.022,.34),0x3fae5a,[0,.43,0])
   b.add(cyl(.02,.02,.5,6),0x8b9ab3,[.22,.66,.16]).add(ball(.07,8,6),0x7dff9a,[.22,.93,.16])
  }
  return {base:b.done(),move:extra.done()}
 }
 function drone(boss){
  let b=build(),main=boss?0x6e2a5c:0xd8483a,dark=0x2b2136
  b.add(ball(.66,14,10),main,[0,0,0],O,[1.1,.78,1.1],.3)
  b.add(torus(.74,.09,6,22),dark,[0,0,0],[PI/2,0,0])
  b.add(ball(.3,12,9),dark,[0,.02,.55],O,[1.25,1,.6])
  for(let x of [-1,1])for(let z of [-1,1]){
   b.add(boxG(.1,.1,.9),dark,[x*.55,.12,z*.55],[0,x*z*PI/4,0])
   b.add(cyl(.13,.13,.2,8),main,[x*.86,.2,z*.86])
  }
  if(boss){
   for(let i=0;i<8;i++){let a=i*PI/4;b.add(new T.ConeGeometry(.15,.65,6),0xf2c14e,[sin(a)*.82,0,cos(a)*.82],[PI/2,0,-a])}
   b.add(new T.ConeGeometry(.3,.6,8),0xf2c14e,[0,.72,0])
  }
  let eye=build().add(ball(.15,10,8),0xffffff,[0,.02,.72])
  let rotor=build().add(boxG(.82,.025,.09),0x9fb0c4).add(boxG(.09,.025,.82),0x9fb0c4)
  return {body:b.done(),eye:eye.done(),rotor:rotor.done()}
 }
 return {build,rbox,boxG,cyl,ball,torus,ico,lump,tree,rock,crystal,tuft,flower,bush,pebble,workshop,windmill,tower,wheel,chassis,person,part,drone}
}
