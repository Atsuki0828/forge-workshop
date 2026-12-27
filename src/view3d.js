// The adventure's WebGL view. It only reads the simulation state; rules live in wild.js.
// three.js is the global THREE from vendor/three.min.js.
function view3d(canvas,options={}){
 const T=THREE
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 renderer.toneMapping=T.NeutralToneMapping
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.2,1200)
 const textures=textureKit(T,options.files,options.base),kit=modelKit(T),fx=fxKit(T,scene,textures)
 const C=hex=>new T.Color(hex),M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(0,0,0,'YXZ'),V=new T.Vector3(),S=new T.Vector3()
 let set={quality:'auto',shadow:1,grass:1,explosion:1,dust:1,muzzle:1},W=1,H=1,dpr=1,ratio=1,slow=0,fast=0,time=0
 scene.fog=new T.Fog(0xc4e4ea,80,290)

 // ---- light and sky
 const hemi=new T.HemisphereLight(0xcfeaff,0x8a9a63,1.75),sun=new T.DirectionalLight(0xfff0d2,2.3),sunDir=new T.Vector3(-.45,.72,.52).normalize()
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:170})
 sun.shadow.bias=-.0004;sun.shadow.normalBias=.05
 scene.add(hemi,sun,sun.target)
 const skyUniforms={top:{value:C(0x3f8fd8)},horizon:{value:C(0xc4e4ea)},sunDir:{value:sunDir},map:{value:null},mapOn:{value:0}}
 const sky=new T.Mesh(new T.SphereGeometry(700,32,16),new T.ShaderMaterial({uniforms:skyUniforms,side:T.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 top,horizon,sunDir;uniform sampler2D map;uniform float mapOn;varying vec3 d;
  void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(horizon,top,pow(h,.55));
  if(mapOn>.5){vec3 t=texture2D(map,vec2(atan(n.z,n.x)/6.2831853*2.,clamp(n.y*1.6+.04,0.,.99))).rgb;c=mix(horizon,t,smoothstep(.0,.16,h));}
  float s=max(dot(n,sunDir),0.);c+=vec3(1.,.85,.55)*(pow(s,600.)*1.6+pow(s,12.)*.16);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }`}))
 sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky)
 textures.load('sky_day',img=>{let t=new T.Texture(img);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.MirroredRepeatWrapping;t.needsUpdate=true;skyUniforms.map.value=t;skyUniforms.mapOn.value=1})

 // ---- distant mountains and clouds, carried with the player
 const far=new T.Group();scene.add(far)
 {
  let b=kit.build()
  for(let ring of [0,1])for(let i=0;i<22;i++){
   let a=(i+ring*.5)*PI*2/22+wildRandom(i,ring,31)*.18,r=ring?455:345,h=(ring?80:40)+wildRandom(i,ring,32)*(ring?55:42),w=h*(1+wildRandom(i,ring,33)*.5)
   let g=kit.lump(new T.ConeGeometry(w,h,11,5).toNonIndexed(),.2,i+ring*40),p=g.attributes.position,n=g.attributes.normal,colors=[]
   for(let k=0;k<p.count;k+=3){
    let y=(p.getY(k)+p.getY(k+1)+p.getY(k+2))/3/h+.5,light=.72+.34*max(0,n.getX(k)*-.45+n.getY(k)*.72+n.getZ(k)*.52)
    let c=C(y>.66?0xf4f9ff:y>.3?0x6c86a6:0x648a8c).multiplyScalar(light).lerp(C(0xc4e4ea),ring?.62:.4)
    for(let q=0;q<3;q++)colors.push(c.r,c.g,c.b)
   }
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.translate(cos(a)*r,h/2-12,sin(a)*r)
   let mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,fog:false}))
   far.add(mesh)
  }
 }
 const cloudMat=new T.SpriteMaterial({map:textures.get('cloud'),transparent:true,opacity:.86,fog:false,depthWrite:false})
 const clouds=Array.from({length:18},(_,i)=>{
  let s=new T.Sprite(cloudMat),r=190+wildRandom(i,41)*190,a=i*2.4,w=70+wildRandom(i,42)*80
  s.position.set(cos(a)*r,75+wildRandom(i,43)*70,sin(a)*r);s.scale.set(w,w*.5,1);far.add(s);return s
 })

 // ---- terrain: a fine grid around the player inside a coarse one
 const groundNames=['ground_grass','ground_sand','ground_frost','ground_moss','ground_rock','ground_dirt']
 const tints=[0x9cc95a,0xe0b26a,0xc3dbe0,0x66a37c,0x8d97a3,0xbd9868].map(C)
 const groundUniforms={}
 groundNames.forEach((n,i)=>{groundUniforms['g'+i]={value:textures.get(n,()=>{groundUniforms['k'+i].value.setScalar(.82)})};groundUniforms['k'+i]={value:tints[i].clone()}})
 const terrainMat=new T.MeshLambertMaterial()
 terrainMat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,groundUniforms)
  shader.vertexShader='attribute vec4 splat;attribute vec2 extra;varying vec4 vSplat;varying vec2 vExtra;varying vec3 vW;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSplat=splat;vExtra=extra;vW=(modelMatrix*vec4(transformed,1.)).xyz;')
  let head='varying vec4 vSplat;varying vec2 vExtra;varying vec3 vW;'+groundNames.map((_,i)=>'uniform sampler2D g'+i+';uniform vec3 k'+i+';').join('')+'\n'
  shader.fragmentShader=head+shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 gu=vW.xz/7.;
   vec3 gc=texture2D(g0,gu).rgb*k0*vSplat.x+texture2D(g1,gu).rgb*k1*vSplat.y+texture2D(g2,gu).rgb*k2*vSplat.z+texture2D(g3,gu).rgb*k3*vSplat.w;
   gc=mix(gc,texture2D(g4,gu*.6).rgb*k4,vExtra.x);
   gc=mix(gc,texture2D(g5,gu).rgb*k5,vExtra.y);
   float macro=texture2D(g0,vW.xz/61.).r*.6+texture2D(g3,vW.zx/23.).r*.4;
   diffuseColor.rgb=gc*(.45+macro*.95)*1.12;`)
 }
 const smooth=(a,b,x)=>{let t=clip((x-a)/(b-a),0,1);return t*t*(3-2*t)}
 function biome(x,z){
  let sand=smooth(56,80,x),frost=smooth(-122,-148,z)*(1-sand),moss=smooth(-52,-78,x)*(1-frost)
  return [max(0,1-sand-frost-moss),sand,frost,moss]
 }
 // Worn earth: around the workshop and along the lines from it to each tower.
 function path(x,z){
  let d=hypot((x+4)/1.3,z+1)-6,k=1-smooth(0,4,d)
  for(let [tx,tz] of towersWild){
   let u=clip((x*tx+z*tz)/(tx*tx+tz*tz),0,1),wob=sin(u*hypot(tx,tz)*.09)*2.4
   k=max(k,(1-smooth(1,3.4,hypot(x-tx*u+wob,z-tz*u)))*.9,1-smooth(4,8,hypot(x-tx,z-tz)))
  }
  return k
 }
 function grid(n,step,sink){
  let g=new T.PlaneGeometry(1,1,n-1,n-1)
  g.setAttribute('splat',new T.Float32BufferAttribute(new Float32Array(n*n*4),4))
  g.setAttribute('extra',new T.Float32BufferAttribute(new Float32Array(n*n*2),2))
  let mesh=new T.Mesh(g,terrainMat);mesh.frustumCulled=false;mesh.receiveShadow=true;scene.add(mesh)
  let last
  return (px,pz)=>{
   let cx=round(px/step/4)*step*4,cz=round(pz/step/4)*step*4,key=cx+','+cz
   if(key===last)return
   last=key
   let p=g.attributes.position,nr=g.attributes.normal,sp=g.attributes.splat,ex=g.attributes.extra,half=(n-1)*step/2
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    let k=j*n+i,x=cx-half+i*step,z=cz-half+j*step,h=groundWild(x,z)
    let dx=groundWild(x+.8,z)-groundWild(x-.8,z),dz=groundWild(x,z+.8)-groundWild(x,z-.8),len=hypot(dx,1.6,dz)
    let drop=sink&&abs(x-cx)<sink&&abs(z-cz)<sink?3:0
    p.setXYZ(k,x,h-drop,z);nr.setXYZ(k,-dx/len,1.6/len,-dz/len)
    sp.setXYZW(k,...biome(x,z))
    ex.setXY(k,smooth(.2,.34,hypot(dx,dz)/1.6),path(x,z))
   }
   for(let a of [p,nr,sp,ex])a.needsUpdate=true
  }
 }
 const nearGround=grid(121,2,0),farGround=grid(65,16,100)

 // ---- vegetation
 const wind={value:0}
 function swaying(amount,side){
  let m=new T.MeshLambertMaterial({vertexColors:true,side:side??T.FrontSide})
  m.onBeforeCompile=shader=>{
   shader.uniforms.wind=wind
   shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    #ifdef USE_INSTANCING
    vec3 ip=instanceMatrix[3].xyz;float w=(sin(wind*1.7+ip.x*.33+ip.z*.21)+.35*sin(wind*3.3+ip.z*.8))*${amount.toFixed(3)};
    transformed.x+=w*transformed.y;transformed.z+=w*.5*transformed.y;
    #endif`)
  }
  m.customProgramCacheKey=()=>'sway'+amount
  return m
 }
 function instanced(geo,mat,max,cast){
  let m=new T.InstancedMesh(geo,mat,max)
  m.count=0;m.frustumCulled=false;m.castShadow=cast;m.receiveShadow=true
  for(let i=0;i<max;i++)m.setColorAt(i,C(0xffffff))
  scene.add(m)
  m.put=(x,y,z,s,a,color,sy=s)=>{
   if(m.count>=max)return
   M.compose(V.set(x,y,z),Q.setFromEuler(E.set(0,a,0)),S.set(s,sy,s));m.setMatrixAt(m.count,M);m.setColorAt(m.count,color);m.count++
  }
  m.flush=()=>{m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
  return m
 }
 const soft=new T.MeshLambertMaterial({vertexColors:true})
 const tufts=instanced(kit.tuft(),swaying(.19,T.DoubleSide),14000,false)
 const flowers=instanced(kit.flower(),swaying(.14),900,false)
 const bushes=instanced(kit.bush(),swaying(.05),260,true)
 const pebbles=instanced(kit.pebble(),soft,420,false)
 const grassTint=[0x9dcb55,0xd9bd6c,0xcfe2e2,0x62a474].map(C),white=C(0xffffff),shade=new T.Color()
 let grassAt,decorAt
 function inSolid(x,z){return !!solidPush(x,z,0,.3)}
 function scatterGrass(px,pz){
  let key=round(px/4)+','+round(pz/4)+set.grass+ratioLevel()
  if(key===grassAt)return
  grassAt=key;tufts.count=0;flowers.count=0
  if(set.grass){
   let R=ratioLevel()?44:30,cell=1.25,cx=round(px/4)*4,cz=round(pz/4)*4
   for(let i=Math.floor((cx-R)/cell);i<=(cx+R)/cell;i++)for(let j=Math.floor((cz-R)/cell);j<=(cz+R)/cell;j++){
    let x=(i+wildRandom(i,j,101))*cell,z=(j+wildRandom(i,j,102))*cell,d=hypot(x-cx,z-cz)
    if(d>R||inSolid(x,z))continue
    let w=biome(x,z),n=wildRandom(i,j,103),clump=wildRandom(Math.floor(i/5),Math.floor(j/5),104)
    let type=n<w[0]?0:n<w[0]+w[1]?1:n<w[0]+w[1]+w[2]?2:3
    if(wildRandom(i,j,105)>[.34+clump*.7,.16*clump,.14,.3+clump*.5][type]||wildRandom(i,j,106)<path(x,z))continue
    let fade=1-smooth(R*.6,R,d),s=(.55+wildRandom(i,j,107)*.6)*(.35+.65*fade)
    shade.copy(grassTint[type]).multiplyScalar(.82+wildRandom(i,j,108)*.34)
    tufts.put(x,groundWild(x,z)-.03,z,s,n*6,shade,s*(.65+clump*.55))
    if(type===0&&wildRandom(i,j,109)<.11*clump)flowers.put(x+.3,groundWild(x+.3,z),z,.8+n*.5,n*6,shade.set([0xffffff,0xffe16a,0xff9fbc,0xb9a5ff][Math.floor(clump*40)%4]))
   }
  }
  tufts.flush();flowers.flush()
 }
 function scatterDecor(px,pz){
  let key=round(px/8)+','+round(pz/8)
  if(key===decorAt)return
  decorAt=key;bushes.count=0;pebbles.count=0
  let R=80,cell=7
  for(let i=Math.floor((px-R)/cell);i<=(px+R)/cell;i++)for(let j=Math.floor((pz-R)/cell);j<=(pz+R)/cell;j++){
   let x=(i+wildRandom(i,j,111))*cell,z=(j+wildRandom(i,j,112))*cell
   if(hypot(x,z)<11||inSolid(x,z))continue
   let w=biome(x,z),type=w.indexOf(max(...w)),n=wildRandom(i,j,113),onPath=path(x,z)>.3
   if(n<.42&&!onPath&&type!==1)bushes.put(x,groundWild(x,z)-.08,z,.6+n*1.6,n*20,C([0x5f9d45,0,0xa9c9c4,0x3f7f62][type]))
   if(n>.55){
    let X=x+2.3,Z=z-1.7
    pebbles.put(X,groundWild(X,Z),Z,.5+(n-.55)*3.4,n*30,C([0x98a19c,0xc89a68,0xdbe8ee,0x6f8b80][type]))
   }
  }
  bushes.flush();pebbles.flush()
 }

 // ---- resources
 const trees=[0,1,2].map(i=>instanced(kit.tree(i),swaying(.012),420,true))
 const rocks=instanced(kit.rock(),soft,420,true)
 const crystals=instanced(kit.crystal(),new T.MeshLambertMaterial({vertexColors:true,emissive:0x0f4a55}),420,true)
 const gem=new T.SpriteMaterial({map:textures.get('fx_glow'),color:0x49e6e8,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending})
 const halos=Array.from({length:30},()=>{let s=new T.Sprite(gem);s.visible=false;s.scale.set(3.6,3.6,1);scene.add(s);return s})
 let pickAt
 function placePickups(s){
  let key=round(s.x/5)+','+round(s.z/5)+','+s.found+','+Math.floor(s.t/2)
  if(key===pickAt)return
  pickAt=key
  for(let m of [...trees,rocks,crystals])m.count=0
  let near=[]
  for(let o of wildPickups(s,150)){
   let n=wildRandom(round(o.x),round(o.z)),a=n*30
   if(o.type===0)trees[o.x>67?2:o.z< -135||o.x< -65?1:Math.floor(n*97)%3].put(o.x,o.y-.1,o.z,.8+n*.6,a,white)
   else if(o.type===1)rocks.put(o.x,o.y-.15,o.z,.82+n*.4,a,white)
   else{crystals.put(o.x,o.y,o.z,.85+n*.4,a,white);near.push(o)}
  }
  for(let m of [...trees,rocks,crystals])m.flush()
  near.sort((a,b)=>wd(a,s)-wd(b,s))
  halos.forEach((h,i)=>{let o=near[i];h.visible=!!o;if(o)h.position.set(o.x,o.y+1.2,o.z)})
 }

 // ---- buildings
 const phong=new T.MeshPhongMaterial({vertexColors:true,shininess:36,specular:0x333333})
 function mesh(geo,mat=soft,parent=scene,cast=true){
  let m=new T.Mesh(geo,mat);m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m
 }
 const shop=mesh(kit.workshop());shop.position.set(-8,groundWild(-8,-5),-5)
 const mill=kit.windmill(),rotors=[[8,-9],[15,-17],[-19,-21]].map(([x,z],i)=>{
  let y=groundWild(x,z)-.3,body=mesh(mill.body),rotor=mesh(mill.rotor)
  body.position.set(x,y,z);rotor.position.set(x,y+9,z+1.05);rotor.rotation.z=i*1.3
  return rotor
 })
 const towers=towersWild.map(([x,z],i)=>{
  let g=kit.tower(i===3),y=groundWild(x,z)-.3,group=new T.Group();group.position.set(x,y,z);scene.add(group)
  mesh(g.body,soft,group)
  let glowMat=new T.MeshBasicMaterial({color:0xff6441});mesh(g.glow,glowMat,group,false)
  let shields=mesh(g.shields,soft,group)
  let beamMat=new T.MeshBasicMaterial({color:0xff6441,transparent:true,opacity:.2,depthWrite:false,blending:T.AdditiveBlending,fog:false,side:T.DoubleSide})
  let beam=mesh(new T.CylinderGeometry(.35,.8,90,12,1,true),beamMat,group,false);beam.position.y=58;beam.receiveShadow=false
  return {glowMat,beamMat,shields,beam,x,z}
 })
 const rings=skyPath.map((_,i)=>{
  let r=skyRing(i),m=mesh(new T.TorusGeometry(9,.42,8,56),new T.MeshBasicMaterial({color:0x8fd8ea,transparent:true,opacity:.5}),scene,false)
  m.position.set(r.x,r.y,r.z);m.rotation.y=Math.atan2(r.nx,r.nz);m.visible=false;return m
 })

 // ---- explorer and machine
 const people=kit.person()
 function explorer(seated){
  let g=new T.Group();mesh(people.body,phong,g)
  let limbs=[]
  for(let s of [-1,1]){
   let arm=mesh(people.arm,phong,g);arm.position.set(s*.43,1.3,0)
   if(!seated){let leg=mesh(people.leg,phong,g);leg.position.set(s*.17,.67,0);limbs.push({leg,arm,s})}
   else arm.rotation.x=1.1
  }
  return {g,limbs}
 }
 const walker=explorer(false),driver=explorer(true);scene.add(walker.g)
 const machine=new T.Group(),hull=new T.Group();machine.rotation.order='YXZ';scene.add(machine);machine.add(hull)
 const wheelGeo=kit.wheel(),parts=Array.from({length:8},(_,k)=>kit.part(k))
 mesh(kit.chassis(),phong,hull);hull.add(driver.g)
 const wheels=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([sx,sz])=>{
  let pivot=new T.Group(),w=mesh(wheelGeo,phong,pivot);pivot.position.set(sx*1.36,.52,sz*1.22);machine.add(pivot)
  return {pivot,w,front:sz<0,x:sx*1.36,z:sz*1.22}
 })
 const skids=new T.Group();machine.add(skids)
 for(let s of [-1,1]){
  let m=mesh(kit.build().add(kit.rbox(.3,.22,3.4,.1),0x55647c,[0,.2,0]).add(kit.boxG(.14,.34,.14),0x2a3345,[0,.42,-1]).add(kit.boxG(.14,.34,.14),0x2a3345,[0,.42,1]).done(),phong,skids)
  m.position.x=s*.9
 }
 const mounted=new T.Group();hull.add(mounted)
 let loadout,turrets=[],props=[],engines=[],padMeshes=[]
 const padGeo=new T.CylinderGeometry(.33,.33,.08,20),slotMat={empty:new T.MeshBasicMaterial({color:0x5ee6e0,transparent:true,opacity:.55}),on:new T.MeshBasicMaterial({color:0xffc56c,transparent:true,opacity:.9})}
 function fit(slots){
  let key=slots.join()
  if(key===loadout)return
  loadout=key;mounted.clear();turrets=[];props=[];engines=[]
  let wingRow={}
  for(let [i,k] of slots.entries())if(k>=0){
   let [x,z]=slotAt(i),g=new T.Group()
   if(k===3){wingRow[z]=(wingRow[z]||0)+1;g.position.set(0,1.18+(wingRow[z]-1)*.3,z)}
   else g.position.set(x,1.17,z)
   mesh(parts[k].base,phong,g)
   let extra=mesh(parts[k].move,phong,g)
   if(k===2)turrets.push(extra)
   if(k===4){extra.position.set(0,.5,.58);props.push(extra);engines.push([x,1.67,z+.7])}
   mounted.add(g)
  }
  let seat=[10,13,7,11,9,4,1,12,14,6,8,3,5,0,2].find(i=>slots[i]<0),[x,z]=slotAt(seat??10)
  driver.g.position.set(x,seat===undefined?1.25:.6,z);driver.g.scale.setScalar(.82)
  skids.visible=!slots.includes(0)
  wheels.forEach(w=>w.pivot.visible=slots.includes(0))
 }
 const pads=new T.Group();hull.add(pads)
 for(let i=0;i<15;i++){
  let m=new T.Mesh(padGeo,slotMat.empty),[x,z]=slotAt(i);m.position.set(x,1.24,z);pads.add(m);padMeshes.push(m)
 }
 const blobMat=new T.MeshBasicMaterial({color:0x14301c,map:textures.get('fx_glow'),transparent:true,opacity:.42,depthWrite:false})
 const blob=()=>{let m=new T.Mesh(new T.PlaneGeometry(1,1),blobMat);m.rotation.x=-PI/2;scene.add(m);return m}
 const myBlob=blob()

 // ---- enemies and shots
 const droneModels=[kit.drone(false),kit.drone(true)],drones=new Map()
 function droneFor(e){
  let d=drones.get(e)
  if(d)return d
  let m=droneModels[e.boss?1:0],g=new T.Group(),mat=phong.clone(),eyeMat=new T.MeshBasicMaterial({color:0xffe27a})
  mesh(m.body,mat,g);mesh(m.eye,eyeMat,g,false)
  let rotorsList=[]
  for(let x of [-1,1])for(let z of [-1,1]){let r=mesh(m.rotor,soft,g,false);r.position.set(x*.86,.36,z*.86);rotorsList.push(r)}
  g.scale.setScalar(e.boss?2.1:1.05);scene.add(g)
  d={g,mat,eyeMat,rotors:rotorsList,blob:blob()};drones.set(e,d);return d
 }
 const bolt=new T.SphereGeometry(.16,8,6),boltMats=[new T.MeshBasicMaterial({color:0xff5a48}),new T.MeshBasicMaterial({color:0xc8fffa})]
 const boltHalo=[0xff4a3a,0x45e8e0].map(color=>new T.SpriteMaterial({map:textures.get('fx_glow'),color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 const bolts=Array.from({length:60},()=>{
  let m=new T.Mesh(bolt,boltMats[0]),h=new T.Sprite(boltHalo[0]);h.scale.set(1.3,1.3,1);m.add(h);m.visible=false;scene.add(m);return {m,h}
 })
 let seen=new WeakSet(),dustClock=0,lean=0,lastV=0

 function ratioLevel(){return set.quality!=='low'}
 function baseRatio(){return set.quality==='low'?min(dpr,1)*.85:set.quality==='high'?min(dpr,2.5):min(dpr,2)}
 function applySize(){
  renderer.setPixelRatio(ratio);renderer.setSize(W,H,false)
 }
 function resize(w,h,k){W=w;H=h;dpr=k||1;ratio=baseRatio();slow=fast=0;applySize()}
 function settings(next){
  let quality=set.quality
  set={...set,...next}
  sun.castShadow=!!set.shadow
  let size=set.quality==='low'?1024:2048
  if(sun.shadow.mapSize.x!==size){sun.shadow.mapSize.set(size,size);sun.shadow.map?.dispose();sun.shadow.map=null}
  grassAt=null
  if(quality!==set.quality){ratio=baseRatio();applySize()}
 }
 // Lower the resolution when frames run long, raise it again after a calm spell.
 function adapt(dt){
  if(set.quality!=='auto'||dt<=0||dt>.09)return
  slow=dt>.0235?slow+dt:max(0,slow-dt*2);fast=dt<.0178?fast+dt:0
  if(slow>1.2&&ratio>min(dpr,.9)){ratio=max(min(dpr,.9),ratio*.82);slow=0;applySize()}
  if(fast>6&&ratio<baseRatio()){ratio=min(baseRatio(),ratio*1.15);fast=0;applySize()}
 }
 const height=(x,z)=>groundWild(x,z)
 function event(type,o,s){
  if(type==='kill'&&set.explosion)fx.explosion([o.x,height(o.x,o.z)+o.y,o.z],o.boss?2.3:1)
  if(type==='loot'&&o&&s)fx.collect([o.x,o.y+1.4,o.z],[0x8ee07a,0xffb648,0x5ef0f4][o.type])
  if(type==='hit'&&set.explosion&&s)fx.hit([s.x,height(s.x,s.z)+s.y+1.3,s.z],0xff7a4a)
  if(type==='bump'&&s){
   let p=[s.x+sin(s.a)*1.6,height(s.x,s.z)+s.y+1,s.z-cos(s.a)*1.6]
   if(set.explosion)fx.hit(p,0xffe0a0)
  }
  if(type==='win'&&s){let t=towersWild[s.flags.at(-1)];if(set.explosion)fx.liberate([t[0],height(...t)+10,t[1]])}
 }
 function storm(s){return (1-smooth(70,170,hypot(s.x+92,s.z+226)))*(s.flags.length<4?1:0)}
 const skyA=[C(0x3f8fd8),C(0xc4e4ea)],skyB=[C(0x3a2f66),C(0x9d8fb8)]

 function draw(s,cam,dt,info={}){
  time+=dt;wind.value=time;adapt(info.realDt??dt)
  let stats=wildStats(s),ride=stats.drive||stats.thrust,build=info.mode==='build',floor=height(s.x,s.z),y=floor+s.y
  camera.fov=cam.fov;camera.aspect=W/H
  camera.setViewOffset(W,H,(cam.shiftX||0)*W,(cam.shiftY||0)*H,W,H)
  camera.position.set(...cam.eye);camera.lookAt(...cam.aim)
  camera.updateProjectionMatrix()
  nearGround(s.x,s.z);farGround(s.x,s.z);scatterGrass(s.x,s.z);scatterDecor(s.x,s.z);placePickups(s)
  sky.position.copy(camera.position);far.position.set(s.x,0,s.z)
  clouds.forEach((c,i)=>{c.position.x+=dt*(1.2+i%3*.5);if(c.position.x>390)c.position.x=-390})
  let k=storm(s)
  skyUniforms.top.value.copy(skyA[0]).lerp(skyB[0],k);skyUniforms.horizon.value.copy(skyA[1]).lerp(skyB[1],k)
  scene.fog.color.copy(skyUniforms.horizon.value);sun.intensity=2.3-k*1.1;hemi.intensity=1.75-k*.4
  let sx=round(s.x*2)/2,sz=round(s.z*2)/2
  sun.target.position.set(sx,floor,sz);sun.position.copy(sun.target.position).addScaledVector(sunDir,80)

  // explorer or machine
  let machineOn=ride||s.slots.some(v=>v>=0)||build
  machine.visible=!!machineOn;walker.g.visible=!machineOn
  if(machineOn){
   fit(build&&info.preview?info.preview:s.slots)
   let fx_=sin(s.a),fz=-cos(s.a),rx=cos(s.a),rz=sin(s.a)
   let grounded=s.y<.05
   let pitch=grounded?Math.atan2(height(s.x+fx_*1.3,s.z+fz*1.3)-height(s.x-fx_*1.3,s.z-fz*1.3),2.6):clip(s.vy*.045,-.3,.3)
   let roll=grounded?Math.atan2(height(s.x+rx*1.3,s.z+rz*1.3)-height(s.x-rx*1.3,s.z-rz*1.3),2.6):clip((s.bank||0)*-.5,-.55,.55)
   let acc=dt?clip((s.v-lastV)/dt,-12,12):0
   lean+=(acc*.006-lean)*min(1,dt*8);lastV=s.v
   machine.position.set(s.x,y,s.z);machine.rotation.set(pitch,-s.a,roll)
   hull.rotation.set(grounded?lean:0,0,grounded?(s.bank||0)*clip(abs(s.v)/14,0,1)*.07:0)
   hull.position.y=grounded?sin(time*19)*.012*clip(abs(s.v)/8,0,1):0
   for(let w of wheels){
    w.w.rotation.x-=s.v*dt/.55
    if(w.front)w.pivot.rotation.y=-(s.bank||0)*.42
    w.pivot.position.y=.52+(grounded?0:-.16)
   }
   let target=null,best=40
   for(let e of s.enemies){let d=wd(e,s);if(d<best){best=d;target=e}}
   let aim=target?Math.atan2(target.x-s.x,s.z-target.z)-s.a:0
   for(let t of turrets)t.rotation.y+=(Math.atan2(sin(-aim-t.rotation.y),cos(-aim-t.rotation.y)))*min(1,dt*9)
   for(let p of props)p.rotation.z+=dt*(6+abs(s.v)*1.6)
  }else{
   walker.g.position.set(s.x,y,s.z);walker.g.rotation.y=-s.a
   let moving=abs(s.v)>.2,swing=moving?sin(s.travel*3.1)*.75:0
   for(let l of walker.limbs){l.leg.rotation.x=swing*l.s;l.arm.rotation.x=-swing*l.s*.8;l.arm.rotation.z=l.s*.08}
   walker.g.position.y+=moving?abs(cos(s.travel*3.1))*.07:sin(time*2.2)*.012
  }
  pads.visible=build
  if(build)padMeshes.forEach((m,i)=>{
   let on=i===info.slot,empty=(info.preview||s.slots)[i]<0
   m.visible=on||empty;m.material=on?slotMat.on:slotMat.empty
   m.position.y=on?1.26+sin(time*5)*.03:1.22;m.scale.setScalar(on?1.15:.75)
   m.renderOrder=on?3:0;m.material.depthTest=!on
  })
  myBlob.visible=!set.shadow||s.y>3
  myBlob.position.set(s.x,floor+.08,s.z);myBlob.scale.setScalar(machineOn?5:1.6)

  // dust, engine wash
  dustClock+=dt
  if(!build&&dustClock>.035){
   dustClock=0
   let fx_=sin(s.a),fz=-cos(s.a),rx=cos(s.a),rz=sin(s.a)
   if(set.dust&&s.y<.3&&abs(s.v)>3.5){
    let w=biome(s.x,s.z),color=[0xcdbb8a,0xe6c386,0xf2f8fa,0xa9bfa5][w.indexOf(max(...w))],back=machineOn?1.4:.2
    for(let side of machineOn?[-1.3,1.3]:[0])fx.dust([s.x-fx_*back+rx*side,floor,s.z-fz*back+rz*side],color,abs(s.v))
   }
   if(set.dust&&machineOn&&stats.thrust&&abs(s.v)>2)for(let [x,py,z] of engines)fx.thrust([s.x+x*rx-z*fx_,y+py,s.z+x*rz-z*fz],[-fx_,0,-fz])
  }

  // scenery animation
  rotors.forEach((r,i)=>r.rotation.z+=dt*(.75+i*.1))
  towers.forEach((t,i)=>{
   let color=s.flags.includes(i)?0x43f0c0:i===s.flags.length?0xff6441:0x9a86c8
   t.glowMat.color.set(color);t.beamMat.color.set(color);t.shields.rotation.y+=dt*.5
   t.beamMat.opacity=(s.flags.includes(i)?.3:i===s.flags.length?.2:.08)*(.9+sin(time*3+i)*.1)
   t.beam.visible=hypot(t.x-s.x,t.z-s.z)>14
  })
  rings.forEach((m,i)=>{
   let on=!!s.race&&i>=s.race.index
   m.visible=on
   if(on){let next=i===s.race.index;m.material.color.set(next?0xffc53d:0x8fd8ea);m.material.opacity=next?1:.4;m.scale.setScalar(next?1+sin(time*5)*.015:1)}
  })
  for(let h of halos)if(h.visible)h.material.opacity=.38+sin(time*2.4)*.1

  // enemies
  let alive=new Set(s.enemies)
  for(let [e,d] of drones)if(!alive.has(e)){scene.remove(d.g,d.blob);d.mat.dispose();d.eyeMat.dispose();drones.delete(e)}
  for(let e of s.enemies){
   let d=droneFor(e),g=height(e.x,e.z)
   d.g.position.set(e.x,g+e.y+.14*sin(time*3+e.x),e.z);d.g.rotation.y=Math.atan2(s.x-e.x,s.z-e.z)
   d.mat.emissive.set(e.flash>0?0xffffff:0x000000);d.mat.emissiveIntensity=.32
   d.eyeMat.color.set(e.cd<.45?0xff3b30:0xffe27a)
   d.rotors.forEach((r,i)=>r.rotation.y+=dt*(28+i))
   d.blob.position.set(e.x,g+.07,e.z);d.blob.scale.setScalar(e.boss?5:2.4);d.blob.visible=!set.shadow||e.y>6
  }
  bolts.forEach((b,i)=>{
   let q=s.shots[i]
   b.m.visible=!!q
   if(!q)return
   b.m.position.set(q.x,q.y,q.z);b.m.material=boltMats[q.player?1:0];b.h.material=boltHalo[q.player?1:0]
   if(!build&&dt){fx.trail([q.x,q.y,q.z],q.player?0x45e8e0:0xff4a3a)}
   if(!seen.has(q)){
    seen.add(q)
    if(set.muzzle&&q.player&&dt){let n=hypot(q.vx,q.vz)||1;fx.muzzle([q.x+q.vx/n*1.8,q.y+.2,q.z+q.vz/n*1.8],[q.vx/n,0,q.vz/n])}
   }
  })
  let scale=H*ratio/(2*Math.tan(camera.fov*rad/2))
  fx.update(dt,scale,height)
  renderer.render(scene,camera)
 }
 return {draw,resize,settings,event,clear:fx.clear,info:()=>({ratio,particles:fx.count(),...renderer.info.render})}
}
