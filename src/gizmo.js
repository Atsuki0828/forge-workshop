// Overlay for machining and joining: handles, dimensions and a rehearsal of the
// next operation. Drawn on the 2D layer; the cut itself is painted on the part.
function gizmos(env){
 const {view,touch,tag,ctx}=env,grab=touch?28:15,mono={hot:'#ff6b4a',teal:'#67dec8',orange:'#ffb066',white:'#f6fafc'}
 let last={key:'',since:0},trial={key:null},seam={key:null},snapName=null
 const at=(p,q)=>view.project(toBench(p,q))
 function path(points,{fill,line,width=1.5,dash=[],close=true}){
  if(points.some(q=>!(q[2]>0)))return
  ctx.beginPath();points.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]))
  if(close)ctx.closePath()
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(line){ctx.setLineDash(dash);ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke();ctx.setLineDash([])}
 }
 const circle=(s,r)=>q=>Array.from({length:40},(_,i)=>add(q,add(mul(s[0],r*cos(i*PI/20)),mul(s[1],r*sin(i*PI/20)))))
 // Millimetres covered by one pixel around the tool.
 function perPixel(p,q){
  let a=toBench(p,q),z=view.project(a)[2]
  return 1/max(1e-6,z*view.lens())
 }
 function tipOf(p,s,o){
  let far=extent(p.cells,s.n)[1],e=extent(p.cells,s.u),q=add(add(mul(s.n,far),mul(s.u,(e[0]+e[1])/2)),mul(Y,s.b.hi[1]))
  return v=>bendMap(s.b,s.n,s.h,v)(q)
 }
 function handles(p,op,o){
  let s=toolPose(p,op,o),list=[],{P,n,u}=s,px=perPixel(p,P),off=(touch?40:26)*px
  const one=(key,label,fn,lo,hi,step,fine=.1,text=v=>label+' '+v)=>list.push({id:key,label,at:fn,q:fn(o[key]),key,lo,hi,step,fine,text})
  if(op!==6)list.push({id:'point',label:'移動',q:P,center:true})
  if(isLine(op)){
   let line=crossSection(p.cells,s.normal,s.h).flat().map(q=>dot(q,u)-dot(P,u)),ends=line.length?[max(...line),-min(...line)]:[60,60]
   for(let k of [1,-1]){let reach=max(20*px,ends[k>0?0:1])+off*.8;list.push({id:'end'+k,label:k>0?'向き':'',key:'angle',at:v=>add(P,mul(rot(Z,v*rad),k*reach)),q:add(P,mul(u,k*reach)),lo:-180,hi:180,step:5,fine:.5,text:v=>'向き '+v+'°'})}
  }
  if(op===0||op===4){
   let H=(touch?90:76)*px
   one('tilt','傾き',v=>add(P,mul(sub(mul(Y,cos(v*rad)),mul(n,sin(v*rad))),H)),-90,90,5,.5,v=>'傾き '+v+'°')
  }
  if(op===2)one('deg','曲げ角',tipOf(p,s,o),-150,150,5,.5,v=>'曲げ '+v+'°')
  if(isRound(op)){
   one('r','半径',v=>add(P,mul(u,v+off*.6)),.5,100,.5,.1,v=>'半径 '+v+' mm')
   if(op===3)one('deep','深さ',v=>sub(add(P,mul(u,-o.r-off*.6)),mul(s.axis,v)),.2,200,.5,.1,v=>'深さ '+v+' mm')
   if(!s.side){let H=(touch?84:62)*px;list.push({id:'aim',label:'傾き',q:add(P,mul(s.axis,H)),aim:H,P})}
  }
  if(op===8){
   one('len','長さ',v=>add(P,mul(n,v/2+off*.5)),2,600,1,.1,v=>'長さ '+v+' mm')
   one('wide','幅',v=>add(P,mul(u,v/2+off*.5)),2,500,1,.1,v=>'幅 '+v+' mm')
   one('deep','厚さ',v=>add(P,mul(Y,v+off)),.2,200,.2,.1,v=>'厚さ '+v+' mm')
   one('angle','向き',v=>add(P,rot([-o.len/2-off*.5,0,-o.wide/2-off*.5],v*rad)),-180,180,5,.5,v=>'向き '+v+'°')
  }
  if(op===6){
   one('len','長さ',v=>[v/2,0,0],2,600,1,.1,v=>'長さ '+v+' mm')
   one('wide','幅',v=>[0,0,v/2],2,500,1,.1,v=>'幅 '+v+' mm')
  }
  for(let h of list)h.s=at(p,h.q)
  return list
 }
 function hit(p,op,o,x,y){
  let best=null
  for(let h of handles(p,op,o)){
   let d=hypot(h.s[0]-x,h.s[1]-y)
   if(d<grab&&(!best||d<best.d-(h.center?6:0)))best={...h,d}
  }
  return best
 }
 // Slide a value along the handle's own path to the spot nearest the pointer.
 function solve(p,h,x,y,snap){
  const cost=v=>{let q=at(p,h.at(v));return q[2]>0?hypot(q[0]-x,q[1]-y):1e9}
  let N=90,best=h.lo,c=Infinity,w=(h.hi-h.lo)/N
  for(let i=0;i<=N;i++){let v=h.lo+i*w,k=cost(v);if(k<c){c=k;best=v}}
  let a=best-w,b=best+w
  for(let i=0;i<24;i++){let u=a+(b-a)/3,v=b-(b-a)/3;if(cost(u)<cost(v))b=v;else a=u}
  let step=snap?h.step:h.fine
  return clip(+(round((a+b)/2/step)*step).toFixed(2),h.lo,h.hi)
 }
 function aim(p,h,x,y,snap){
  let s=strainScale(p),top=toBench(p,add(h.P,[0,h.aim,0])),q=fromBench(p,view.ray(x,y,top[1])),d=sub(q,h.P)
  let step=snap?5:.5,tilt=min(40,round(Math.atan2(hypot(d[0],d[2]),h.aim)/rad/step)*step)
  if(tilt<3)return {tilt:0}
  return {tilt,angle:round(Math.atan2(d[2],d[0])/rad/step)*step}
 }
 function wires(p,cells){
  if(cells.length>260)cells=[(({size,mid})=>box(...size,mid))(bounds(cells))]
  // Edges shared by two pieces are seams, not part of the outline.
  let seen=new Map(),id=q=>q.map(v=>v.toFixed(2)).join()
  for(let c of cells)for(let f of c){let a=f.at(-1);for(let b of f){let k=[id(a),id(b)].sort().join('|'),e=seen.get(k);if(e)e.n++;else seen.set(k,{a,b,n:1});a=b}}
  for(let {a,b,n} of seen.values())if(n<3)path([at(p,a),at(p,b)],{line:'#c8fff4',close:false,width:1.5})
 }
 function rehearsal(p,op,o,now,busy){
  let key=[op,p.a,p.T[0]|0,p.liquid?.[0],...['x','z','rise','angle','tilt','r','deep','deg','joule','len','wide','step'].map(k=>o[k])].join()
  if(last.key!==key||last.cells!==p.cells)last={key,cells:p.cells,since:now}
  if(trial.key===key&&trial.cells===p.cells)return trial
  let quick=(op===2||op===5||op===6)&&p.cells.length<200
  if(!quick&&(busy||now-last.since<.12))return {wait:true}
  trial={key,cells:p.cells}
  try{
   if(op===0){let s=toolPose(p,op,o);if(!slice(p.cells,s.normal,s.h-KERF/2).length||!slice(p.cells,mul(s.normal,-1),-s.h-KERF/2).length)throw Error('刃が材料に当たっていません')}
   else{let q=rehearse(p,op,o);trial.result=q.cells;trial.dV=stats(q).V-stats(p).V}
  }catch(e){trial.error=e.message}
  return trial
 }
 function between(p,a,b,color){path([at(p,a),at(p,b)],{line:color,close:false,width:1.5})}
 // Draw the tool and return a one-line description for the action bar.
 function machine(p,op,o,now,active,edit){
  let s=toolPose(p,op,o),{b,P,n,u}=s,res=rehearsal(p,op,o,now,!!active),say=''
  if(isLine(op)){
   let up=op===0||op===4?s.up:Y,normal=op===0||op===4?s.normal:n,h=s.h
   let cut=crossSection(p.cells,normal,h),px=perPixel(p,P)
   let pts=cut.flat(),c=mul(normal,h)
   if(pts.length){
    let U=pts.map(q=>dot(q,u)),V=pts.map(q=>dot(q,up)),m=16*px
    let u0=min(...U)-m,u1=max(...U)+m,v0=min(...V)-m*.3,v1=max(...V)+m*1.4,off=sub(c,add(mul(u,dot(c,u)),mul(up,dot(c,up))))
    const spot=(a,d)=>at(p,add(off,add(mul(u,a),mul(up,d))))
    path([spot(u0,v0),spot(u1,v0),spot(u1,v1),spot(u0,v1)],{fill:'#ff9c4c1f',line:'#ffb066cc',width:1.5})
    for(let f of cut)path(f.map(q=>at(p,q)),{fill:'#ff3d2470',line:cut.length===1?mono.hot:null,width:1.5})
   }
   if(op===2||op===5){if(res.result&&!res.error)wires(p,res.result)}
   let [lo,hi]=extent(p.cells,normal),flat=s.flat,name=flat?['下','上']:['A','B'],k=op===0?KERF/2:0
   let sizes=[h-lo-k,hi-h-k]
   if(op!==2&&op!==5&&sizes[0]>0&&sizes[1]>0){
    sizes.forEach((v,i)=>{
     if(op===4&&i)return
     let d=i?(h+hi)/2:(h+lo)/2,q=flat?add(P,add(mul(u,i?20:-20),mul(normal,d-h))):add(P,mul(n,(d-h)/max(.3,cos(o.tilt*rad))))
     let S=at(p,q)
     tag((op===4?'残り':name[i])+' '+v.toFixed(1)+' mm',S[0],S[1],i?mono.orange:mono.teal,()=>edit((op===4?'残す長さ':name[i]+' の長さ')+'  mm',+v.toFixed(2),val=>{
      let want=i?hi-val-k:lo+val+k,delta=clip(want,lo+.1,hi-.1)-h
      if(flat)o.rise+=delta/s.normal[1];else{let step=delta/(op===0||op===4?cos(o.tilt*rad):1);o.x=+(o.x+n[0]*step).toFixed(3);o.z=+(o.z+n[2]*step).toFixed(3)}
     }))
    })
    say=op===0?name[0]+' '+sizes[0].toFixed(1)+'　'+name[1]+' '+sizes[1].toFixed(1)+' mm':'赤い部分を '+sizes[1].toFixed(1)+' mm 削ります'
   }
   if(op===2)say='黄色の帯が曲がります　'+o.deg+'°'
   if(op===5)say='橙の側が伸びて薄くなります'
  }else if(isRound(op)){
   let e=u,g=cross(s.axis,e),r=op===7?o.r+o.step*.55:o.r,rim=circle([e,g],r)
   path(rim(P).map(q=>at(p,q)),{line:mono.white,width:2})
   let list=chords(p.cells,add(P,mul(s.axis,-.01)),s.axis).filter(v=>v[0]<=0).at(-1)
   let deep=op===3?o.deep:list?-list[0]+.01:0
   if(deep>0){
    let Q=sub(P,mul(s.axis,deep))
    path(rim(Q).map(q=>at(p,q)),{fill:'#ff4d3322',line:mono.hot,dash:[5,4]})
    between(p,P,Q,'#ffffff88')
   }
   // Distance to the nearest edges, editable on the spot.
   if(!s.side)for(let k of [0,2]){
    let name=k?'z':'x',left=P[k]-b.lo[k],right=b.hi[k]-P[k],near=left<=right?-1:1,q=P.slice();q[k]=near<0?b.lo[k]:b.hi[k]
    let dist=near<0?left:right
    if(dist<=0)continue
    between(p,P,q,'#67dec8cc')
    let S=at(p,add(mul(P,.3),mul(q,.7)))
    tag('端から '+dist.toFixed(1),S[0],S[1],mono.teal,()=>edit('端からの距離  mm',+dist.toFixed(2),v=>{o[name]=+(near<0?b.lo[k]+v:b.hi[k]-v).toFixed(3)}))
   }
   say=(op===7?'ねじ 半径 ':'直径 '+(2*o.r)+' mm　')+(op===7?o.r+' mm　ピッチ '+o.step+' mm':op===3?'深さ '+o.deep+' mm':s.side?'横穴':'貫通')
  }else if(op===8){
   let c=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,k])=>rot([i*o.len/2,0,k*o.wide/2],o.angle*rad))
   for(let y of [0,o.deep])path(c.map(q=>at(p,add(add(P,q),[0,y,0]))),{line:mono.teal,fill:y?'#67dec833':null,width:2})
   for(let q of c)between(p,add(P,q),add(add(P,q),[0,o.deep,0]),mono.teal)
   say=o.len+' × '+o.wide+' × '+o.deep+' mm を積層'
  }else{
   let height=b.V/(o.len*o.wide)
   path([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,k])=>at(p,[i*o.len/2,b.lo[1],k*o.wide/2])),{line:mono.teal,fill:'#67dec822',width:2})
   say='鋳型 '+o.len+' × '+o.wide+' × '+height.toFixed(1)+' mm'
  }
  if(snapName&&active?.center){let q=at(p,P);tag('◆ '+snapName,q[0],q[1]-(touch?66:42),mono.white)}
  let list=handles(p,op,o)
  // Leaders keep floating handles tied to the tool.
  for(let h of list)if(['tilt','aim'].includes(h.id)||h.id==='deep'&&op===8)between(p,P,h.q,'#ffffff66')
  for(let h of list){
   let on=active?.id===h.id,over=!touch&&!active&&hypot(h.s[0]-env.mouse()[0],h.s[1]-env.mouse()[1])<grab
   if(!(h.s[2]>0))continue
   let r=(touch?13:8)*(on||over?1.25:1)*(h.center?.85:1)
   ctx.beginPath();ctx.arc(h.s[0],h.s[1],r,0,2*PI)
   ctx.fillStyle=on?mono.white:h.center?mono.hot:'#ff964c';ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle='#ffffff';ctx.stroke()
   if(on&&h.text)tag(h.text(o[h.key]),h.s[0],h.s[1]-(touch?48:28),mono.white)
   else if(on&&h.aim)tag('傾き '+o.tilt+'°',h.s[0],h.s[1]-(touch?48:28),mono.white)
   else if(h.label&&!h.center&&!active)env.note(h.label,h.s[0]+r+5,h.s[1])
  }
  return {say:res.error||say,bad:!!res.error,wait:!!res.wait}
 }
 function joint(w,i,k,key,now,busy,make){
  let p=w.parts[i],q=w.parts[k]
  if(!q||p===q)return {say:'相手の部材をタップしてください',bad:true}
  key=[i,k,...p.pos,p.a,...q.pos,q.a,key].join()
  if(last.key!==key||last.cells!==p.cells)last={key,cells:p.cells,since:now}
  if(seam.key!==key||seam.a!==p.cells||seam.b!==q.cells){
   if(busy||now-last.since<.1)return {say:'',wait:true}
   seam={key,a:p.cells,b:q.cells}
   try{seam.j=make()}catch(e){seam.error=e.message}
  }
  for(let [z,label,color] of [[p,'①',mono.orange],[q,'② 相手',mono.teal]]){let b=stats(z),S=at(z,[b.mid[0],b.hi[1],b.mid[2]]);tag(label,S[0],S[1]-26,color)}
  if(seam.error)return {say:seam.error,bad:true}
  let j=seam.j
  if(j.direction){
   let d=mul(rot(j.direction,p.a),j.length/2),a=view.project(sub(j.anchor,d)),b=view.project(add(j.anchor,d))
   path([a,b],{line:'#ffffff',close:false,width:7});path([a,b],{line:mono.hot,close:false,width:4})
  }else{let s=view.project(j.anchor);ctx.beginPath();ctx.arc(s[0],s[1],6,0,2*PI);ctx.fillStyle=mono.hot;ctx.fill()}
  return {say:'接合できます　限界 '+j.limit.toFixed(0)+' N'+(j.direction?'　実長 '+j.length.toFixed(1)+' mm':'')}
 }
 return {list:handles,hit,solve,aim,machine,joint,wires,at,perPixel,path,setSnap:v=>snapName=v}
}
