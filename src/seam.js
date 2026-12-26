// Intersect the two projected convex faces in their common tangent plane.
// Coordinates are distance along the bead and height along the face.
function overlapFace(a,b){
 let area=0,prev=b.at(-1)
 for(let q of b){area+=prev[0]*q[1]-q[0]*prev[1];prev=q}
 if(abs(area)<1e-8)return []
 for(let q of b){
  let signed=r=>Math.sign(area)*((q[0]-prev[0])*(r[1]-prev[1])-(q[1]-prev[1])*(r[0]-prev[0]))
  let c=[],p=a.at(-1),d=signed(p)
  for(let x of a){
   let e=signed(x)
   if((d<0)!==(e<0))c.push(add(p,mul(sub(x,p),d/(d-e))))
   if(e>=0)c.push(x)
   p=x;d=e
  }
  if(c.length<3)return []
  a=c;prev=q
 }
 return a
}
function seamFaces(p){
 let s=stats(p),out=[],cells=[]
 for(let c of p.cells){
  let world=c.map(f=>f.map(q=>worldPoint(p,add(q,[0,3-s.lo[1],0]))))
  let planes=planesOf(world)
  cells.push({planes,b:bounds([world])})
  for(let f of world){
   let n=planesOf([f])[0]?.[0]
   if(!n||abs(n[1])>.99999)continue
   out.push({f,n,cell:cells.length-1})
  }
 }
 return {out,cells}
}
function outsideSolid(cells,skip,q){
 return !cells.some(({planes,b},i)=>i!==skip&&q.every((x,k)=>x>=b.lo[k]-1e-7&&x<=b.hi[k]+1e-7)&&planes.every(([n,h])=>dot(q,n)<=h+1e-7))
}
function fitWeld(p,q,j){
 let A=seamFaces(p),B=seamFaces(q),best
 // Bin normals so small thread patches do not cause an all-pairs search.
 const key=n=>n.map(v=>round(v*1e5)).join(',')
 const bins=new Map()
 for(let f of B.out){
  let k=key(mul(f.n,-1))
  if(!bins.has(k))bins.set(k,[])
  bins.get(k).push(f)
 }
 for(let a of A.out){
  let n=a.n,u=unit(cross(n,Y)),v=cross(u,n),h=dot(n,a.f[0])
  const project=x=>[dot(u,x),dot(v,x),0]
  const world=(x,y,d)=>add(add(mul(u,x),mul(v,y)),mul(n,d))
  for(let b of bins.get(key(n))||[]){
   let gap=dot(n,b.f[0])-h
   if(gap< -1e-5||gap>=j.width)continue
   let poly=overlapFace(a.f.map(project),b.f.map(project))
   if(!poly.length)continue
   let bottom=min(...poly.map(x=>x[1])),top=max(...poly.map(x=>x[1]))
   if(top-bottom<=1e-6)continue
   // Fit a rectangular weld throat. Sample face heights, preserving
   // exact full depth and width on rectangular stock.
   function span(y){
    let lo=Infinity,hi=-Infinity,prev=poly.at(-1)
    for(let p of poly){
     if(abs(y-p[1])<1e-7){lo=min(lo,p[0]);hi=max(hi,p[0])}
     if((prev[1]<y)!==(p[1]<y)){
      let x=prev[0]+(p[0]-prev[0])*(y-prev[1])/(p[1]-prev[1])
      lo=min(lo,x);hi=max(hi,x)
     }
     prev=p
    }
    return [lo,hi]
   }
   let depth=min(j.depth,top-bottom)
   for(let k=0;k<=12;k++){
    let y=top-k*(top-bottom-depth)/12
    let [l,r]=span(y),[l2,r2]=span(y-depth)
    let start=max(l,l2),end=min(r,r2),len=min(j.length,end-start)
    if(len<1e-6)continue
    let x=(start+end)/2
    let score=len*depth
    if(best&&score<=best.score+1e-7)continue
    if(!outsideSolid(A.cells,a.cell,world(x,y-depth/2,h+.0001))||
       !outsideSolid(B.cells,b.cell,world(x,y-depth/2,h+gap-.0001)))continue
    best={score,length:len,depth,anchor:world(x,y,h+gap/2),direction:rot(u,-p.a),gap:max(0,gap)}
   }
  }
 }
 if(!best)throw Error('向かい合う接合面がありません。側面を揃えてください')
 j.limit*=best.score/(j.length*j.depth)
 let {score,...seam}=best
 return Object.assign(j,seam)
}
