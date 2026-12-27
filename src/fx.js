// Particles, debris and shock rings. Every effect group can be switched off.
function fxKit(T,scene,textures){
 const MAX=900
 function points(additive,map){
  let g=new T.BufferGeometry()
  let pos=new Float32Array(MAX*3),col=new Float32Array(MAX*4),size=new Float32Array(MAX)
  g.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('tint',new T.BufferAttribute(col,4).setUsage(T.DynamicDrawUsage))
  g.setAttribute('size',new T.BufferAttribute(size,1).setUsage(T.DynamicDrawUsage))
  g.setDrawRange(0,0)
  let m=new T.ShaderMaterial({
   uniforms:{map:{value:map},scale:{value:500}},transparent:true,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending,
   vertexShader:'attribute vec4 tint;attribute float size;uniform float scale;varying vec4 c;void main(){c=tint;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(512.,size*scale/max(.1,-p.z));gl_Position=projectionMatrix*p;}',
   fragmentShader:'uniform sampler2D map;varying vec4 c;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(c.rgb*t.rgb,c.a*t.a);\n#include <colorspace_fragment>\n}'
  })
  let mesh=new T.Points(g,m);mesh.frustumCulled=false;scene.add(mesh)
  return {list:[],g,m,pos,col,size}
 }
 const glow=points(true,textures.get('fx_glow')),spark=points(true,textures.get('fx_spark')),smoke=points(false,textures.get('fx_smoke'))
 const tmp=new T.Color(),M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),V=new T.Vector3(),S=new T.Vector3()
 const debris=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial(),160)
 debris.frustumCulled=false;debris.count=0;scene.add(debris)
 let chips=[]
 const ringGeo=new T.PlaneGeometry(1,1),rings=Array.from({length:8},()=>{
  let m=new T.Mesh(ringGeo,new T.MeshBasicMaterial({map:textures.get('fx_ring'),transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  m.rotation.x=-PI/2;m.visible=false;scene.add(m);return {m,t:1,life:1,size:1}
 })
 const rnd=(a,b)=>a+Math.random()*(b-a)
 function emit(sys,o){
  if(sys.list.length>=MAX)sys.list.shift()
  tmp.set(o.color)
  sys.list.push({x:o.x,y:o.y,z:o.z,vx:o.vx||0,vy:o.vy||0,vz:o.vz||0,g:o.g||0,drag:o.drag??1.5,life:o.life,t:0,s0:o.size,s1:o.end??o.size,a:o.alpha??1,r:tmp.r,gr:tmp.g,b:tmp.b})
 }
 function burst(sys,n,p,speed,o){
  for(let i=0;i<n;i++){
   let a=rnd(0,PI*2),u=rnd(-.3,1),k=sqrt(1-u*u),v=rnd(speed*.35,speed)
   emit(sys,{...o,x:p[0],y:p[1],z:p[2],vx:cos(a)*k*v,vy:u*v,vz:sin(a)*k*v,size:o.size*rnd(.7,1.3),life:o.life*rnd(.7,1.3)})
  }
 }
 function ring(p,size,color,life=.5){
  let r=rings.find(r=>!r.m.visible)||rings[0]
  r.m.visible=true;r.m.position.set(p[0],p[1],p[2]);r.m.material.color.set(color);r.t=0;r.life=life;r.size=size
 }
 function scraps(p,n,colors,speed,size){
  for(let i=0;i<n;i++){
   if(chips.length>=160)chips.shift()
   let a=rnd(0,PI*2),v=rnd(.3,1)*speed
   chips.push({x:p[0],y:p[1],z:p[2],vx:cos(a)*v,vy:rnd(.4,1.3)*speed,vz:sin(a)*v,rx:rnd(0,6),ry:rnd(0,6),s:size*rnd(.5,1.4),t:0,life:rnd(.9,1.7),c:colors[i%colors.length]})
  }
 }
 const api={
  scraps,
  mote(p,color,size,v,life,alpha){emit(glow,{x:p[0],y:p[1],z:p[2],vx:v[0],vy:v[1],vz:v[2],color,size,end:size*.8,life,alpha,drag:0})},
  fire(p,r){
   emit(glow,{x:p[0]+rnd(-r,r)*.6,y:p[1]+rnd(0,r*.5),z:p[2]+rnd(-r,r)*.6,vy:rnd(.7,1.6),color:Math.random()<.4?0xffc24a:0xff6a1c,size:r*rnd(1,1.9),end:r*.2,life:rnd(.3,.6),alpha:.75,drag:.6})
   if(Math.random()<.12)emit(spark,{x:p[0],y:p[1]+r*.5,z:p[2],vx:rnd(-.6,.6),vy:rnd(1,2.6),vz:rnd(-.6,.6),color:0xffb347,size:.03,end:.01,life:rnd(.5,1.1)})
  },
  smoke(p,r,color=0x55505a,a=.3){emit(smoke,{x:p[0],y:p[1]+r,z:p[2],vx:rnd(-.2,.3),vy:rnd(.6,1.2),vz:rnd(-.2,.2),color,size:r*rnd(1,1.6),end:r*rnd(4,6),life:rnd(1.2,2.2),alpha:a,drag:.4})},
  jet(p,d,k=1){emit(glow,{x:p[0],y:p[1],z:p[2],vx:d[0]*14+rnd(-1,1),vy:d[1]*14+rnd(-1,1),vz:d[2]*14+rnd(-1,1),color:Math.random()<.5?0xffd07a:0xff7a2a,size:.5*k,end:1.2*k,life:.28,alpha:.8,drag:1});if(Math.random()<.4)emit(smoke,{x:p[0],y:p[1],z:p[2],vx:d[0]*9,vy:d[1]*9,vz:d[2]*9,color:0xd8d0cc,size:.6*k,end:2.6*k,life:.9,alpha:.35,drag:1.4})},
  explosion(p,k=1){
   burst(glow,1,p,0,{color:0xfff1c2,size:7*k,end:11*k,life:.18,alpha:1})
   burst(glow,16,p,7*k,{color:0xff9a2a,size:2.2*k,end:.4,life:.45,drag:3})
   burst(glow,8,p,4*k,{color:0xff4a1a,size:2.8*k,end:.6,life:.55,drag:2.5,alpha:.9})
   burst(spark,30,p,15*k,{color:0xffd56a,size:.42*k,end:.05,life:.7,g:12,drag:1})
   burst(smoke,12,p,3.2*k,{color:0x4a4550,size:2*k,end:5.2*k,life:1.5,drag:1.8,g:-1.2,alpha:.55})
   scraps(p,14,[0xd8483a,0x2b2136,0xf2a23c],7*k,.24*k)
   ring(p,11*k,0xffb45c)
  },
  dust(p,color,speed,k=1){
   emit(smoke,{x:p[0]+rnd(-.25,.25)*k,y:p[1]+.15*k,z:p[2]+rnd(-.25,.25)*k,vx:rnd(-.6,.6)*k,vy:rnd(.5,1.4)*k,vz:rnd(-.6,.6)*k,color,size:rnd(.5,.9)*k,end:rnd(1.8,2.6)*k,life:rnd(.55,.95),alpha:min(.55,.18+speed*.025),drag:1.6})
  },
  muzzle(p,dir){
   burst(glow,1,p,0,{color:0x8ffcf4,size:1.9,end:.5,life:.09})
   for(let i=0;i<6;i++)emit(spark,{x:p[0],y:p[1],z:p[2],vx:dir[0]*rnd(5,13)+rnd(-2,2),vy:rnd(-1,2),vz:dir[2]*rnd(5,13)+rnd(-2,2),color:0xbffff8,size:.28,end:.04,life:.18})
  },
  trail(p,color){emit(glow,{x:p[0],y:p[1],z:p[2],color,size:.7,end:.1,life:.16,alpha:.8,drag:0})},
  hit(p,color=0xffd27a,k=1){
   burst(spark,12,p,7*k,{color,size:.36*k,end:.04*k,life:.3,g:9});burst(glow,1,p,0,{color,size:2*k,end:.4*k,life:.12})
  },
  collect(p,color){
   burst(spark,18,p,5,{color,size:.45,end:.05,life:.7,g:-2,drag:2.5})
   burst(glow,1,p,0,{color,size:4,end:1,life:.3,alpha:.8})
   ring([p[0],p[1]-.8,p[2]],4.5,color,.45)
  },
  thrust(p,dir){emit(glow,{x:p[0],y:p[1],z:p[2],vx:dir[0]*7+rnd(-.5,.5),vy:rnd(-.4,.4),vz:dir[2]*7+rnd(-.5,.5),color:0x6ff6ee,size:rnd(.4,.7),end:.05,life:.22,alpha:.55})},
  liberate(p){
   for(let i=0;i<70;i++)emit(spark,{x:p[0]+rnd(-2,2),y:p[1]+rnd(0,3),z:p[2]+rnd(-2,2),vx:rnd(-6,6),vy:rnd(6,18),vz:rnd(-6,6),color:[0x5ee6e0,0xffd27a,0xffffff][i%3],size:.7,end:.1,life:rnd(1.1,2),g:8,drag:.6})
   ring(p,30,0x5ee6e0,1.1)
  },
  count:()=>glow.list.length+spark.list.length+smoke.list.length+chips.length,
  clear(){glow.list=[];spark.list=[];smoke.list=[];chips=[];rings.forEach(r=>r.m.visible=false)},
  update(dt,scale,ground){
   for(let sys of [glow,spark,smoke]){
    let n=0
    sys.list=sys.list.filter(q=>(q.t+=dt)<q.life)
    for(let q of sys.list){
     let k=exp(-q.drag*dt),u=q.t/q.life
     q.vx*=k;q.vz*=k;q.vy=q.vy*k-q.g*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt
     sys.pos[n*3]=q.x;sys.pos[n*3+1]=q.y;sys.pos[n*3+2]=q.z
     sys.col[n*4]=q.r;sys.col[n*4+1]=q.gr;sys.col[n*4+2]=q.b;sys.col[n*4+3]=q.a*(1-u*u)
     sys.size[n]=q.s0+(q.s1-q.s0)*u;n++
    }
    sys.m.uniforms.scale.value=scale;sys.g.setDrawRange(0,n)
    for(let a of Object.values(sys.g.attributes))a.needsUpdate=true
   }
   chips=chips.filter(q=>(q.t+=dt)<q.life)
   let n=0
   for(let q of chips){
    q.vy-=18*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.rx+=dt*7;q.ry+=dt*5
    let floor=ground(q.x,q.z)+q.s/2
    if(q.y<floor){q.y=floor;q.vy*=-.35;q.vx*=.7;q.vz*=.7}
    let s=q.s*min(1,(q.life-q.t)*3)
    M.compose(V.set(q.x,q.y,q.z),Q.setFromEuler(E.set(q.rx,q.ry,0)),S.set(s,s,s));debris.setMatrixAt(n,M);debris.setColorAt(n,tmp.set(q.c));n++
   }
   debris.count=n;debris.instanceMatrix.needsUpdate=true
   if(debris.instanceColor)debris.instanceColor.needsUpdate=true
   for(let r of rings)if(r.m.visible){
    r.t+=dt
    let u=r.t/r.life,s=r.size*(.15+.85*(1-(1-u)*(1-u)))
    r.m.scale.set(s,s,1);r.m.material.opacity=max(0,1-u)
    if(u>=1)r.m.visible=false
   }
  }
 }
 return api
}
