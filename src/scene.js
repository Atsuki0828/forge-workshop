// The sandbox's WebGL picture. Reads the simulation, never changes it.
function sceneView(canvas,options={}){
 const T=THREE
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 renderer.toneMapping=T.NeutralToneMapping
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(66,1,.07,1600)
 const textures=textureKit(T,options.files,options.base),kit=modelKit(T),fx=fxKit(T,scene,textures)
 const C=hex=>new T.Color(hex),V=(x,y,z)=>new T.Vector3(x,y,z),{floor}=Math,HAZE=0xc9e6f0
 let set={quality:'auto',shadow:1,grass:1,dust:1,muzzle:1},W=1,H=1,dpr=1,ratio=1,slow=0,fast=0,time=0,sim=null,base_=[0,0,0]
 scene.fog=new T.Fog(HAZE,110,640)

 // ---- light and sky
 const hemi=new T.HemisphereLight(0xd8eeff,0x8f8a66,1.7),sun=new T.DirectionalLight(0xfff0d2,2.5),sunDir=V(-.45,.72,.52).normalize()
 Object.assign(sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:140})
 sun.shadow.bias=-.0004;sun.shadow.normalBias=.04
 scene.add(hemi,sun,sun.target)
 const skyU={top:{value:C(0x3f8fd8)},horizon:{value:C(HAZE)},sunDir:{value:sunDir},map:{value:null},mapOn:{value:0}}
 const sky=new T.Mesh(new T.SphereGeometry(1400,32,16),new T.ShaderMaterial({uniforms:skyU,side:T.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 top,horizon,sunDir;uniform sampler2D map;uniform float mapOn;varying vec3 d;
  void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(horizon,top,pow(h,.55));
  if(mapOn>.5){vec2 q=n.xz/(n.y+.35)*.42;vec3 t=texture2D(map,q).rgb;c=mix(c,t,smoothstep(.04,.3,h)*.85);}
  float s=max(dot(n,sunDir),0.);c+=vec3(1.,.85,.55)*(pow(s,700.)*1.6+pow(s,12.)*.14);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }`}))
 sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky)
 textures.load('sky_day',img=>{let t=new T.Texture(img);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.needsUpdate=true;skyU.map.value=t;skyU.mapOn.value=1})
 const far=new T.Group();scene.add(far)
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
   s.position.set(cos(a)*r,190+wildRandom(i,43)*170,sin(a)*r);s.scale.set(w,w*.5,1);far.add(s)
  }
 }

 // ---- ground
 const names=['ground_grass','ground_sand','ground_frost','ground_moss','ground_vent','ground_rock','ground_dirt']
 const plain=[0x9cc95a,0xe0b26a,0xdfeaf0,0x66a37c,0x5a4a48,0x8d97a3,0xbd9868].map(C),uniforms={}
 names.forEach((n,i)=>{uniforms['k'+i]={value:plain[i].clone()};uniforms['g'+i]={value:textures.get(n==='ground_vent'?'ground_rock':n)}
  if(n==='ground_vent')textures.load(n,img=>{let t=textures.texture(img);uniforms.g4.value=t;uniforms.k4.value.setScalar(.72)})
  else textures.get(n,()=>uniforms['k'+i].value.setScalar(n==='ground_frost'?1.08:n==='ground_dirt'?1.25:n==='ground_rock'?1.4:1.05))})
 const groundMat=new T.MeshLambertMaterial()
 groundMat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms)
  s.vertexShader='attribute vec4 splat;attribute vec3 extra;varying vec4 vS;varying vec3 vE;varying vec3 vP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvS=splat;vE=extra;vP=(modelMatrix*vec4(transformed,1.)).xyz;')
  s.fragmentShader='varying vec4 vS;varying vec3 vE;varying vec3 vP;'+names.map((_,i)=>'uniform sampler2D g'+i+';uniform vec3 k'+i+';').join('')+'\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec2 u=vP.xz/4.;
   vec3 c=texture2D(g0,u).rgb*k0*vS.x+texture2D(g1,u).rgb*k1*vS.y+texture2D(g2,u).rgb*k2*vS.z+texture2D(g3,u).rgb*k3*vS.w+texture2D(g4,u).rgb*k4*vE.x;
   c=mix(c,texture2D(g5,u*.5).rgb*k5*mix(1.,1.5,vS.z),vE.y);c=mix(c,texture2D(g6,u).rgb*k6,vE.z);
   float macro=texture2D(g0,vP.xz/64.).g*.5+texture2D(g3,vP.zx/32.).g*.5;
   diffuseColor.rgb=c*(.74+macro*.55);`)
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
 const waterU={time:{value:0},map:{value:null},on:{value:0}}
 const water=new T.Mesh(new T.PlaneGeometry(2400,2400).rotateX(-PI/2),new T.MeshPhongMaterial({color:0x2fb7bd,transparent:true,opacity:.84,shininess:120,specular:0x88aabb}))
 water.material.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{wT:waterU.time,wM:waterU.map,wO:waterU.on})
  s.vertexShader='varying vec3 vP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=(modelMatrix*vec4(transformed,1.)).xyz;')
  s.fragmentShader='uniform float wT,wO;uniform sampler2D wM;varying vec3 vP;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   if(wO>.5){vec3 a=texture2D(wM,vP.xz/8.+vec2(wT*.02,wT*.013)).rgb,b=texture2D(wM,vP.zx/16.-vec2(wT*.011,wT*.017)).rgb;diffuseColor.rgb=mix(diffuseColor.rgb,max(a,b*.92),.75);}`)
 }
 textures.load('water',img=>{waterU.map.value=textures.texture(img);waterU.on.value=1})
 scene.add(water)

 // ---- matter: one material with a stack of surface pictures
 const LAYERS=10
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
   s.vertexShader='attribute vec3 muv;varying vec3 vM;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvM=muv;')
   s.fragmentShader='uniform sampler2DArray stack;varying vec3 vM;\n'+s.fragmentShader.replace('#include <map_fragment>','diffuseColor.rgb*=texture(stack,vec3(vM.xy,floor(vM.z+.5))).rgb;')
  }
  return m
 }
 const solidMat=matter(),ghostMat=matter({transparent:true,opacity:.62,emissive:0x1fa89a,emissiveIntensity:.55,depthWrite:false})
 const tint=new Map(),shade=(hex,k)=>{let key=hex+','+k;if(!tint.has(key)){let c=C(hex).multiplyScalar(k);tint.set(key,[c.r,c.g,c.b])}return tint.get(key)}
 const grain=[.9,1,1.3,1,.8,1,1.2,1.7,.7,.9]
 // Triangles of a list of bodies, relative to `from` when given (otherwise in the body's own frame).
 function soup(list,from){
  let P=[],N=[],K=[],U=[]
  for(let b of list){
   b.pieces.forEach((q,i)=>{
    let m=matterList[q.m]
    q.f.forEach(({p,k},j)=>{
     let n=faceOut(p),[layer,hex]=k?m.core:m.skin,s=1/grain[layer],a=[abs(n[0]),abs(n[1]),abs(n[2])],dark=(q.pine?.62:1)*(.9+floor(wildRandom(i,j,77)*5)*.045)
     if(q.m===LEAF&&!q.pine)dark*=1.12
     let uv=a[1]>a[0]&&a[1]>a[2]?v=>[v[0]*s,v[2]*s]:a[0]>a[2]?v=>[v[2]*s,v[1]*s]:v=>[v[0]*s,v[1]*s],col=shade(hex,round(dark*40)/40)
     let w=from?p.map(v=>sub(add(qRot(b.q,v),b.p),from)):p,nw=from?qRot(b.q,n):n
     for(let t=2;t<p.length;t++)for(let v of [0,t-1,t]){P.push(...w[v]);N.push(...nw);K.push(...col);U.push(...uv(p[v]),layer)}
    })
   })
  }
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(K,3));g.setAttribute('muv',new T.Float32BufferAttribute(U,3))
  g.computeBoundingSphere()
  return g
 }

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
  let spots=[],cells=[],x0=cx*CHUNK,z0=cz*CHUNK
  for(let i=0;i<620;i++){
   let r=k=>wildRandom(cx*977+i,cz*613+k,91),x=r(1)*CHUNK,z=r(2)*CHUNK,h=sim.land.height(x0+x,z0+z)
   if(h<-.35)continue
   let c=sim.land.climate(x0+x,z0+z),pick=r(3),type=-1,size=.5
   if(hypot(x0+x,z0+z+4)<6)continue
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
  let cx=floor(sim.me.p[0]/CHUNK),cz=floor(sim.me.p[2]/CHUNK),R=set.quality==='low'?3:4,todo=[]
  for(let [k,t] of tiles)if(max(abs(t.cx-cx),abs(t.cz-cz))>R+1){drop(t);tiles.delete(k)}
  for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){
   let k=(cx+i)+','+(cz+j),t=tiles.get(k),d=max(abs(i),abs(j))
   if(!t)todo.push([hypot(i,j),k,cx+i,cz+j])
   else if(sim.dirty.has(k)){things(t);sim.dirty.delete(k)}
   else if(set.grass&&d<=2&&t.plants===undefined)todo.push([hypot(i,j)+.5,k])
   if(t?.plants)t.plants.visible=!!set.grass&&d<=2
  }
  todo.sort((a,b)=>a[0]-b[0])
  for(let [,k,x,z] of todo.slice(0,budget)){
   let t=tiles.get(k)
   if(!t){t={cx:x,cz:z,ground:chunkGround(x,z),things:null,plants:undefined};tiles.set(k,t);scene.add(t.ground);things(t);sim.dirty.delete(k)}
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
 function meshOf(b){let m=new T.Mesh(soup([b]),solidMat);m.castShadow=m.receiveShadow=true;scene.add(m);return m}
 const setPose=(m,p,q)=>{m.position.set(p[0]-base_[0],p[1],p[2]-base_[2]);m.quaternion.set(...q)}
 let heldMesh=null,heldFor=null
 const glove=new T.Mesh(kit.build().add(kit.ball(.062,10,8),0xf08a2e,[0,0,0],O,[1,.85,1.1]).add(kit.cyl(.045,.055,.2,10),0x22384a,[.02,-.03,.13],[1.45,0,0]).done(),new T.MeshLambertMaterial({vertexColors:true}));glove.visible=false;scene.add(glove)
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
 // Grip, handle and edge directions in camera space, moved through the blow.
 function heldPose(cam){
  let b=sim.hand.b,s=sim.hand.stats,sw=sim.swing(),size=b.pieces.reduce((a,q)=>max(a,...q.f.flatMap(f=>f.p.map(v=>norm(sub(v,sim.hand.grip))))),0)
  let slim=W<H,bulky=b.mass>26||size>1.7,k=0
  if(sw){let t=sw.t/sw.time;k=t<.3?-ease(0,.3,t)*.75:t<.55?-.75+ease(.3,.52,t)*2.35:1.6*(1-ease(.55,1,t))}
  let at=bulky?[0,-.95,-1.5-min(1.3,size*.5)]:[slim?.23:.42,s.lever?-.5:-.4,slim?-.86:-.84]
  let U=unit(bulky?[1,.12,-.1]:[slim?.06:-.04,.78,-.62]),F=unit(sub([-.18,-.3,-1],mul(U,dot([-.18,-.3,-1],U))))
  let c=cos(-k),n=sin(-k),tilt=v=>[v[0],v[1]*c-v[2]*n,v[1]*n+v[2]*c]
  U=tilt(U);F=tilt(F);at=add(at,[-.1*max(0,k),.06*max(0,-k)-.02*k,-.3*max(0,k)])
  let u=s.u,f=unit(sub(s.dir,mul(u,dot(s.dir,u)))),A=qBasis(U,F,cross(U,F)),B=qBasis(u,f,cross(u,f)),q=qMul(A,qInv(B)),cq=[cam.q.x,cam.q.y,cam.q.z,cam.q.w]
  let Qw=qMul(cq,q),grip=add(cam.eye,qRot(cq,at))
  return {q:Qw,p:sub(grip,qRot(Qw,sim.hand.grip)),grip,cq,bulky}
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
  for(let m of loose.values()){scene.remove(m);m.geometry.dispose()}loose.clear()
  if(heldMesh){scene.remove(heldMesh);heldMesh.geometry.dispose();heldMesh=null;heldFor=null}
  fx.clear()
 }
 const colorOf=m=>matterList[m]?.name==='木'?0xd9a869:m===LEAF?0x7fbf3f:m<0?0xb88a5a:[0,0xaab4c0,0xb5533a,0xe0b83c,0xd0d8e0,0xc07a50,0xe8d2a0,0,0x48e6e0][m]||0xffffff
 function event(kind,o){
  if(!o?.p)return
  let p=[o.p[0]-base_[0],o.p[1],o.p[2]-base_[2]]
  if(kind==='hit'||kind==='thud'){if(set.muzzle)fx.hit(p,colorOf(o.m),.3);if(set.dust)fx.dust(p,colorOf(o.m),4,.25)}
  if(kind==='split'){if(set.muzzle){fx.hit(p,0xfff0c0,.45);fx.scraps(p,10,[colorOf(o.m),C(colorOf(o.m)).multiplyScalar(.7).getHex()],2.6,.05)}if(set.dust)for(let i=0;i<4;i++)fx.dust(p,colorOf(o.m),6,.35)}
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
  far.position.set(camera.position.x,0,camera.position.z);sky.position.copy(camera.position)
  water.position.set(camera.position.x,0,camera.position.z);waterU.time.value=time;wind.value=time
  let snap=52/ (set.quality==='low'?1024:2048)*8,sx=round(camera.position.x/snap)*snap,sz=round(camera.position.z/snap)*snap
  sun.target.position.set(sx,sim.me.p[1],sz);sun.position.copy(sun.target.position).addScaledVector(sunDir,70)
  let gy=sim.land.height(-15,-24);tower.position.set(-15-base_[0],gy,-24-base_[2]);rotor.position.set(-15-base_[0],gy+9,-23-base_[2]);rotor.rotation.z+=dt*.8

  live.clear()
  for(let b of sim.bodies.values()){
   live.add(b.id)
   let m=loose.get(b.id)
   if(!m)loose.set(b.id,m=meshOf(b))
   setPose(m,b.p,b.q)
  }
  for(let [id,m] of loose)if(!live.has(id)){scene.remove(m);m.geometry.dispose();loose.delete(id)}
  let b=sim.hand.b
  if(heldFor!==b){if(heldMesh){scene.remove(heldMesh);heldMesh.geometry.dispose()}heldMesh=b?meshOf(b):null;if(heldMesh)heldMesh.frustumCulled=false;heldFor=b}
  glove.visible=false
  if(b&&heldMesh){
   heldMesh.visible=info.play!==false
   if(info.ghost){heldMesh.material=ghostMat;heldMesh.castShadow=false;setPose(heldMesh,info.ghost.p,info.ghost.q)}
   else{let h=heldPose(cam);heldMesh.material=solidMat;heldMesh.castShadow=!h.bulky;setPose(heldMesh,h.p,h.q);glove.visible=info.play!==false&&!h.bulky;glove.position.set(h.grip[0]-base_[0],h.grip[1],h.grip[2]-base_[2]);glove.quaternion.copy(camera.quaternion)}
  }
  spot.visible=!!info.ghost?.h
  if(spot.visible){let n=info.ghost.n;spot.position.set(info.ghost.point[0]-base_[0],info.ghost.point[1],info.ghost.point[2]-base_[2]);spot.quaternion.set(...(()=>{let x=perp(n);return qBasis(x,cross(n,x),n)})())}
  drawRing(info.plan?.plane.ring,info.planBody)
  fx.update(dt,H*ratio/(2*Math.tan(camera.fov*rad/2)),(x,z)=>sim.land.height(x+base_[0],z+base_[2]))
  renderer.render(scene,camera)
  return todo
 }
 return {draw,resize,settings,event,attach,info:()=>({ratio,tiles:tiles.size,...renderer.info.render})}
}
