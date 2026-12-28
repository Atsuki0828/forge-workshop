// The sandbox's WebGL picture. Reads the simulation, never changes it.
function sceneView(canvas,options={}){
 const T=THREE
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 renderer.toneMapping=T.NeutralToneMapping
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(66,1,.07,1600)
 const textures=textureKit(T,options.files,options.base),kit=modelKit(T),fx=fxKit(T,scene,textures)
 const C=hex=>new T.Color(hex),V=(x,y,z)=>new T.Vector3(x,y,z),{floor}=Math,HAZE=0xc9e6f0
 let set={quality:'auto',shadow:1,grass:1,dust:1,muzzle:1,explosion:1},W=1,H=1,dpr=1,ratio=1,slow=0,fast=0,time=0,sim=null,base_=[0,0,0]
 scene.fog=new T.Fog(HAZE,110,640)

 // ---- light and sky
 const hemi=new T.HemisphereLight(0xd8eeff,0x8f8a66,1.7),sun=new T.DirectionalLight(0xfff0d2,2.5),sunDir=V(-.45,.72,.52).normalize()
 Object.assign(sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:140})
 sun.shadow.bias=-.0004;sun.shadow.normalBias=.04
 scene.add(hemi,sun,sun.target)
 const skyU={top:{value:C(0x3f8fd8)},horizon:{value:C(HAZE)},sunDir:{value:sunDir},map:{value:null},mapOn:{value:0},day:{value:1},dusk:{value:0},space:{value:0}}
 const sky=new T.Mesh(new T.SphereGeometry(1400,32,16),new T.ShaderMaterial({uniforms:skyU,side:T.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 top,horizon,sunDir;uniform sampler2D map;uniform float mapOn,day,dusk,space;varying vec3 d;
  float star(vec3 p){vec3 q=floor(p*150.);float r=fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5);return r>.9975?(r-.9975)*400.:0.;}
  void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(horizon,top,pow(h,.55));
  if(mapOn>.5){vec2 q=n.xz/(n.y+.35)*.42;vec3 t=texture2D(map,q).rgb;c=mix(c,t,smoothstep(.04,.3,h)*.85);}
  c=mix(c,mix(vec3(1.,.42,.16),vec3(.62,.3,.42),smoothstep(0.,.34,h)),dusk*(1.-smoothstep(.05,.62,h))*(.45+.5*max(dot(normalize(vec3(n.x,0.,n.z)),normalize(vec3(sunDir.x,0.,sunDir.z))),0.)));c=mix(c*vec3(.035,.055,.13),c,day);c=mix(c,vec3(.004,.006,.018),space);c+=vec3(star(n))*max(space,(1.-day)*step(0.,n.y));
  float s=max(dot(n,sunDir),0.);c+=vec3(1.,.85,.55)*(pow(s,700.)*1.6+pow(s,12.)*.14)*max(day,space);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }`}))
 sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky)
 textures.load('sky_day',img=>{let t=new T.Texture(img);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.needsUpdate=true;skyU.map.value=t;skyU.mapOn.value=1})
 const far=new T.Group(),puffs=[];scene.add(far)
 {
  for(let ring of [0,1])for(let i=0;i<20;i++){
   let a=(i+ring*.5)*PI*2/20+wildRandom(i,ring,31)*.2,r=ring?1230:1040,h=(ring?210:120)+wildRandom(i,ring,32)*(ring?130:100),w=h*(1.05+wildRandom(i,ring,33)*.6)
   let g=kit.lump(new T.ConeGeometry(w,h,11,5).toNonIndexed(),.2,i+ring*40),p=g.attributes.position,n=g.attributes.normal,colors=[]
   for(let k=0;k<p.count;k+=3){
    let y=(p.getY(k)+p.getY(k+1)+p.getY(k+2))/3/h+.5,light=.72+.34*max(0,n.getX(k)*-.45+n.getY(k)*.72+n.getZ(k)*.52)
    let c=C(y>.62?0xf4f9ff:y>.3?0x6c86a6:0x648a8c).multiplyScalar(light).lerp(C(HAZE),ring?.66:.5)
    for(let q=0;q<3;q++)colors.push(c.r,c.g,c.b)
   }
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.translate(cos(a)*r,h/2-34,sin(a)*r)
   far.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,fog:false})))
  }
  let mat=new T.SpriteMaterial({map:textures.get('cloud'),transparent:true,opacity:.9,fog:false,depthWrite:false})
  for(let i=0;i<16;i++){
   let s=new T.Sprite(mat),r=520+wildRandom(i,41)*420,a=i*2.4,w=170+wildRandom(i,42)*190
   s.position.set(cos(a)*r,190+wildRandom(i,43)*170,sin(a)*r);s.scale.set(w,w*.5,1);s.userData=[r,a];puffs.push(s);far.add(s)
  }
 }

 const black=C(0x010208),ember=C(0xff8a4a),farDim=[];far.traverse(m=>{if(m.material)farDim.push(m.material)})
 // ---- ground
 const waterU={time:{value:0},map:{value:null},on:{value:0}}
 const names=['ground_grass','ground_sand','ground_frost','ground_moss','ground_vent','ground_rock','ground_dirt']
 const plain=[0x9cc95a,0xe0b26a,0xdfeaf0,0x66a37c,0x5a4a48,0x8d97a3,0xbd9868].map(C),uniforms={}
 names.forEach((n,i)=>{uniforms['k'+i]={value:plain[i].clone()};uniforms['g'+i]={value:textures.get(n==='ground_vent'?'ground_rock':n)}
  if(n==='ground_vent')textures.load(n,img=>{let t=textures.texture(img);uniforms.g4.value=t;uniforms.k4.value.setScalar(.72)})
  else textures.get(n,()=>uniforms['k'+i].value.setScalar(n==='ground_frost'?1.42:n==='ground_dirt'?1.25:n==='ground_rock'?1.4:1.05))})
 const groundMat=new T.MeshLambertMaterial()
 groundMat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms,{gT:waterU.time})
  s.vertexShader='attribute vec4 splat;attribute vec3 extra;varying vec4 vS;varying vec3 vE;varying vec3 vP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvS=splat;vE=extra;vP=(modelMatrix*vec4(transformed,1.)).xyz;')
  s.fragmentShader='uniform float gT;varying vec4 vS;varying vec3 vE;varying vec3 vP;'+names.map((_,i)=>'uniform sampler2D g'+i+';uniform vec3 k'+i+';').join('')+'\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec2 u=vP.xz/4.;
   vec3 c=texture2D(g0,u).rgb*k0*vS.x+texture2D(g1,u).rgb*k1*vS.y+texture2D(g2,u).rgb*k2*vS.z+texture2D(g3,u).rgb*k3*vS.w+texture2D(g4,u).rgb*k4*vE.x;
   c=mix(c,texture2D(g5,u*.5).rgb*k5*mix(1.,1.5,vS.z),vE.y);c=mix(c,texture2D(g6,u).rgb*k6,vE.z);
   float macro=texture2D(g0,vP.xz/64.).g*.5+texture2D(g3,vP.zx/32.).g*.5;
   c*=.74+macro*.55;
   // Wet ground and a soft breathing line of foam where land meets water.
   float tide=.05+.045*sin(gT*.9+vP.x*.35+vP.z*.27),near_=1.-smoothstep(.0,.5,abs(vP.y-.02));
   c*=mix(1.,.66,smoothstep(.42,.05,vP.y));
   float foam=smoothstep(.075,.0,abs(vP.y-tide))*(.55+.45*sin(vP.x*3.1+sin(vP.z*2.3)*2.+gT*.7));
   c=mix(c,vec3(.86,.96,.97),clamp(foam,0.,1.)*.75*near_);
   diffuseColor.rgb=c;`)
  // Cracks in the vent fields glow by themselves.
  s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nif(vE.x>.02){vec3 lava=texture2D(g4,vP.xz/4.).rgb;totalEmissiveRadiance+=vec3(1.,.36,.07)*smoothstep(.16,.6,lava.r-lava.b)*vE.x*(1.05+.35*sin(gT*1.3+vP.x*.4+vP.z*.3));}')
 }
 const ease=(a,b,x)=>{let t=clip((x-a)/(b-a),0,1);return t*t*(3-2*t)}
 function paint(x,z,h,steep){
  let c=sim.land.climate(x,z),shore=(1-ease(.35,1.1,h))*(1-c[2])
  return [[c[0]*(1-shore),c[1]*(1-shore)+shore,c[2],c[3]*(1-shore)],[c[4]*(1-shore),ease(.62,.95,steep)*(1-shore*.6),(1-ease(4,11,hypot(x,z+4)))*.85]]
 }
 function groundGeo(n){
  let g=new T.PlaneGeometry(1,1,n-1,n-1)
  g.setAttribute('splat',new T.Float32BufferAttribute(new Float32Array(n*n*4),4));g.setAttribute('extra',new T.Float32BufferAttribute(new Float32Array(n*n*3),3))
  // Same diagonals as the physics height field.
  let idx=[];for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){let a=j*n+i,b=a+1,d=a+n,e=d+1;idx.push(a,d,b,b,d,e)}
  g.setIndex(idx)
  return g
 }
 function chunkGround(cx,cz){
  let n=17,g=groundGeo(n),h=[],x0=cx*CHUNK,z0=cz*CHUNK,p=g.attributes.position,nr=g.attributes.normal,sp=g.attributes.splat,ex=g.attributes.extra
  for(let j=-1;j<=n;j++)for(let i=-1;i<=n;i++)h.push(sim.land.height(x0+i*2,z0+j*2))
  let at=(i,j)=>h[(j+1)*(n+2)+i+1]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   let k=j*n+i,dx=at(i+1,j)-at(i-1,j),dz=at(i,j+1)-at(i,j-1),l=hypot(dx,4,dz),[a,b]=paint(x0+i*2,z0+j*2,at(i,j),hypot(dx,dz)/4)
   p.setXYZ(k,i*2,at(i,j),j*2);nr.setXYZ(k,-dx/l,4/l,-dz/l);sp.setXYZW(k,...a);ex.setXYZ(k,...b)
  }
  g.computeBoundingSphere()
  let m=new T.Mesh(g,groundMat);m.receiveShadow=true
  return m
 }
 // Coarse land beyond the detailed chunks. Its corners are chunk corners, so the two meet.
 const FAR=65,farMesh=new T.Mesh(groundGeo(FAR),groundMat),corner=new Map();farMesh.frustumCulled=false;scene.add(farMesh)
 function corner_(i,j){
  let k=i+','+j,v=corner.get(k)
  if(!v){
   let x=i*CHUNK,z=j*CHUNK,h=sim.land.height(x,z),dx=sim.land.height(x+12,z)-sim.land.height(x-12,z),dz=sim.land.height(x,z+12)-sim.land.height(x,z-12),l=hypot(dx,24,dz)
   v=[h,-dx/l,24/l,-dz/l,...paint(x,z,h,hypot(dx,dz)/24)];corner.set(k,v)
   if(corner.size>14000)corner.delete(corner.keys().next().value)
  }
  return v
 }
 let farKey=''
 function farGround(cx,cz,near){
  let key=[cx,cz,near,base_].join()
  if(key===farKey)return
  farKey=key
  let g=farMesh.geometry,p=g.attributes.position,nr=g.attributes.normal,sp=g.attributes.splat,ex=g.attributes.extra,o=(FAR-1)/2
  for(let j=0;j<FAR;j++)for(let i=0;i<FAR;i++){
   let k=j*FAR+i,a=cx-o+i,b=cz-o+j,v=corner_(a,b),inside=a>cx-near&&a<=cx+near&&b>cz-near&&b<=cz+near
   p.setXYZ(k,a*CHUNK-base_[0],v[0]-(inside?9:0),b*CHUNK-base_[2]);nr.setXYZ(k,v[1],v[2],v[3]);sp.setXYZW(k,...v[4]);ex.setXYZ(k,...v[5])
  }
  for(let a of [p,nr,sp,ex])a.needsUpdate=true
 }
 const water=new T.Mesh(new T.PlaneGeometry(2400,2400).rotateX(-PI/2),new T.MeshPhongMaterial({color:0x2fb7bd,transparent:true,opacity:.84,shininess:120,specular:0x88aabb}))
 water.material.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{wT:waterU.time,wM:waterU.map,wO:waterU.on})
  s.vertexShader='varying vec3 vP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=(modelMatrix*vec4(transformed,1.)).xyz;')
  s.fragmentShader='uniform float wT,wO;uniform sampler2D wM;varying vec3 vP;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   if(wO>.5){vec3 a=texture2D(wM,vP.xz/8.+vec2(wT*.02,wT*.013)).rgb,b=texture2D(wM,vP.zx/16.-vec2(wT*.011,wT*.017)).rgb;diffuseColor.rgb=mix(diffuseColor.rgb,max(a,b*.92),.75);}`)
 }
 textures.load('water',img=>{waterU.map.value=textures.texture(img);waterU.on.value=1})
 scene.add(water)
 // Depth-only pass just before transparent water, after the opaque hull.
 const dryMesh=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({transparent:true,depthWrite:true,colorWrite:false,side:T.DoubleSide}))
 dryMesh.frustumCulled=false;dryMesh.renderOrder=-1;scene.add(dryMesh)
 function maskWater(){
  let vertices=[]
  drySections(sim,points=>{
   for(let j=2;j<points.length;j++)for(let p of [points[0],points[j-1],points[j]])vertices.push(p[0]-base_[0],.002,p[2]-base_[2])
  })
  dryMesh.visible=vertices.length>0
  if(!dryMesh.visible)return
  let attr=dryMesh.geometry.attributes.position
  if(!attr||attr.array.length<vertices.length){
   dryMesh.geometry.dispose()
   dryMesh.geometry=new T.BufferGeometry()
   attr=new T.BufferAttribute(new Float32Array(vertices.length*2),3)
   dryMesh.geometry.setAttribute('position',attr)
  }
  attr.array.set(vertices);attr.needsUpdate=true
  dryMesh.geometry.setDrawRange(0,vertices.length/3)
 }

 // ---- matter: one material with a stack of surface pictures
 const LAYERS=16
 const stack=new T.DataArrayTexture(new Uint8Array(LAYERS*4*4*4).fill(255),4,4,LAYERS)
 const stackU={value:stack}
 function setup(t){t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
 setup(stack)
 textures.load('matter',img=>{
  try{
   let c=textures.canvas(img.width,img.height,x=>x.drawImage(img,0,0)),x=c.getContext('2d',{willReadFrequently:true}),n=img.height,data=new Uint8Array(n*n*4*LAYERS)
   for(let i=0;i<LAYERS;i++)data.set(x.getImageData(i*n,0,n,n).data,i*n*n*4)
   stackU.value=setup(new T.DataArrayTexture(data,n,n,LAYERS))
  }catch(e){console.log(e.message)}
 })
 function matter(extra={}){
  let m=new T.MeshLambertMaterial({vertexColors:true,...extra})
  m.onBeforeCompile=s=>{
   s.uniforms.stack=stackU
   s.vertexShader='attribute vec3 muv;attribute vec3 glow;varying vec3 vM;varying vec3 vG;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvM=muv;vG=glow;')
   s.fragmentShader='uniform sampler2DArray stack;varying vec3 vM;varying vec3 vG;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vG;').replace('#include <map_fragment>','diffuseColor.rgb*=texture(stack,vec3(vM.xy,floor(vM.z+.5))).rgb;')
  }
  return m
 }
 // What is in the hand is squeezed into the nearest depth, so a swing is never buried in a trunk or a wall.
 const near_=(m,key)=>{let was=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{was.call(m,s,r);s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ngl_Position.z=(gl_Position.z+gl_Position.w)*.02-gl_Position.w;')};m.customProgramCacheKey=()=>key;return m}
 const solidMat=matter(),handMat=near_(matter(),'near-tool'),ghostMat=matter({transparent:true,opacity:.62,emissive:0x1fa89a,emissiveIntensity:.55,depthWrite:false})
 const tint=new Map(),shade=(hex,k)=>{let key=hex+','+k;if(!tint.has(key)){let c=C(hex).multiplyScalar(k);tint.set(key,[c.r,c.g,c.b])}return tint.get(key)}
 const grain=[.9,1,1.3,1,.8,1,1.2,1.7,.7,.9,1.1,1,.8,1,.7,1]
 // Machine parts are drawn as small models along their own Y axis; the orange end is the one that turns.
 const steel=0x5b6b7a,dark=0x22303c,orange=0xf08a2e,teal=0x45e8e0,cream=0xeee6d2,redd=0xd8483a,H2=PI/2
 const deviceArt={
  18:b=>b.add(kit.cyl(.075,.075,.036,14),steel,[0,.017,0]).add(kit.cyl(.075,.075,.03,14),orange,[0,-.02,0]).add(kit.cyl(.035,.035,.074,10),cream),
  19:b=>{b.add(kit.cyl(.15,.15,.2,12),redd,[0,.04,0]).add(kit.cyl(.13,.13,.05,12),orange,[0,-.125,0]).add(kit.cyl(.05,.05,.31,10),cream);for(let i=0;i<4;i++)b.add(kit.cyl(.162,.162,.018,12),dark,[0,-.03+i*.045,0])},
  20:b=>{b.add(kit.cyl(.095,.095,.14,14),0x3f7fb8,[0,.03,0]).add(kit.cyl(.08,.08,.03,14),orange,[0,-.08,0]).add(kit.cyl(.03,.03,.205,10),cream);for(let i=0;i<6;i++)b.add(kit.boxG(.02,.13,.03),dark,[cos(i*PI/3)*.095,.03,sin(i*PI/3)*.095],[0,-i*PI/3,0])},
  21:b=>b.add(kit.rbox(.18,.2,.14,.03),0x2f8f5a,[0,-.02,0]).add(kit.boxG(.184,.05,.144),cream,[0,-.03,0]).add(kit.cyl(.02,.02,.05,8),steel,[-.05,.1,0]).add(kit.cyl(.02,.02,.05,8),orange,[.05,.1,0]),
  22:b=>{b.add(kit.boxG(.8,.04,.5),dark).add(kit.boxG(.77,.01,.47),0x1d3f86,[0,.022,0]);for(let i=1;i<4;i++)b.add(kit.boxG(.01,.012,.47),0x9fc4e8,[-.385+i*.1925,.024,0]);b.add(kit.boxG(.77,.012,.01),0x9fc4e8,[0,.024,0])},
  23:b=>b.add(kit.rbox(.08,.13,.08,.015),cream).add(kit.boxG(.05,.05,.02),dark,[0,0,-.04]),
  24:b=>b.add(kit.rbox(.08,.11,.08,.015),0x5b4a9a).add(kit.cyl(.02,.02,.125,8),cream).add(kit.boxG(.09,.02,.02),teal,[0,0,0]),
  25:b=>b.add(kit.cyl(.05,.06,.04,10),dark,[0,-.04,0]).add(kit.ball(.055,10,8),0xffe9a8,[0,.015,0]),
  26:b=>b.add(kit.rbox(.5,.1,.5,.05),orange,[0,-.15,0]).add(kit.rbox(.46,.38,.09,.05),orange,[0,.05,.2]).add(kit.boxG(.05,.2,.05),dark,[-.2,-.02,-.16]).add(kit.ball(.045,8,6),redd,[-.2,.09,-.16]).add(kit.boxG(.4,.03,.36),cream,[0,-.09,-.02]),
  27:b=>b.add(kit.cyl(.17,.2,.46,12),cream,[0,.16,0]).add(kit.cyl(.21,.21,.05,12),orange,[0,-.06,0]).add(kit.cyl(.16,.3,.3,12,true),dark,[0,-.24,0]).add(kit.cyl(.12,.2,.02,12),0xffb347,[0,-.14,0]),
  28:b=>b.add(kit.ball(.22,14,9),0x8a2438,O,O,[1,.52,1]).add(kit.torus(.21,.035,6,18),dark,O,[H2,0,0]).add(kit.ball(.08,10,7),teal,[0,.09,0]).add(kit.ball(.05,10,7),teal,[0,0,-.21]),
  29:b=>b.add(kit.cyl(.035,.045,.4,10),dark).add(kit.cyl(.055,.055,.1,10),redd,[0,-.12,0]).add(kit.cyl(.03,.03,.02,10),teal,[0,.205,0]),
  30:b=>b.add(kit.rbox(.48,.42,.34,.06),0x7d8b95,[0,.12,0]).add(kit.rbox(.38,.2,.28,.05),0x8a5a3a,[0,-.2,0]).add(kit.boxG(.3,.08,.02),teal,[0,.2,-.175]).add(kit.boxG(.08,.1,.1),dark,[-.12,-.32,0]).add(kit.boxG(.08,.1,.1),dark,[.12,-.32,0])
 }
 const eyes=b=>{for(let x of [-.13,.13])b.add(kit.ball(.055,8,7),0x14202c,[x,.1,-.36]).add(kit.ball(.02,6,5),0xffffff,[x+.018,.125,-.405]);b.add(kit.boxG(.09,.02,.02),0x14202c,[0,.01,-.4])}
 const artCache=new Map()
 function art(key,fn){
  if(!artCache.has(key)){let b=kit.build();fn(b);let g=b.done(),a=n=>g.attributes[n].array;artCache.set(key,{p:a('position'),n:a('normal'),c:a('color'),count:g.attributes.position.count})}
  return artCache.get(key)
 }
 const heat=T=>T>300?[clip((T-380)/420,0,1.5)*.95+.06,clip((T-560)/520,0,1)*.6,clip((T-850)/500,0,1)*.5]:[0,0,0]
 // Triangles of a list of bodies, relative to `from` when given (otherwise in the body's own frame).
 // With `only`, just those pieces of a single body.
 function soup(list,from,only){
  let P=[],N=[],K=[],U=[],G=[]
  for(let b of list){
   b.pieces.forEach((q,i)=>{
    if(only&&!only.includes(i))return
    let mt=matterList[q.m],hot=q.fu?[.5,.16,.02]:heat(q.T||0),char=q.fu?.45:q.ck>30&&isEdible(q)?.25:q.ck>4&&isEdible(q)?.62:q.ru>150?.8:1,put=(v,n)=>{
     let w=from?sub(add(qRot(b.q,v),b.p),from):v,nw=from?qRot(b.q,n):n;P.push(w[0],w[1],w[2]);N.push(nw[0],nw[1],nw[2]);G.push(hot[0],hot[1],hot[2])}
    let extra=mt.dev?art(q.m,deviceArt[q.m]):isSlime(q.m)&&q.o&&q.mass>8?art('eyes',eyes):null
    if(extra){
     let o=q.o||qId,c=q.c,lit=q.m===LAMP&&q.lit
     for(let k=0;k<extra.count;k++){
      let v=[extra.p[k*3],extra.p[k*3+1],extra.p[k*3+2]],n=[extra.n[k*3],extra.n[k*3+1],extra.n[k*3+2]]
      if(q.m===SWITCH&&v[2]<-.025)v[1]+=q.on?.03:-.03
      put(add(qRot(o,v),c),qRot(o,n));K.push(extra.c[k*3],extra.c[k*3+1],extra.c[k*3+2]);U.push(0,0,15)
      if(lit){G[G.length-3]=1.6;G[G.length-2]=1.3;G[G.length-1]=.7}
     }
     if(mt.dev)return
    }
    q.f.forEach(({p,k},j)=>{
     let n=faceOut(p),[layer,hex]=k?mt.core:mt.skin,s=1/grain[layer],a=[abs(n[0]),abs(n[1]),abs(n[2])],dk=(q.pine?.62:1)*(.9+floor(wildRandom(i,j,77)*5)*.045)*char
     if(q.m===LEAF&&!q.pine)dk*=1.12
     if(q.co)dk*=.86
     let uv=a[1]>a[0]&&a[1]>a[2]?v=>[v[0]*s,v[2]*s]:a[0]>a[2]?v=>[v[2]*s,v[1]*s]:v=>[v[0]*s,v[1]*s],col=shade(hex,round(dk*40)/40)
     for(let t=2;t<p.length;t++)for(let v of [0,t-1,t]){put(p[v],n);K.push(...col);U.push(...uv(p[v]),layer)}
    })
   })
  }
  let g=new T.BufferGeometry(),at=(n,d)=>g.setAttribute(n,new T.Float32BufferAttribute(d,3))
  at('position',P);at('normal',N);at('color',K);at('muv',U);at('glow',G)
  g.computeBoundingSphere()
  return g
 }
 const isEdible=q=>q.m===FRUIT||q.m===BLUE

 // ---- small plants, one instanced mesh per chunk
 const plantU={value:null},wind={value:0},plantMat=new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide,alphaTest:.42})
 plantMat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{plants:plantU,wind})
  s.vertexShader='attribute vec2 cell;attribute vec2 puv;varying vec2 vC;uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vC=vec2((cell.x+puv.x)/4.,1.-(cell.y+1.-puv.y)/4.);
   vec3 ip=instanceMatrix[3].xyz;float w=(sin(wind*1.7+ip.x*.33+ip.z*.21)+.35*sin(wind*3.3+ip.z*.8))*.05*position.y;transformed.x+=w;transformed.z+=w*.6;`)
  s.fragmentShader='uniform sampler2D plants;varying vec2 vC;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(-.2,1.,.25,0.)).xyz);').replace('#include <map_fragment>','vec4 pc=texture2D(plants,vC);diffuseColor=vec4(pc.rgb*1.05,pc.a);')
 }
 textures.load('plants',img=>{plantU.value=textures.texture(img,false)})
 function plantGeo(){
  let g=new T.BufferGeometry(),P=[],N=[],U=[]
  for(let k=0;k<2;k++){let a=k*PI/2,x=cos(a)/2,z=sin(a)/2;for(let [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){P.push((u*2-1)*x,v,(u*2-1)*z);N.push(0,1,0);U.push(u,v)}}
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('puv',new T.Float32BufferAttribute(U,2))
  return g
 }
 const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),S=V(1,1,1),Vt=V(0,0,0)
 function plants(cx,cz){
  let spots=[],cells=[],x0=cx*CHUNK,z0=cz*CHUNK,floors=sim.land.landmarks(x0,z0).filter(m=>m.kind!=='sky'&&m.kind!=='space'&&hypot(m.x-x0,m.z-z0)<60)
  for(let i=0;i<620;i++){
   let r=k=>wildRandom(cx*977+i,cz*613+k,91),x=r(1)*CHUNK,z=r(2)*CHUNK,h=sim.land.height(x0+x,z0+z)
   if(h<-.35)continue
   let c=sim.land.climate(x0+x,z0+z),pick=r(3),type=-1,size=.5
   if(hypot(x0+x,z0+z+4)<6||floors.some(m=>max(abs(m.x-x0-x),abs(m.z-z0-z))<(m.kind==='wreck'?1.5:5.1)))continue
   if(h<.45){if(pick<.2&&c[1]+c[2]+c[4]<.5){type=12;size=1.3}}
   else{
    let k=0,s=0,q=r(4);for(k=0;k<5;k++){s+=c[k];if(q<s)break}
    if(k===0){if(pick<.74){type=floor(r(5)*4);size=.42+r(6)*.35}else if(pick<.93){type=4+floor(r(5)*7);size=.42+r(6)*.2}else if(pick<.95){type=11;size=.9}}
    if(k===3){if(pick<.5){type=floor(r(5)*4);size=.5+r(6)*.35}else if(pick<.68){type=13+floor(r(5)*2);size=.75+r(6)*.4}else if(pick<.74){type=11;size=1.1}}
    if(k===1&&pick<.02){type=15;size=.9}
    if(k===2&&pick<.05){type=15;size=.7}
   }
   if(type<0)continue
   spots.push([x,h-.04,z,size,r(7)*3.1]);cells.push(type%4,floor(type/4))
  }
  if(!spots.length)return null
  let g=plantGeo();g.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(cells),2))
  let m=new T.InstancedMesh(g,plantMat,spots.length)
  spots.forEach(([x,y,z,s,a],i)=>m.setMatrixAt(i,M.compose(Vt.set(x,y,z),Q.setFromEuler(E.set(0,a,0)),S.set(s,s,s))))
  m.computeBoundingSphere();m.receiveShadow=true
  return m
 }

 // ---- chunks around the player, a little work per frame
 const tiles=new Map()
 const placeTile=(t)=>{for(let m of [t.ground,t.things,t.plants])if(m)m.position.set(t.cx*CHUNK-base_[0],0,t.cz*CHUNK-base_[2])}
 function drop(t){for(let m of [t.ground,t.things,t.plants])if(m){scene.remove(m);m.geometry.dispose();m.dispose?.()}}
 function things(t){
  if(t.things){scene.remove(t.things);t.things.geometry.dispose();t.things=null}
  let list=sim.scenery(t.cx+','+t.cz)
  if(!list.length)return
  t.things=new T.Mesh(soup(list,[t.cx*CHUNK,0,t.cz*CHUNK]),solidMat);t.things.castShadow=t.things.receiveShadow=true;scene.add(t.things);placeTile(t)
 }
 function tilesAround(budget){
  let cx=floor(sim.me.p[0]/CHUNK),cz=floor(sim.me.p[2]/CHUNK),R=set.quality==='low'?3:4,todo=[],late=false
  for(let [k,t] of tiles)if(max(abs(t.cx-cx),abs(t.cz-cz))>R+1){drop(t);tiles.delete(k)}
  for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){
   let k=(cx+i)+','+(cz+j),t=tiles.get(k),d=max(abs(i),abs(j))
   if(!t)todo.push([hypot(i,j),k,cx+i,cz+j])
   else if(t.things===undefined)todo.push([hypot(i,j)+.2,k])
   else if(sim.dirty.has(k)&&(d<=1||!late)){if(d>1)late=true;things(t);sim.dirty.delete(k)}
   else if(set.grass&&d<=2&&t.plants===undefined)todo.push([hypot(i,j)+.5,k])
   if(t?.plants)t.plants.visible=!!set.grass&&d<=2
  }
  todo.sort((a,b)=>a[0]-b[0])
  for(let [,k,x,z] of todo.slice(0,budget)){
   let t=tiles.get(k)
   if(!t){t={cx:x,cz:z,ground:chunkGround(x,z),things:undefined,plants:undefined};tiles.set(k,t);scene.add(t.ground)}
   else if(t.things===undefined){t.things=null;things(t);sim.dirty.delete(k)}
   else{t.plants=plants(t.cx,t.cz);if(t.plants)scene.add(t.plants)}
   placeTile(t)
  }
  let near=0
  for(let r=0;r<=R;r++){let all=true;for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)if(!tiles.has((cx+i)+','+(cz+j)))all=false;if(!all)break;near=r}
  farGround(cx,cz,near)
  return todo.length
 }

 // ---- loose bodies, the held thing and the marks that explain what will happen
 const loose=new Map(),live=new Set()
 function meshOf(b,only){let m=new T.Mesh(soup([b],null,only),solidMat);m.castShadow=m.receiveShadow=true;scene.add(m);return m}
 function toss(e){for(let m of e.list){scene.remove(m);m.geometry.dispose()}}
 const setPose=(m,p,q)=>{m.position.set(p[0]-base_[0],p[1],p[2]-base_[2]);m.quaternion.set(...q)}
 const H_PI=PI/2
 // The player as seen from behind the wheel.
 const people=kit.person(),wear=new T.MeshLambertMaterial({vertexColors:true}),driver=new T.Group(),limbs=[]
 {let m=new T.Mesh(people.body,wear);m.castShadow=true;driver.add(m)
  for(let s of [-1,1]){let l=new T.Mesh(people.leg,wear),a=new T.Mesh(people.arm,wear);l.position.set(s*.17,.76,-.08);l.rotation.x=1.35;a.position.set(s*.38,1.28,-.04);a.rotation.set(1.05,0,s*.12);l.castShadow=a.castShadow=true;driver.add(l,a);limbs.push(a)}
  driver.visible=false;driver.scale.setScalar(.66);scene.add(driver)}
 function seated(dt){
  let r=sim.me.ride;driver.visible=!!r&&!!r.b.rb;if(!driver.visible)return
  let q=r.b.pieces[r.i],k=sim.poseOf(r.b,r.i),o=qMul(k.q,q.o||qId),c=sim.gear.ctl,p=add(sim.spotOf(r.b,r.i),qRot(o,[0,-.585,.02]))
  setPose(driver,p,qMul(o,qAxis(Z,-c.s*.12)));limbs.forEach((a,i)=>a.rotation.x+=((1.05+(i?1:-1)*c.s*.3+c.u*.25)-a.rotation.x)*min(1,dt*9))
  if(dt&&set.dust&&!c.fly&&sim.me.speed>4&&sim.me.p[1]>.2&&Math.random()<sim.me.speed*.03){let w=r.b.joints[floor(Math.random()*r.b.joints.length)];if(w)fx.dust(local(add(sim.spotOf(r.b,w.other),[0,-.25,0])),0xc0a47c,3,.34)}
 }
 let heldMesh=null,heldFor=null,heldRev=0
 // The arm: a gloved fist at the origin, its sleeve running back along +Z.
 const glove=new T.Mesh((()=>{
  let b=kit.build(),skin=0x55627c,seam=0x3a4358,cloth=0xf0803a,trim=0x2a3548
  b.add(kit.rbox(.105,.085,.1,.032),skin,[0,0,.005])
  for(let i=0;i<4;i++)b.add(kit.rbox(.023,.092,.05,.011),skin,[-.039+i*.026,-.002,-.045])
  b.add(kit.rbox(.034,.032,.082,.014),seam,[-.05,.034,-.012],[.1,.5,0])
  b.add(kit.cyl(.046,.052,.06,12),trim,[0,0,.08],[H_PI,0,0]).add(kit.cyl(.052,.075,.46,12),cloth,[0,0,.33],[H_PI,0,0])
  return b.done()
 })(),near_(new T.MeshLambertMaterial({vertexColors:true}),'near-glove'));glove.visible=false;glove.frustumCulled=false;scene.add(glove)
 const lineGeo=new T.BufferGeometry();lineGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(96*3),3))
 const line=(col)=>{let g=lineGeo.clone(),m=new T.LineSegments(g,new T.LineBasicMaterial({color:col,depthTest:false,transparent:true,opacity:.95}));m.frustumCulled=false;m.renderOrder=20;scene.add(m);return m}
 const cutLine=line(0xffc56c),glowPlane=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({color:0xffb347,transparent:true,opacity:.34,side:T.DoubleSide,depthTest:false,depthWrite:false}));glowPlane.frustumCulled=false;glowPlane.renderOrder=19;scene.add(glowPlane)
 const spot=new T.Mesh(kit.torus(.045,.008,6,20),new T.MeshBasicMaterial({color:0x5ee6e0,depthTest:false}));spot.renderOrder=21;spot.visible=false;scene.add(spot)
 const mill=kit.windmill(),millMat=new T.MeshLambertMaterial({vertexColors:true}),tower=new T.Mesh(mill.body,millMat),rotor=new T.Mesh(mill.rotor,millMat);tower.castShadow=rotor.castShadow=true;scene.add(tower,rotor)

 function drawRing(ring,b){
  cutLine.visible=glowPlane.visible=!!ring
  if(!ring)return
  let w=ring.map(v=>{let p=add(qRot(b.q,v),b.p);return [p[0]-base_[0],p[1],p[2]-base_[2]]}),mid=mean(w)
  w=w.map(p=>add(mid,mul(sub(p,mid),1.03))) // just outside the surface
  let a=cutLine.geometry.attributes.position,n=min(48,w.length)
  for(let i=0;i<n;i++){a.setXYZ(i*2,...w[i]);a.setXYZ(i*2+1,...w[(i+1)%w.length])}
  a.needsUpdate=true;cutLine.geometry.setDrawRange(0,n*2)
  let P=[];for(let i=2;i<w.length;i++)P.push(...w[0],...w[i-1],...w[i])
  glowPlane.geometry.dispose();glowPlane.geometry=new T.BufferGeometry();glowPlane.geometry.setAttribute('position',new T.Float32BufferAttribute(P,3))
 }
 // ---- the held thing. Poses are in camera space: x right, y up, -z ahead.
 // A blow is one turn about a fixed axle, set so the head meets the crosshair at the moment of impact.
 const turnAbout=(v,n,a)=>qRot(qAxis(n,a),v),blend=(a,b,k)=>add(mul(a,1-k),mul(b,k))
 const slerp=(a,b,k)=>{let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3],s=d<0?-1:1;return qNorm(a.map((v,i)=>v*(1-k)+b[i]*s*k))}
 let sway=[0,0],lastLook=null
 const heldPose=handAnimator()
 // What hangs in the air of each climate.
 let moteAt=0
 function motes(dt){
  if(!dt||!set.dust||(moteAt-=dt)>0)return
  moteAt=.055
  let m=sim.me.p,c=sim.land.climate(m[0],m[2]),day=sim.daylight(),a=Math.random()*6.28,d=2+Math.random()*13,x=m[0]+cos(a)*d,z=m[2]+sin(a)*d,y=sim.land.height(x,z)
  if(m[1]>y+45)return
  if(Math.random()<c[2])for(let i=0;i<5;i++)fx.mote(local([x+Math.random()*6-3,m[1]+3+Math.random()*4,z+Math.random()*6-3]),0xffffff,.13,[.5,-1.25,.2],4.2,.9)
  else if(Math.random()<c[4]*.7)fx.mote(local([x,y+.1,z]),0xff8a3a,.16,[.15,.9,.1],2.6,1)
  else if(day<.35&&Math.random()<(c[0]+c[3])*.4)fx.mote(local([x,max(0,y)+.5+Math.random()*1.4,z]),0xd8ff7a,.2,[Math.random()*.4-.2,.12,Math.random()*.4-.2],3.4,1)
  else if(Math.random()<c[1]*.3)fx.mote(local([x,y+.2,z]),0xf0cf94,.14,[2.4,.12,.7],2.2,.5)
  else if(day>.5&&Math.random()<c[3]*.1)fx.mote(local([x,y+3+Math.random()*2,z]),0x9ccf5a,.16,[.35,-.6,.2],5,.9)
 }
 function followLook(dt){
  let l=[sim.me.yaw,sim.me.pitch];if(lastLook&&dt){let k=min(1,dt*9);sway=[sway[0]*(1-k)-clip((l[0]-lastLook[0])/dt,-6,6)*.0016,sway[1]*(1-k)-clip((l[1]-lastLook[1])/dt,-6,6)*.0014]}
  lastLook=l
 }

 // ---- a few birds that wheel over green land by day
 const birds=Array.from({length:7},(_,i)=>{
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,-.35, 0,0,.3, -.9,.1,.05, 0,0,-.35, .9,.1,.05, 0,0,.3],3))
  let m=new T.Mesh(g,new T.MeshBasicMaterial({color:0x2b3a4a,side:T.DoubleSide}));m.frustumCulled=false;scene.add(m);return m})
 let nest=[0,0],nestAt=-99
 function flock(){
  let me=sim.me.p,b=sim.land.biome(me[0],me[2]),show=(b===0||b===3)&&sim.daylight()>.35&&me[1]<150
  if(time-nestAt>50||hypot(me[0]-nest[0],me[2]-nest[1])>170){nestAt=time;nest=[me[0]+(Math.random()-.5)*70,me[2]-20-Math.random()*50]}
  birds.forEach((m,i)=>{
   m.visible=show;if(!show)return
   let a=time*(.21+i*.008)+i*.36,r=24+i*2.6+sin(time*.3+i)*4,y=max(0,sim.land.height(nest[0],nest[1]))+19+i*.9+sin(time*.5+i*2)*2,flap=sin(time*(8+i*.4)+i)*.42*(sin(time*.35+i)>-.2?1:.15),p=m.geometry.attributes.position
   p.setY(2,.05+flap);p.setY(4,.05+flap);p.needsUpdate=true
   m.position.set(nest[0]+cos(a)*r-base_[0],y,nest[1]+sin(a)*r-base_[2]);m.rotation.set(0,-a-PI,.25);m.scale.setScalar(.62)
  })
 }
 // ---- fire, beams, jets and lamps
 const lamps=[0,1,2].map(()=>{let l=new T.PointLight(0xff9a3c,0,9,1.6);scene.add(l);return l})
 const boltGeo=kit.ball(.07,8,6),boltMat=new T.MeshBasicMaterial({color:0xff7a66}),boltPool=Array.from({length:14},()=>{let m=new T.Mesh(boltGeo,boltMat);m.visible=false;scene.add(m);return m})
 const local=p=>[p[0]-base_[0],p[1],p[2]-base_[2]]
 function effects(dt){
  let lights=[]
  for(let f of sim.life.fires()){
   let d=norm(sub(f.p,sim.me.p));if(d>45)continue
   lights.push([d,f.p,0xff8a30,4.6+sin(time*13+f.p[0]*7)*1])
   if(dt&&set.muzzle){if(f.vent){if(Math.random()<.2)fx.smoke(local(f.p),.4,0xf4f4f4,.35)}else{if(Math.random()<.7)fx.fire(local(f.p),max(.12,f.r*1.25));if(set.dust&&Math.random()<.05)fx.smoke(local(f.p),f.r*1.3)}}
  }
  for(let b of sim.bodies.values())if(b.devs&&b.rb)b.pieces.forEach((q,i)=>{
   if(q.m===LAMP&&q.lit){let p=sim.spotOf(b,i);lights.push([norm(sub(p,sim.me.p))-3,p,0xffe2a0,12])}
   if(q.m===ROCKET&&q.lv&&dt){let k=sim.poseOf(b,i),d=qRot(k.q,mul(devAxis(q),-1)),p=add(sim.spotOf(b,i),mul(d,.45));lights.push([norm(sub(p,sim.me.p))-3,p,0xffa040,24]);if(set.muzzle)for(let n=0;n<2;n++)fx.jet(local(p),d,q.lv)}
  })
  lights.sort((a,b)=>a[0]-b[0]);lamps.forEach((l,i)=>{let v=lights[i];l.intensity=v?v[3]:0;if(v){l.position.set(...local(add(v[1],[0,.35,0])));l.color.set(v[2])}})
  let list=sim.life.bolts();boltPool.forEach((m,i)=>{let s=list[i];m.visible=!!s;if(s){m.position.set(...local(s.p));if(dt&&set.muzzle)fx.trail(local(s.p),0xff4a3a)}})
 }

 function baseRatio(){return set.quality==='low'?min(dpr,1)*.85:set.quality==='high'?min(dpr,2.5):min(dpr,2)}
 function applySize(){renderer.setPixelRatio(ratio);renderer.setSize(W,H,false)}
 function resize(w,h,k){W=w;H=h;dpr=k||1;ratio=baseRatio();slow=fast=0;applySize()}
 function settings(next){
  let quality=set.quality
  set={...set,...next};sun.castShadow=!!set.shadow
  let size=set.quality==='low'?1024:2048
  if(sun.shadow.mapSize.x!==size){sun.shadow.mapSize.set(size,size);sun.shadow.map?.dispose();sun.shadow.map=null}
  if(quality!==set.quality){ratio=baseRatio();applySize()}
  lamps.forEach((l,i)=>l.visible=set.quality!=='low'||i<1)
 }
 function adapt(dt){
  if(set.quality!=='auto'||dt<=0||dt>.09)return
  slow=dt>.0235?slow+dt:max(0,slow-dt*2);fast=dt<.0178?fast+dt:0
  if(slow>1.2&&ratio>min(dpr,.9)){ratio=max(min(dpr,.9),ratio*.82);slow=0;applySize()}
  if(fast>6&&ratio<baseRatio()){ratio=min(baseRatio(),ratio*1.15);fast=0;applySize()}
 }
 function attach(next){
  sim=next;corner.clear();farKey=''
  for(let t of tiles.values())drop(t);tiles.clear()
  for(let e of loose.values())toss(e);loose.clear()
  if(heldMesh){scene.remove(heldMesh);heldMesh.geometry.dispose();heldMesh=null;heldFor=null}
  fx.clear()
 }
 const colorOf=m=>m>=9?C(matterList[m].skin[1]).getHex():m===0?0xd9a869:m===LEAF?0x7fbf3f:m<0?0xb88a5a:[0,0xaab4c0,0xb5533a,0xe0b83c,0xd0d8e0,0xc07a50,0xe8d2a0,0,0x48e6e0][m]||0xffffff
 function event(kind,o){
  if(!o?.p)return
  let p=[o.p[0]-base_[0],o.p[1],o.p[2]-base_[2]]
  if(kind==='hit'||kind==='thud'){if(set.muzzle)fx.hit(p,colorOf(o.m),.3);if(set.dust)fx.dust(p,colorOf(o.m),4,.25)}
  if(kind==='split'){if(set.muzzle){fx.hit(p,0xfff0c0,.45);fx.scraps(p,10,[colorOf(o.m),C(colorOf(o.m)).multiplyScalar(.7).getHex()],2.6,.05)}if(set.dust)for(let i=0;i<4;i++)fx.dust(p,colorOf(o.m),6,.35)}
  if(kind==='spark'&&set.muzzle){fx.hit(p,0xffc860,.5);fx.hit(p,0xffffff,.25)}
  if(kind==='forge'&&set.muzzle){fx.hit(p,0xffa040,.55);fx.hit(p,0xffe0a0,.3)}
  if(kind==='explode'){if(set.explosion)fx.explosion(p,o.k);else fx.hit(p,0xffb347,1)}
  if(kind==='steam'&&set.dust&&Math.random()<.3)fx.smoke(p,.15,0xffffff,.3)
  if((kind==='smelt'||kind==='coat'||kind==='grow')&&set.muzzle)fx.hit(p,0xffe27a,.5)
  if(kind==='kill'&&set.muzzle)fx.scraps(p,14,o.mob==='slime'?[0x5aa8ff,0x9accff]:[0xd8483a,0x22303c],3,.06)
  if(kind==='shed'&&set.muzzle)for(let i=0;i<(o.few?1:4);i++)fx.scraps([p[0]+(Math.random()-.5)*2,p[1]-.3,p[2]+(Math.random()-.5)*2],o.few?5:12,[0x7fbf3f,0x4f9a45,0xa8d050],1.1,.07)
  if(kind==='run'&&set.dust)fx.dust(p,0xc0a47c,3,.16)
  if(kind==='splash')for(let i=0;i<6;i++)fx.smoke(add(p,[(Math.random()-.5)*.8,0,(Math.random()-.5)*.8]),.16,0xe8fbff,.5)
  if(kind==='leaf'&&set.muzzle)fx.scraps(p,26,[0x7fbf3f,0x4f9a45,0xa8d050],2.4,.09)
  if(kind==='join'&&set.muzzle){fx.hit(p,0x5ee6e0,.4);fx.scraps(p,8,[0x5ee6e0,0xffffff],1.6,.025)}
  if((kind==='land'||kind==='snap')&&set.dust)for(let i=0;i<5;i++)fx.dust(p,0xb89a70,5,.5)
 }
 // cam {eye,yaw,pitch,fov,roll}; ghost is the pose of a join in progress; plan the coming cut.
 function draw(cam,dt,info={}){
  time+=dt;adapt(info.realDt??dt)
  if(base_[0]!==sim.origin[0]||base_[2]!==sim.origin[2]){
   base_=sim.origin.slice();for(let t of tiles.values())placeTile(t);fx.clear()
  }
  camera.aspect=W/H;camera.fov=cam.fov;camera.updateProjectionMatrix()
  camera.position.set(cam.eye[0]-base_[0],cam.eye[1],cam.eye[2]-base_[2]);camera.quaternion.setFromEuler(new T.Euler(cam.pitch,-cam.yaw,cam.roll||0,'YXZ'));cam.q=camera.quaternion
  let todo=tilesAround(info.budget||1)
  for(let s of puffs){let [r,a]=s.userData;s.position.x=cos(a+time*.0035)*r;s.position.z=sin(a+time*.0035)*r}
  flock(dt)
  far.position.set(camera.position.x,0,camera.position.z);sky.position.copy(camera.position)
  water.position.set(camera.position.x,0,camera.position.z);waterU.time.value=time;wind.value=time
  let snap=52/ (set.quality==='low'?1024:2048)*8,sx=round(camera.position.x/snap)*snap,sz=round(camera.position.z/snap)*snap
  sun.target.position.set(sx,sim.me.p[1],sz);sun.position.copy(sun.target.position).addScaledVector(sunDir,70)
  let gy=sim.land.height(-15,-24);tower.position.set(-15-base_[0],gy,-24-base_[2]);rotor.position.set(-15-base_[0],gy+9,-23-base_[2]);rotor.rotation.z+=dt*.8

  let day=sim.daylight(),alt=clip((cam.eye[1]-260)/700,0,1),gloom=.045+.955*day**1.5,dusk=clip(4.4*day*(1-day)-.1,0,1)
  skyU.day.value=day;skyU.dusk.value=dusk*(1-alt);sun.color.set(0xfff0d2).lerp(ember,dusk*.75);skyU.space.value=alt;hemi.intensity=1.7*(.2+.8*day);sun.intensity=2.5*(.08+.92*day);scene.fog.color.set(HAZE).lerp(ember,dusk*.45).multiplyScalar(gloom).lerp(black,alt);scene.fog.near=110+alt*900;scene.fog.far=640+alt*900;far.visible=alt<.35;farDim.forEach(m=>m.color.setScalar(gloom))
  live.clear()
  for(let b of sim.bodies.values()){
   if(!b.rb)continue
   live.add(b.id)
   let e=loose.get(b.id),rev=b.rev||0
   if(!e||e.b!==b||e.rev!==rev){if(e)toss(e);loose.set(b.id,e={b,rev,list:b.isle.map(k=>meshOf(b,k.list))})}
   e.list.forEach((m,i)=>{let k=b.isle[i];setPose(m,k.p,k.q)
    if(b.mob==='slime'){let v=k.rb.linvel().y,s=1+clip(v*.05,-.22,.25);m.scale.set(1/sqrt(s),s,1/sqrt(s))}})
  }
  for(let [id,e] of loose)if(!live.has(id)){toss(e);loose.delete(id)}
  maskWater();effects(dt);seated(dt);motes(dt)
  let b=sim.hand.b
  if(heldFor!==b||b&&heldRev!==(b.rev||0)){heldRev=b?.rev||0;if(heldMesh){scene.remove(heldMesh);heldMesh.geometry.dispose()}heldMesh=b?meshOf(b):null;if(heldMesh)heldMesh.frustumCulled=false;heldFor=b}
  glove.visible=false;followLook(dt)
  if(b&&heldMesh){
   heldMesh.visible=info.play!==false
   if(info.ghost){heldMesh.material=ghostMat;heldMesh.castShadow=false;setPose(heldMesh,info.ghost.p,info.ghost.q)}
   else{let h=heldPose(cam,dt,sim,W,H,set,time,sway,heldFor);heldMesh.material=h.bulky?solidMat:handMat;heldMesh.castShadow=!h.bulky;setPose(heldMesh,h.p,h.q);glove.visible=info.play!==false&&!h.bulky;setPose(glove,h.arm.p,h.arm.q)}
  }
  spot.visible=!!info.ghost?.h
  if(spot.visible){let n=info.ghost.n;spot.position.set(info.ghost.point[0]-base_[0],info.ghost.point[1],info.ghost.point[2]-base_[2]);spot.quaternion.set(...(()=>{let x=perp(n);return qBasis(x,cross(n,x),n)})())}
  drawRing(info.plan?.plane.ring,info.planAt)
  fx.update(dt,H*ratio/(2*Math.tan(camera.fov*rad/2)),(x,z)=>sim.land.height(x+base_[0],z+base_[2]))
  renderer.render(scene,camera)
  return todo
 }
 return {draw,resize,settings,event,attach,info:()=>({ratio,tiles:tiles.size,...renderer.info.render})}
}

// Identical tool motion in the WebGL and software views.
function handAnimator(){
 const ease=(a,b,x)=>{let t=clip((x-a)/(b-a),0,1);return t*t*(3-2*t)}
 const blend=(a,b,k)=>add(mul(a,1-k),mul(b,k))
 let raise=1,heldSize=0,heldKey=null
 return function heldPose(cam,dt,sim,W,H,set,time,sway,heldFor){
  let b=sim.hand.b,s=sim.hand.stats,sw=sim.swing(),slim=W<H
  if(heldKey!==s){heldKey=s;raise=heldFor===b?.55:0;heldSize=0;for(let q of b.pieces)for(let f of q.f)for(let v of f.p)heldSize=max(heldSize,norm(sub(v,sim.hand.grip)))}
  raise=min(1,raise+dt*4.5)
  let bulky=b.mass>48||s.handle<0&&heldSize>.42||s.handle>=0&&s.lever<=.12&&heldSize>.6,wand=s.lever>.12&&!bulky
  // How far through the blow: -1 drawn back, 0 impact, above 0 follow-through.
  let t=sw?sw.t/sw.time:1,phase=0,active=0
  if(sw){
   active=t<.3?ease(0,.3,t):t<.62?1:1-ease(.62,1,t)
   phase=t<.36?-ease(0,.34,t):t<.5?-1+((t-.36)/.14)**1.7:sw.struck?(t<.56?-.05*sin((t-.5)/.06*PI):-.1*ease(.56,.75,t)):ease(.5,.64,t)*.42
  }
  let at,U,F
  // Places are given as spots on the screen [across, up, distance], so a swing stays in view on any shape of screen.
  let th=Math.tan(cam.fov*PI/360),spot_=(x,y,d)=>[x*th*W/H*d,y*th*d,-d]
  if(wand){
   let q=b.pieces[s.piece],ax=longAxis(q.f),style=s.thrust?'thrust':s.piece!==s.handle&&ax.long&&abs(dot(ax.axis,s.u))>.8?'slash':'chop'
   // Each pose: where the hand is, and where the head is seen.
   let [rest,wind,hit,thru]={
    chop:[[.55,-.72,.72,.42,-.02],[.64,-.38,.66,.52,.4],[.36,-.55,.74,0,0],[0,-.75,.7,-.42,-.55]],
    slash:[[.55,-.72,.72,.45,0],[.74,-.34,.66,.68,.3],[.3,-.55,.72,0,0],[-.15,-.65,.7,-.72,-.4]],
    thrust:[[.6,-.34,.8,.2,.02],[.74,-.36,.58,.34,-.02],[.4,-.26,.9,0,0],[.38,-.28,.95,-.04,-.01]]
   }[style]
   let mix=(a,b_,k)=>a.map((v,i)=>v+(b_[i]-v)*k),pose=rest
   if(sw){
    let part=(a,b_)=>clip((t-a)/(b_-a),0,1)
    if(t<.36)pose=mix(rest,wind,ease(0,.3,t))
    else if(t<.5)pose=mix(wind,hit,part(.36,.5)**1.7)
    // A blow that lands stops dead for a moment and springs back; a miss carries through.
    else if(sw.struck)pose=t<.6?hit:t<.76?mix(hit,mix(hit,wind,.24),ease(.6,.72,t)):mix(mix(hit,wind,.24),rest,ease(.76,1,t))
    else pose=t<.66?mix(hit,thru,1-(1-part(.5,.66))**2):mix(thru,rest,ease(.66,1,t))
   }
   let reach=max(.16,style==='thrust'?s.reach:dot(sub(q.c,sim.hand.grip),s.u))
   // The head sits on the sight line through its screen spot, one tool length from the hand.
   let place=([gx,gy,gd,hx,hy])=>{
    let G=spot_(gx,gy,gd),r=unit(spot_(hx,hy,1)),along=dot(G,r),off=sub(G,mul(r,along)),far=norm(off)
    // A tool too short to reach: the arm stretches out instead.
    if(far>reach*.98){G=add(mul(r,along),mul(off,reach*.98/far));far=reach*.98}
    let head=mul(r,along+Math.sqrt(reach*reach-far*far)),U=unit(sub(head,G))
    return {G,head,U}
   }
   let now=place(pose),way=unit(sub(place(hit).head,place(wind).head))
   at=now.G;U=now.U
   // The striking face leads along the path of the swing.
   F=blend([-.3,-.35,-1],way,active);F=unit(sub(F,mul(U,dot(F,U))))
  }else if(!bulky){
   // A stone in the fist: drawn back past the ear and driven straight ahead.
   let rest=spot_(.58,-.52,.76),back=spot_(.7,.05,.66),hit=spot_(.04,-.12,1.02),k=active
   at=blend(rest,phase<0?blend(hit,back,-phase):add(hit,[-.05*phase,-.12*phase,0]),k);U=unit([-.1,1,-.15-.5*phase*k]);F=unit(sub([-.1,-.1,-1],mul(U,dot([-.1,-.1,-1],U))))
  }else{
   // Too big for one hand: carried in front, heaved up and brought down.
   let d=1.25+min(1.3,heldSize*.55),k=active;at=blend([0,-.62-min(.4,heldSize*.18),-d],phase<0?[0,-.35*(1+phase)+.3*-phase,-d+.25*-phase]:[0,-.35-.3*phase,-d-.35],k)
   U=unit([1,.1,-.08]);let a=-.9*(phase<0?phase:phase*.6)*k;F=unit([0,-sin(a+.3),-cos(a+.3)]);F=unit(sub(F,mul(U,dot(F,U))))
  }
  // The arm lags a little behind the eyes, bobs with the steps, and comes up from below when something new is taken.
  let step=min(1,sim.me.speed/5)*(sim.me.ground?1:.2)*(1-active)*(set.shake?1:.35),w=time*8.6
  at=add(at,[sway[0]+cos(w*.5)*.014*step,sway[1]-abs(sin(w*.5))*.02*step-(1-ease(0,1,raise))*.5+sin(time*1.6)*.004,0])
  let u=s.u,f=unit(sub(s.dir,mul(u,dot(s.dir,u)))),A=qBasis(U,F,cross(U,F)),B=qBasis(u,f,cross(u,f)),cq=[cam.q.x,cam.q.y,cam.q.z,cam.q.w]
  let Qw=qMul(cq,qMul(A,qInv(B))),grip=add(cam.eye,qRot(cq,at)),elbow=slim?[.42,-1,.1]:[.72,-.95,.05],z=unit(sub(elbow,at)),x=wand?unit(sub(U,mul(z,dot(U,z)))):unit(sub(X,mul(z,dot(X,z))))
  // Fingers close around the handle; round a stone the palm sits behind it.
  let palm=wand?at:add(at,mul(z,min(.12,heldSize*.7)))
  return {q:Qw,p:sub(grip,qRot(Qw,sim.hand.grip)),bulky,arm:{p:add(cam.eye,qRot(cq,palm)),q:qMul(cq,qBasis(x,cross(z,x),z))}}
 }
}
