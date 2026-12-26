function scene(){
 return {parts:[stock(0,320,16,150)],links:[],elec:[],code:'pwm(3, 150);\nservo(4, 128);',rom:[],io:[],volts:[],time:0,load:0,car:{x:1.65,z:1.4,v:0,a:0,travel:0},axles:[],gear:3,radius:35,friction:.65,channel:1,latency:40,scope:[],frames:0,video:{}}
}
const worldPoint=(p,q)=>add(p.pos,rot(q,p.a))
function assembly(w,id=0){
 const group=new Set([id])
 for(let i=0;i<w.links.length;i++)for(let j of w.links){
  if(j.broken||(!group.has(j.a)&&!group.has(j.b)))continue
  group.add(j.a);group.add(j.b)
 }
 let mass=0,com=O
 for(let k of group){
  let p=w.parts[k],s=stats(p)
  mass+=s.mass;com=add(com,mul(worldPoint(p,s.com),s.mass))
 }
 return {group,mass,com:mul(com,1/(mass||1))}
}
function axle(w,part,x,role){
 if(!['操舵','駆動','従動'].includes(role))throw Error('車軸の種類が不明です')
 let b=stats(w.parts[part])
 if(x<b.lo[0]||x>b.hi[0])throw Error('車軸の位置を部材の範囲内にしてください')
 w.axles.push({part,x,role})
}
function mount(w,d,part=0){
 d.mount=part
 let siblings=w.elec.filter(x=>x.mount===part).length
 d.pos=[(siblings%4-1.5)*55,0,(Math.floor(siblings/4)-.5)*45]
 w.elec.push(d)
}
function live(p){return p&&!p.burn&&p.U>=3}
function runBoard(w,keys,dt){
 const find=t=>w.elec.find(e=>e.type===t&&live(e))
 let mcu=find('AVR'),radio=find('無線')
 if(mcu){
  let io=w.io
  if(radio?.value===w.channel){
   io[16]=(keys.up||keys.down)?255:0;io[17]=keys.left?25:keys.right?230:128;io[18]=keys.down?255:0
  }else{io[16]=io[18]=0;io[17]=128}
  for(let i=0;i<4;i++)io[20+i]=clip(round((w.volts[i+1]||0)*51),0,255)
  busTick(w,dt);cpu(w.rom,io,io.slice());busSend(w)
 }else w.io=[]
 let motors=w.elec.filter(e=>e.type==='モーター')
 w.volts=circuit(w.elec,dt,w.io,{T:max(...w.parts[0].T),omega:motors[0]?.omega})
 return {motors,servo:find('サーボ'),radio:find('無線'),camera:find('カメラ'),lcd:find('液晶')}
}
function propagate(w,dt,keys={},rolling=false){
 w.time+=dt
 let {motors,servo,radio,camera,lcd}=runBoard(w,keys,dt)
 let car=w.car,r=w.radius*.001,G=w.gear
 if(rolling){
  let {mass,group}=assembly(w)
  let F=0,axles=w.axles.filter(a=>group.has(a.part))
  let coords=axles.map(a=>worldPoint(w.parts[a.part],[a.x,0,stats(w.parts[a.part]).mid[2]])[0])
  let L=max(...coords)-min(...coords),onWheels=L>0&&axles.some(a=>a.role==='駆動')
  // 2 rubber wheels per axle, 24 mm tread, inner radius 61% of outer
  mass+=axles.length*2*PI*r*r*(1-.61**2)*.024*materials[8].rho
  let steering=axles.some(a=>a.role==='操舵')&&group.has(servo?.mount)?servo.angle:0
  car.steering=clip(steering,-35,35)
  for(let m of motors)if(onWheels&&group.has(m.mount)&&!w.parts[m.mount].broken){
   F+=m.tau*G/r*(w.io[18]? -1:1);m.omega=car.v*G/r*(w.io[18]? -1:1)
  }
  let mu=w.friction*mass*9.80665
  car.v+=clip(F,-mu,mu)/mass*dt
  car.v=Math.sign(car.v)*max(0,abs(car.v)-.015*9.80665*dt)
  car.a+=car.v*Math.tan(car.steering*rad)/max(.001,L*.001)*dt
  let nx=car.x+sin(car.a)*car.v*dt,nz=car.z-cos(car.a)*car.v*dt
  if(abs(nx)>3.7||abs(nz)>3.7||(abs(nx)<.95&&abs(nz)<.55)||(abs(nx)>2.68&&abs(nz+2.2)<.57)){car.v=0}
  else{car.x=nx;car.z=nz;car.travel+=abs(car.v)*dt}
 }else for(let m of motors)m.omega+=dt*(m.tau-.00002*m.omega)/.0001
 for(let m of motors)m.angle+=m.omega*dt
 if(!rolling)mechanics(w,dt)
 return {radio,camera,lcd}
}
function transmit(w,link,stream,shoot){
 let {radio,camera,lcd}=link
 if(!live(camera)||!live(radio)||!live(lcd)||radio.value!==w.channel){stream.next=null;stream.image=null;return}
 if(stream.next&&w.time>=stream.due){stream.image=stream.next;stream.next=null;w.frames++}
 if(!stream.next){
  let width=clip(round(camera.value),32,320),height=round(width*9/16)
  let frame=shoot(width,height)
  let bytes=new Uint16Array(width*height)
  for(let i=0;i<bytes.length;i++){
   let c=frame[i];bytes[i]=((c&248)<<8)|((c>>5)&2016)|((c>>19)&31)
  }
  stream.next={width,height,bytes}
  stream.delay=w.latency/1000+bytes.byteLength*8/(max(1,lcd.value)*1000)
  stream.due=w.time+stream.delay
 }
}
function decodeFrame(frame,pixels){
 for(let i=0;i<frame.bytes.length;i++){
  let c=frame.bytes[i];pixels[i]=0xff000000|((c&31)<<19)|((c&2016)<<5)|((c>>8)&248)
 }
}
// Geometry arrays and transmitted frames are immutable once published.
// Avoid serializing millions of repeated vertex coordinates on each edit.
function snapshot(w){
 const {parts,video,...rest}=w
 const next=structuredClone({...rest,parts:parts.map(({cells,...fields})=>fields)})
 for(let i=0;i<parts.length;i++)next.parts[i].cells=parts[i].cells
 next.video={...video}
 return next
}
function serialize(w){
 return JSON.stringify({format:1,w},(key,v)=>v instanceof Uint16Array?Array.from(v):v)
}
function restore(s){
 let d=JSON.parse(s)
 if(d.format!==1||!d.w.parts.length)throw Error('設計データの形式が違います')
 d.w.video??={}
 for(let f of [d.w.video.image,d.w.video.next])if(f)f.bytes=new Uint16Array(f.bytes)
 for(let p of d.w.parts)if(!(stats(p).mass>0))throw Error('無効な形状')
 return d.w
}
function moduleOf(w,id){
 let ids=[...assembly(w,id).group],remap=k=>ids.indexOf(k)
 let parts=ids.map(i=>w.parts[i])
 let links=w.links.filter(j=>!j.broken&&ids.includes(j.a)&&ids.includes(j.b)).map(j=>({...j,a:remap(j.a),b:remap(j.b)}))
 let elec=w.elec.filter(e=>ids.includes(e.mount)).map(e=>({...e,mount:remap(e.mount)}))
 let axles=w.axles.filter(a=>ids.includes(a.part)).map(a=>({...a,part:remap(a.part)}))
 return structuredClone({parts,links,elec,axles})
}
function appendModule(w,m,delta){
 let start=w.parts.length
 let {parts,links,elec,axles}=structuredClone(m)
 for(let p of parts){p.pos=add(p.pos,delta);w.parts.push(p)}
 for(let j of links){
  j.a+=start;j.b+=start
  if(j.anchor)j.anchor=add(j.anchor,delta)
  w.links.push(j)
 }
 for(let e of elec){e.mount+=start;w.elec.push(e)}
 for(let a of axles){a.part+=start;w.axles.push(a)}
 return start
}
