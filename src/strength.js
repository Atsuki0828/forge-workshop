// Sections normal to local X. Integrate area, first and second moments in YZ.
function section(cells,x){
 let area=0,moment=0,inertia=0,lo=Infinity,hi=-Infinity
 for(let cell of cells){
  let points=[]
  for(let f of cell){
   let a=f.at(-1)
   for(let b of f){
    if((a[0]<x)!==(b[0]<x)){
     const t=(x-a[0])/(b[0]-a[0])
     let y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t
     if(!points.some(q=>abs(q[0]-y)<1e-6&&abs(q[1]-z)<1e-6))points.push([y,z])
    }
    a=b
   }
  }
  if(points.length<3)continue
  let yc=0,zc=0
  for(let [y,z] of points){yc+=y;zc+=z;lo=min(lo,y);hi=max(hi,y)}
  yc/=points.length;zc/=points.length
  points.sort((a,b)=>Math.atan2(a[1]-zc,a[0]-yc)-Math.atan2(b[1]-zc,b[0]-yc))
  let [u,v]=points.at(-1)
  for(let [y,z] of points){
   let a=u*z-v*y
   area+=a/2;moment+=a*(u+y)/6;inertia+=a*(u*u+u*y+y*y)/12;u=y;v=z
  }
 }
 if(area<1e-9)return {I:0,Z:0,area:0}
 let cy=moment/area,I=max(0,inertia-area*cy*cy)
 return {I,Z:I/max(hi-cy,cy-lo),area,thickness:hi-lo}
}
const strengths=new WeakMap()
function capacity(p){
 let cached=strengths.get(p.cells)
 if(cached)return cached
 let {size:[L,h,b],lo}=stats(p),m=materials[p.mat],E=m.E*1000
 let dx=L/48,compliance=0,critical=Infinity,fracture=lo[0]+dx/2
 for(let i=0;i<48;i++){
  let x=(i+.5)*dx,{I,Z}=section(p.cells,x+lo[0])
  let k=Z/(L-x)
  if(k<critical){critical=k;fracture=x+lo[0]}
  if(I>0)compliance+=(L-x)**2*dx/(E*I)
 }
 let result={compliance,fracture,limit:m.uts*critical,yield:(m.ys||m.uts)*critical,E}
 strengths.set(p.cells,result)
 return result
}
function dividePart(w,id,n,h,kerf=1){
 let p=w.parts[id],old=stats(p),q=cut(p,n,h,kerf),next=w.parts.length
 w.parts.push(q)
 // Map material coordinates of mounted fixtures and thermocouple samples to both pieces.
 for(let e of w.elec.filter(d=>d.mount===id)){
  let pos=add(e.pos,old.mid)
  if(dot(pos,n)>h)e.mount=next
  e.pos=sub(pos,stats(w.parts[e.mount]).mid)
 }
 for(let j of w.links)if(j.anchor&&dot(rot(sub(j.anchor,p.pos),-p.a),n)>h){
  if(j.a===id)j.a=next
  if(j.b===id)j.b=next
 }
 for(let a of w.axles)if(a.part===id&&dot(n,[a.x,old.mid[1],old.mid[2]])>h)a.part=next
 for(let key of ['T','hard','liquid','cooling','oxide2']){
  let field=p[key];if(!field)continue
  for(let a of [p,q]){
   let s=stats(a)
   a[key]=field.map((_,i)=>field[clip(Math.floor((s.lo[0]+(i+.5)*s.size[0]/16-old.lo[0])*16/old.size[0]),0,15)])
  }
 }
 return q
}
function stressTest(w,id,F){
 let {group}=assembly(w,id),limit=Infinity,weak=null,deflection=0
 for(let i of group){
  let b=capacity(w.parts[i])
  deflection+=b.compliance*F
  if(b.limit<limit){weak=i;limit=b.limit}
 }
 for(let j of w.links)if(!j.broken&&group.has(j.a)&&j.limit<limit){weak=j;limit=j.limit}
 if(F>=limit){
  if(typeof weak==='number'){
   let p=w.parts[weak],q=dividePart(w,weak,X,capacity(p).fracture,0)
   q.pos=add(q.pos,rot([5,0,0],p.a));p.history.push('破断');q.history.push('破断')
  }else weak.broken=true
 }else{
  let b=capacity(w.parts[id])
  if(F>b.yield)bend(w.parts[id],X,b.fracture,(F/b.yield-1)*15)
 }
 w.lastTest={limit,F,deflection,broken:F>=limit}
 return w.lastTest
}
