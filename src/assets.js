// Surface and particle images. Everything has a generated fallback; files placed in assets/ replace them.
// The build lists what exists in assetFiles, so nothing is requested that is not there.
function textureKit(T,files=[],base='assets/'){
 const cache=new Map()
 function noise(n,seed){
  let v=Array.from({length:n*n},(_,i)=>wildRandom(i,seed,7))
  return (x,y)=>{
   let X=x*n,Y=y*n,i=Math.floor(X),j=Math.floor(Y),a=X-i,b=Y-j
   a=a*a*(3-2*a);b=b*b*(3-2*b)
   let at=(p,q)=>v[((q%n+n)%n)*n+((p%n+n)%n)]
   return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b
  }
 }
 function canvas(w,h,draw){
  let c=document.createElement('canvas');c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  return c
 }
 function texture(c,repeat=true){
  let t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
  return t
 }
 // A grey detail map (mean near white) that the terrain colour is multiplied with.
 function detail(seed,paint){
  return canvas(256,256,(c,w,h)=>{
   let a=noise(8,seed),b=noise(32,seed+1),img=c.createImageData(w,h)
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let k=226+(a(x/w,y/h)-.5)*34+(b(x/w,y/h)-.5)*26,i=(y*w+x)*4
    img.data[i]=img.data[i+1]=img.data[i+2]=k;img.data[i+3]=255
   }
   c.putImageData(img,0,0)
   // Strokes are repeated across the edges so the tile has no seam.
   let tiled=fn=>{for(let dx of [-w,0,w])for(let dy of [-h,0,h]){c.save();c.translate(dx,dy);fn();c.restore()}}
   paint(c,(i,k)=>wildRandom(i,seed,k),tiled)
  })
 }
 const blades=(count,len,width)=>(c,r,tiled)=>{
  for(let i=0;i<count;i++){
   let x=r(i,1)*256,y=r(i,2)*256,l=len*(.5+r(i,3)),a=(r(i,4)-.5)*1.5,g=r(i,5)>.45?255:178
   tiled(()=>{c.strokeStyle='rgba('+g+','+g+','+g+',.55)';c.lineWidth=width;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x+sin(a)*l,y-cos(a)*l);c.stroke()})
  }
 }
 const specks=(count,size,light)=>(c,r,tiled)=>{
  for(let i=0;i<count;i++){
   let x=r(i,1)*256,y=r(i,2)*256,s=size*(.3+r(i,3)**3*2),g=r(i,4)>light?255:165
   tiled(()=>{c.fillStyle='rgba('+g+','+g+','+g+',.6)';c.beginPath();c.ellipse(x,y,s,s*.7,r(i,5)*3,0,7);c.fill()})
  }
 }
 const painters={
  ground_grass:()=>detail(11,blades(900,9,2)),
  ground_sand:()=>detail(23,specks(900,1.5,.55)),
  ground_frost:()=>detail(37,specks(420,2.2,.25)),
  ground_moss:()=>detail(41,specks(700,3,.45)),
  ground_rock:()=>detail(53,(c,r,tiled)=>{
   for(let i=0;i<70;i++){
    let x=r(i,1)*256,y=r(i,2)*256
    tiled(()=>{c.strokeStyle=r(i,6)>.4?'rgba(130,130,130,.5)':'rgba(255,255,255,.55)';c.lineWidth=1+r(i,7)*2;c.beginPath();c.moveTo(x,y);for(let k=0;k<3;k++){x+=(r(i*4+k,3)-.5)*55;y+=(r(i*4+k,4)-.5)*30;c.lineTo(x,y)}c.stroke()})
   }
  }),
  ground_dirt:()=>detail(61,specks(380,2.6,.5))
 }
 const dot=(stops,size=128)=>canvas(size,size,(c,w)=>{
  let g=c.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2)
  for(let [k,a] of stops)g.addColorStop(k,'rgba(255,255,255,'+a+')')
  c.fillStyle=g;c.fillRect(0,0,w,w)
 })
 function puff(seed,count,spread,flat){
  return canvas(256,256,c=>{
   for(let i=0;i<count;i++){
    let a=wildRandom(i,seed)*7,d=sqrt(wildRandom(i,seed,1))*spread,x=128+cos(a)*d*(flat?1.5:1),y=128+sin(a)*d*(flat?.45:1)
    let r=24+wildRandom(i,seed,2)*34,g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,'rgba(255,255,255,.62)');g.addColorStop(.65,'rgba(255,255,255,.3)');g.addColorStop(1,'rgba(255,255,255,0)')
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
   }
  })
 }
 Object.assign(painters,{
  fx_glow:()=>dot([[0,1],[.25,.75],[.6,.18],[1,0]]),
  fx_spark:()=>dot([[0,1],[.45,1],[1,0]],32),
  fx_smoke:()=>puff(71,26,52),
  fx_ring:()=>dot([[0,0],[.66,0],[.82,1],[1,0]]),
  cloud:()=>puff(83,60,66,true)
 })
 function load(name,done){
  let file=files.find(f=>f.slice(0,f.lastIndexOf('.'))===name)
  if(!file)return
  let img=new Image()
  img.onload=()=>done(img)
  // Pictures are packed into the page as data, so a copied file still shows them.
  img.src=typeof assetData!=='undefined'&&assetData[file]||base+file
 }
 // get(name) returns the texture at once; if a file exists it swaps in when loaded and onCustom runs.
 function get(name,onCustom){
  if(!cache.has(name)){
   let tile=name.startsWith('ground_'),t=texture(painters[name](),tile),entry={t,custom:false,wait:[]}
   cache.set(name,entry)
   load(name,img=>{t.dispose();t.image=img;t.needsUpdate=true;entry.custom=true;entry.wait.forEach(f=>f())})
  }
  let e=cache.get(name)
  if(onCustom)e.custom?onCustom():e.wait.push(onCustom)
  return e.t
 }
 return {get,load,canvas,texture}
}
