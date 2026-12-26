// Supporting planes of a convex piece. Skip collinear vertices introduced by cuts.
function planesOf(cell){
 let planes=[]
 for(let face of cell){
  let a=face[0],best=O
  for(let i=2;i<face.length;i++){
   let n=cross(sub(face[i-1],a),sub(face[i],a))
   if(dot(n,n)>dot(best,best))best=n
  }
  if(norm(best)<1e-10)continue
  let n=unit(best);planes.push([n,dot(n,a)])
 }
 return planes
}
function intersectsBox(a,b){
 return a.lo.every((v,i)=>v<b.hi[i]-1e-7&&a.hi[i]>b.lo[i]+1e-7)
}
// Deposit only the material within the nozzle path that is not already solid.
function deposit(p,at,angle,length,width,height){
 if(p.mat!==7)throw Error('ABSを選択してください')
 if(min(length,width,height)<=0)throw Error('積層寸法を確認してください')
 let block=mapSolid([box(length,height,width)],v=>add(at,rot(v,angle))),b=bounds(block)
 let addition=block,supported=false
 for(let c of p.cells){
  let a=bounds([c])
  let touch=abs(a.hi[1]-b.lo[1])<1e-6
  if(touch||intersectsBox(a,b)){
   let planes=planesOf(c)
   if(touch){
    // A thin slice just under the extrusion footprint must overlap solid material.
    let contact=mapSolid([box(length,min(height,.001),width)],v=>add([at[0],b.lo[1]-min(height,.001)/2,at[2]],rot(v,angle)))
    for(let [n,h] of planes)contact=slice(contact,n,h)
    if(measure(contact).V>1e-9)supported=true
   }else{
    let v=measure(addition).V
    addition=removeTool(addition,planes)
    if(v-measure(addition).V>1e-7)supported=true
    if(!addition.length)throw Error('すでに充填されています')
   }
  }
  if(addition.length+p.cells.length>4500)throw Error('積層が複雑すぎます')
 }
 if(!supported)throw Error('材料と重なる位置に積層してください')
 p.cells=p.cells.concat(addition)
 return measure(addition).V
}
function toolFrame(axis){
 let y=unit(axis),e=abs(y[0])<.85?X:Z,x=unit(sub(e,mul(y,dot(e,y)))),z=cross(x,y)
 return {local:q=>[dot(x,q),dot(y,q),dot(z,q)],global:q=>add(add(mul(x,q[0]),mul(y,q[1])),mul(z,q[2]))}
}
// A thread can only remove material. Intersect each helicoid patch with
// the pre-cut stock whenever the cylindrical envelope crosses an exterior face.
function thread(p,at,r,pitch,axis=Y){
 if(!(pitch>0&&r>0&&norm(axis)>0))throw Error('ねじの寸法・軸を指定してください')
 let {local,global}=toolFrame(axis)
 let cells=mapSolid(p.cells,q=>local(sub(q,at)))
 const n=16,outer=r+pitch*.55,extent=outer/cos(PI/n)
 let lo=Infinity,hi=-Infinity,pieces=[]
 for(let c of cells){
  let b=bounds([c])
  if([0,2].some(i=>b.lo[i]>=extent||b.hi[i]<=-extent))continue
  let planes=planesOf(c),a=b.lo[1],d=b.hi[1],ok=true
  for(let [v,k] of planes){
   let edge=k+extent*hypot(v[0],v[2])
   if(abs(v[1])<1e-9){if(edge<0)ok=false}
   else if(v[1]>0)d=min(d,edge/v[1]);else a=max(a,edge/v[1])
  }
  if(!ok||a>=d)continue
  pieces.push({planes,a,d});lo=min(lo,a);hi=max(hi,d)
 }
 let h=hi-lo,layers=Math.ceil(h*4/pitch)
 if(!pieces.length||layers>180||outer<=pitch)throw Error('ねじピッチと位置を調整してください')
 let full=pieces.length===1&&pieces[0].planes.every(([v,k])=>max(v[1]*lo,v[1]*hi)+extent*hypot(v[0],v[2])<=k+1e-6)
 let base=removeTool(cells,cylinder([0,(lo+hi)/2,0],Y,outer,h+1,n))
 let result=mapSolid(base,q=>add(at,global(q))),surface=result.slice(),wall=[]
 let vertex=(i,j,shell)=>{
  let a=(i+.5)*2*PI/n,y=j*h/layers,phase=(y/pitch+i/n)%1
  let radius=shell?extent:r+pitch*.54*(1-abs(phase*2-1))
  let q=[cos(a)*radius,lo+y,sin(a)*radius]
  return full?add(at,global(q)):q
 }
 let rings=Array.from({length:layers+1},(_,j)=>Array.from({length:n*2},(_,i)=>vertex(i%n,j,i>=n)))
 for(let j=0;j<layers;j++)for(let i=0;i<n;i++){
  let k=(i+1)%n,u=rings[j],v=rings[j+1]
  let a=u[i],b=u[k],c=v[i],d=v[k],A=u[i+n],B=u[k+n],C=v[i+n],D=v[k+n]
  let cell=[[a,b,d],[a,d,c],[A,C,D,B],[a,A,B,b],[c,d,D,C],[a,c,C,A],[b,B,D,d]]
  if(full){
   result.push(cell)
   wall.push(cell[0],cell[1],cell[2])
   if(!j)wall.push(cell[3])
   if(j===layers-1)wall.push(cell[4])
  }else for(let piece of pieces){
   if(piece.d<=a[1]||piece.a>=c[1])continue
   let patch=cell
   for(let [axis,h] of piece.planes){
    patch=half(patch,axis,h)
    if(!patch)break
   }
   if(patch)result.push(...mapSolid([patch],q=>add(at,global(q))))
   if(result.length>4500)throw Error('ねじ山が複雑すぎます')
  }
 }
 let volume=measure(result).V
 if(volume<.01||volume>=stats(p).V-1e-5)throw Error('ねじの切れる母材がありません')
 p.cells=result
 if(full){surface.push(wall);exterior.set(result,surface)}
}
