// Specific enthalpy relative to 20 °C. The isothermal phase interval stores
// energy as a liquid fraction, so hitting the solidus alone cannot melt a part.
function enthalpy(p,i){
 const m=materials[p.mat]
 return m.cp*(p.T[i]-20)+(p.liquid?.[i]||0)*1000*(m.latent||0)
}
function setEnthalpy(p,i,H){
 const m=materials[p.mat],L=1000*m.latent,threshold=m.cp*(m.mp-20)
 if(!p.liquid)p.liquid=Array(p.T.length).fill(0)
 const liquid=L?clip((H-threshold)/L,0,1):0
 p.liquid[i]=liquid
 p.T[i]=liquid>0&&liquid<1?m.mp:20+(H-liquid*L)/m.cp
}
function storedHeat(p){
 let energy=0
 for(let i=0;i<p.T.length;i++)energy+=enthalpy(p,i)
 return energy*stats(p).mass/p.T.length
}
function addHeat(p,i,joules){
 setEnthalpy(p,i,enthalpy(p,i)+joules*p.T.length/stats(p).mass)
}
function heat(p,target,from=0,to=p.T.length-1){
 let m=materials[p.mat],initial=storedHeat(p)
 for(let i=from;i<=to;i++){
  let E=m.cp*(target-20)+(m.mp&&target>=m.mp?m.latent*1000:0)
  if(E>enthalpy(p,i))setEnthalpy(p,i,E)
  if(p.mat===1&&target>=800)p.hard[i]=m.H
 }
 p.lastHeat=storedHeat(p)-initial
 return p.lastHeat
}
function thermal(p,dt,air=10){
 let b=stats(p),m=materials[p.mat],s=b.size,n=p.T.length
 if(!b.V||dt<=0)return
 let A=2*(s[0]*s[1]+s[1]*s[2]+s[0]*s[2])*1e-6
 let dx=max(1e-4,s[0]*.001/n),K=m.k/(m.rho*dx*dx),H=air*A/b.mass
 if(!p.liquid?.some(x=>x>0)&&(!m.mp||max(...p.T)<m.mp)){
  diffuse(p.T,m.k/(m.rho*m.cp),dx,dt)
  let decay=exp(-H*dt/m.cp)
  for(let i=0;i<n;i++)p.T[i]=20+(p.T[i]-20)*decay
  return
 }
 let steps=max(1,Math.ceil((2*K+H)*dt/(.96*m.cp))),step=dt/steps
 let E=new Float64Array(n)
 for(let j=0;j<steps;j++){
  for(let i=0;i<n;i++){
   let t=p.T[i]
   E[i]=enthalpy(p,i)+step*(K*((p.T[i-1]??t)+(p.T[i+1]??t)-2*t)-H*(t-20))
  }
  for(let i=0;i<n;i++)setEnthalpy(p,i,E[i])
 }
}
function nearestThermalCell(p,anchor){
 let s=stats(p),x=rot(sub(anchor,p.pos),-p.a)[0]
 return clip(Math.floor((x-s.lo[0])/s.size[0]*p.T.length),0,p.T.length-1)
}
function exchange(w,j,dt){
 if(j.broken||!j.anchor||!j.Jmm||!j.depth)return 0
 let a=w.parts[j.a],b=w.parts[j.b],i=nearestThermalCell(a,j.anchor),k=nearestThermalCell(b,j.anchor)
 let delta=a.T[i]-b.T[k]
 if(!delta)return 0
 let ma=materials[a.mat],mb=materials[b.mat],sa=stats(a),sb=stats(b)
 let Ca=sa.mass*ma.cp/a.T.length,Cb=sb.mass*mb.cp/b.T.length
 let C=1/(1/Ca+1/Cb)
 const area=j.length*j.depth*1e-6
 let conductance=area/(.0005*(sa.size[0]/a.T.length/ma.k+sb.size[0]/b.T.length/mb.k))
 let Q=C*delta*(-Math.expm1(-conductance*dt/C))
 addHeat(a,i,-Q);addHeat(b,k,Q)
 return Q
}
function thermalWorld(w,dt,air=10){
 for(let p of w.parts)if(max(...p.T)>20.001){
  if(air>0)oxidize(p,dt)
  thermal(p,dt,air)
  if(air>0)radiation(p,dt)
 }
 for(let j of w.links)exchange(w,j,dt)
}

// Turkdogan, Fundamentals of Steelmaking, Eqs. 2.37–2.40.
// State is the square of the adherent oxide thickness in square micrometres.
function oxidize(p,dt){
 if(p.mat>1||dt<=0)return
 p.oxide2??=Array(p.T.length).fill(0)
 for(let i=0;i<p.T.length;i++){
  let t=p.T[i]
  if(t>=600&&t<=1300)p.oxide2[i]+=dt*1e8*10**(.9777-8868/(t+273.15))/1.877
 }
}
function radiation(p,dt){
 if(p.mat>1)return
 let s=stats(p),[x,y,z]=s.size,area=2*(x*y+x*z+y*z)*1e-6
 const k=5.670374419e-8*.54*area/s.mass
 for(let i=0;i<p.T.length;i++){
  let H=enthalpy(p,i),T=p.T[i]+273.15
  if(H>0)setEnthalpy(p,i,max(0,H-k*dt*(T**4-293.15**4)))
 }
}
