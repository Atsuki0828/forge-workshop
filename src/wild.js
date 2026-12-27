// Windward: distances in metres, forces in N, time in seconds.
const modulesWild=[
 ['タイヤ対',[3,1,0],12,'地面を走るための左右の車輪'],
 ['モーター',[1,3,1],16,'車輪を駆動。追加すると加速が向上'],
 ['パルス砲',[1,2,1],6,'近い敵を自動照準。追加で連射'],
 ['主翼対',[4,2,1],10,'左右合計 10 m²。速度で揚力が増す'],
 ['推進器',[2,3,2],14,'空中でも推力を出せるプロペラ'],
 ['装甲',[0,3,0],22,'耐久 +65。重くなると離陸しにくい'],
 ['回収磁石',[2,1,1],5,'走行中も周囲の資源を自動回収'],
 ['修理器',[2,2,2],9,'被弾しない時間に耐久を回復']
]
const lootNames=['木材','鉄鉱','結晶']
const towersWild=[[0,-78,'草原の塔'],[144,42,'琥珀の塔'],[-130,110,'霧の塔'],[-92,-226,'嵐の中枢']]
const wd=(a,b)=>hypot(a.x-b.x,a.z-b.z)
function wildRandom(x,z,n=0){
 let a=Math.imul(x,374761393)+Math.imul(z,668265263)+Math.imul(n,1442695041)
 a=Math.imul(a^a>>>13,1274126177)
 return ((a^a>>>16)>>>0)/4294967296
}
function groundWild(x,z){
 return (1.55*sin(x*.062)*cos(z*.054)+1.3*sin(z*.081+x*.024)+.6*sin(x*.14+z*.07))*clip((hypot(x,z)-9)/32,0,1)
}
// Mounting positions in the machine frame: x to the right, z to the rear. Pair parts straddle the centre line.
const slotAt=i=>[(i%3-1)*.82,(Math.floor(i/3)-2)*.73]
const pairModules=[0,3]
function wildBalance(s){
 let x=0,z=0,mass=44
 for(let [i,k] of s.slots.entries())if(k>=0){
  let [a,b]=slotAt(i),m=modulesWild[k][2]
  mass+=m;z+=b*m
  if(!pairModules.includes(k))x+=a*m
 }
 return {x:x/mass,z:z/mass}
}
function balanceName(b){
 let side=b.x>.09?'右寄り':b.x< -.09?'左寄り':'',end=b.z>.22?'後ろ寄り':b.z< -.22?'前寄り':''
 if(!side&&!end)return '重心 良好'
 return '重心 '+[side,end].filter(Boolean).join('・')+'　'+[side&&'走ると'+side.slice(0,1)+'へ流れる',end==='後ろ寄り'&&'曲がりにくい',end==='前寄り'&&'離陸に速度が必要'].filter(Boolean).join('、')
}
// Fixed obstacles: circles (r) or boxes (hx,hz), h is the height that must be cleared.
const wildSolids=[
 ...towersWild.map(([x,z])=>({x,z,r:2.5,h:10})),
 {x:-8,z:-5,hx:3.2,hz:2.45,h:4.2},
 ...[[8,-9],[15,-17],[-19,-21]].map(([x,z])=>({x,z,r:.75,h:12}))
]
function solidPush(x,z,y,radius){
 for(let o of wildSolids){
  if(y>o.h)continue
  let dx=x-o.x,dz=z-o.z
  if(o.r){
   let d=hypot(dx,dz),k=o.r+radius
   if(d<k)return {x:o.x+(d?dx/d:1)*k,z:o.z+(d?dz/d:0)*k}
  }else{
   let px=o.hx+radius-abs(dx),pz=o.hz+radius-abs(dz)
   if(px>0&&pz>0)return px<pz?{x:o.x+Math.sign(dx||1)*(o.hx+radius),z}:{x,z:o.z+Math.sign(dz||1)*(o.hz+radius)}
  }
 }
}
function wildStats(s){
 let count=modulesWild.map(()=>0),mass=44
 for(let v of s.slots)if(v>=0){count[v]++;mass+=modulesWild[v][2]}
 let [tires,motor,gun,wings,prop,armor,magnet,heal]=count
 let area=10*wings,weight=mass*9.81,drag=.52+.075*s.slots.filter(x=>x>=0).length
 let balance=wildBalance(s)
 let takeoff=area?sqrt(weight/(.6125*area*1.12))*(1+max(0,-balance.z)*.25):Infinity
 let thrust=315*prop,drive=tires?min(320*motor,weight*.85):0
 return {mass,area,drag,weight,takeoff,thrust,drive,gun,heal,magnet,tires,balance,maxHP:100+65*armor}
}
function wildScene(){
 return {version:1,x:0,z:3,y:0,a:0,v:0,vy:0,hp:100,t:0,bag:[0,0,0],slots:Array(15).fill(-1),nodes:{},kills:0,flags:[],enemies:[],shots:[],cool:0,hurt:0,dead:0,travel:0,air:0,wave:0,flight:false,mark:null,cruise:false,auto:false,found:0}
}
function installWild(s,slot,k){
 if(slot<0||slot>=15||!Number.isInteger(slot)||k< -1||k>=modulesWild.length)throw Error('位置を選択してください')
 let old=s.slots[slot],cost=modulesWild[k]?.[1]||O,refund=modulesWild[old]?.[1]||O
 let bag=s.bag.map((n,i)=>n+refund[i]-cost[i])
 if(bag.some(v=>v<0))throw Error('不足  '+bag.map((n,i)=>n<0?lootNames[i]+' ×'+(-n):'').filter(Boolean).join('  '))
 let before=wildStats(s)
 s.bag=bag;s.slots[slot]=k
 let after=wildStats(s)
 s.hp=clip(s.hp+after.maxHP-before.maxHP,1,after.maxHP)
 if(!after.area)s.flight=false
}
function wildPickups(s,radius=62){
 let list=[]
 function add(x,z,type,amount,id){
  if((s.nodes[id]||0)>s.t||hypot(x-s.x,z-s.z)>radius)return
  list.push({x,z,type,amount,id,y:groundWild(x,z)})
 }
 add(-2,0,0,6,'a');add(2,-2,1,6,'b');add(0,-5,2,3,'c')
 for(let i=Math.floor((s.x-radius)/13);i<=Math.floor((s.x+radius)/13);i++)
 for(let j=Math.floor((s.z-radius)/13);j<=Math.floor((s.z+radius)/13);j++){
  let x=(i+.16+.68*wildRandom(i,j))*13,z=(j+.16+.68*wildRandom(i,j,1))*13
  if(hypot(x,z)<12)continue
  let type=Math.floor(wildRandom(i,j,2)*3)
  add(x,z,type,type===2?2:4,i+','+j)
 }
 return list
}
// Sky circuit is optional. Its beacons are aligned with the incoming leg.
const skyPath=[[0,-125],[0,-202],[0,-289],[37,-386],[115,-463],[214,-508],[322,-508],[432,-466]]
function skyRing(i){
 let [x,z]=skyPath[i],[u,v]=skyPath[i-1]||[0,0],d=hypot(x-u,z-v)
 return {x,z,y:groundWild(x,z)+27,nx:(x-u)/d,nz:(z-v)/d,name:'空の輪 '+(i+1)+'/'+skyPath.length}
}
function skyPass(s,oldX,oldZ,event){
 let r=skyRing(s.race.index)
 let side=(x,z)=>(x-r.x)*r.nx+(z-r.z)*r.nz
 let d=side(s.x,s.z),last=side(oldX,oldZ)
 if(last*d>0||last===d||s.y<1)return
 let k=d/(d-last)
 if(hypot(s.x+(oldX-s.x)*k-r.x,s.z+(oldZ-s.z)*k-r.z,groundWild(s.x,s.z)+s.y+1-r.y)>9)return
 s.bag[2]+=2
 if(++s.race.index===skyPath.length){
  let elapsed=s.t-s.race.start
  s.record=min(s.record||Infinity,elapsed)
  s.race=null
  event('完走 '+elapsed.toFixed(1)+' 秒   ベスト '+s.record.toFixed(1)+' 秒','loot')
 }else event('通過！ 結晶 +2','loot')
}
function wildTarget(s){
 if(s.race)return skyRing(s.race.index)
 let i=s.flags.length
 return s.mark|| (i<4?{x:towersWild[i][0],z:towersWild[i][1],name:towersWild[i][2]}:{x:0,z:0,name:'工房'})
}
function wildGoal(s){
 if(s.race)return '金の輪をくぐろう   '+(s.t-s.race.start).toFixed(1)+' 秒' 
 let m=wildStats(s)
 if(s.flags.length===4)return '全域解放   自由に探索・改造しよう'
 if(!m.drive&&!m.thrust){
  let k=!m.tires?0:1,need=modulesWild[k][1].findIndex((v,i)=>s.bag[i]<v)
  return need>=0?'近くの'+lootNames[need]+'を集めよう':'「組立」で'+modulesWild[k][0]+'を取り付けよう'
 }
 if(!m.gun){
  let need=modulesWild[2][1].findIndex((v,i)=>s.bag[i]<v)
  return need<0?'「組立」でパルス砲を追加しよう':'砲の材料に'+lootNames[need]+'を集めよう'
 }
 if(s.mark)return s.mark.name+'に向かおう'
 if(s.flight&&s.y<1)return '前進で加速。離陸目安 '+Math.ceil(m.takeoff*3.6)+' km/h'
 if(s.auto&&!s.kills)return '自動射撃中。塔の赤い警備機に近づこう'
 if(!s.kills)return '赤い警備機に近づき、攻撃を長押し'
 return towersWild[s.flags.length][2]+'の周りの敵を倒して塔に近づこう'
}
function wildStep(s,key,dt,event=()=>{}){
 let m=wildStats(s),ride=m.drive||m.thrust
 s.t+=dt;s.hurt=max(0,s.hurt-dt);s.cool=max(0,s.cool-dt)
 if(s.dead>0){
  s.dead=max(0,s.dead-dt)
  if(!s.dead){s.hp=m.maxHP;s.x=0;s.z=3;s.a=0;s.v=s.y=s.vy=0;s.flight=false;s.shots=[];s.enemies=s.enemies.filter(e=>e.guard!==undefined);event('工房で修復完了。資源と機体はそのまま')}
  return
 }
 let base=groundWild(s.x,s.z),grounded=s.y<.02
 let gas=clip((key.up||0)-(key.down||0),-1,1)
 let turn=(key.right||0)-(key.left||0)
 if(turn||gas)s.cruise=false
 if(s.cruise){
  let q=wildTarget(s),d=wd(q,s),a=Math.atan2(q.x-s.x,s.z-q.z)-s.a
  a=Math.atan2(sin(a),cos(a))
  if(d<48)s.flight=false
  if(d<5){s.cruise=false;s.v=0}
  else{
   turn=clip(a*2,-1,1)
   let target=abs(a)>.55?0:min(s.flight?24:13,(d-3)*.76)
   gas=ride?clip((target-s.v)*.65,-1,1):target>0?1:0
   // Steer around anything solid just ahead, keeping some way on so the turn carries the machine past it.
   for(let look of abs(a)<1.3?[3,6,10]:[]){
    let x=s.x+sin(s.a)*look,z=s.z-cos(s.a)*look,p=solidPush(x,z,s.y,1.6)
    if(p&&hypot(x-q.x,z-q.z)>5){turn=(p.x-x)*cos(s.a)+(p.z-z)*sin(s.a)>=0?1:-1;gas=s.v<5?1:0;break}
   }
  }
 }
 s.bank=(s.bank||0)+(turn-(s.bank||0))*min(1,dt*6)
 s.a+=turn*dt*(ride?1.95/(1+abs(s.v)*.034)/(1+max(0,m.balance.z)*.6):2.95)
 if(ride)s.a+=m.balance.x*.22*clip(s.v/8,-1,1)*dt
 let fx=sin(s.a),fz=-cos(s.a)
 if(!ride)s.v=gas*5.6
 else{
  let q=.6125*s.v*s.v,cl=s.flight?1.12:.08
  let drag=q*(m.drag+.055*cl*cl*m.area)
  let slope=groundWild(s.x+fx,s.z+fz)-base
  let force=gas*(m.thrust+(grounded?m.drive:0))-(grounded&&gas?m.weight*slope:0)
  s.v+=dt*force/m.mass
  let brake=grounded?(gas===0?2.4:.18):0
  s.v=Math.sign(s.v)*max(0,abs(s.v)-dt*(drag/m.mass+brake))
  s.v=clip(s.v,-8,46)
 }
 let lift=s.v>0?.6125*s.v**2*m.area*(s.flight?1.12:.08):0
 // Automatic pitch trim limits climb and helps novice pilots level out.
 let acc=(min(lift,m.weight*1.65)-m.weight)/m.mass
 s.alt=clip((s.alt??24)+((key.rise||0)-(key.sink||0))*14*dt,3,70)
 s.vy+=dt*(acc-s.vy*.9-max(0,s.y-s.alt)*2)
 let oldX=s.x,oldZ=s.z
 s.x+=fx*s.v*dt;s.z+=fz*s.v*dt;s.travel+=abs(s.v)*dt
 s.y=max(0,base+s.y+s.vy*dt-groundWild(s.x,s.z))
 let pushed=solidPush(s.x,s.z,s.y,ride?1.5:.45)
 if(pushed){
  if(abs(s.v)>7){event('','bump');s.v*=-.18}else s.v*=.6
  s.x=pushed.x;s.z=pushed.z
 }
 if(!s.y)s.vy=0
 if(s.y>1)s.air+=dt
 if(s.race)skyPass(s,oldX,oldZ,event)
 if(s.mark&&wd(s,s.mark)<5)s.mark=null
 if(s.hurt<=0)s.hp=min(m.maxHP,s.hp+dt*(hypot(s.x,s.z)<10?24:1+4*m.heal))
 if(s.t>=s.wave){
  s.wave=s.t+.25
  for(let id in s.nodes)if(s.nodes[id]<=s.t)delete s.nodes[id]
  if(s.y<3&&(s.travel>.1||m.magnet)){
   for(let n of wildPickups(s,5+m.magnet*3)){
    s.nodes[n.id]=s.t+80;s.bag[n.type]+=n.amount;s.found++
    event(lootNames[n.type]+' +'+n.amount,'loot',n)
   }
  }
  let i=s.flags.length
  if(i<4&&!(s.spawned>i)){
   let [x,z]=towersWild[i]
   for(let k=0;k<2+i;k++){
    let boss=i===3&&k===0,hp=boss?270:36+9*i
    s.enemies.push({x:x+sin(k*2.4)*10,z:z+cos(k*2.4)*10,hp,max:hp,guard:i,boss,cd:1+k*.2,y:2})
   }
   s.spawned=i+1
  }
  s.enemies=s.enemies.filter(e=>e.guard!==undefined||wd(e,s)<100)
  if(hypot(s.x,s.z)>30&&s.t>=(s.patrol||0)&&s.enemies.every(e=>wd(e,s)>36)){
   s.patrol=s.t+18
   s.enemies.push({x:s.x+fx*24,z:s.z+fz*24,hp:32,max:32,y:2,cd:2})
  }
 }
 let near=Infinity,aim=null
 const height=groundWild(s.x,s.z)+s.y+1.1
 function launch(a,b,player){
  let y=player?height:a.y+groundWild(a.x,a.z),ty=player?b.y+groundWild(b.x,b.z):height
  let x=b.x-a.x,z=b.z-a.z,d=max(.1,hypot(x,z,ty-y)),k=(player?66:14)/d
  s.shots.push({x:a.x,z:a.z,y,vx:x*k,vz:z*k,vy:(ty-y)*k,life:player?.68:3,player,damage:player?12:a.boss?14:7})
  if(player)event('','fire')
 }
 for(let e of s.enemies){
  let d=wd(e,s),dy=height-groundWild(e.x,e.z)
  let range=hypot(d,dy-e.y)
  if(range<near){near=range;aim=e}
  if(d>36||hypot(s.x,s.z)<14)continue
  e.y+=clip(dy-e.y,-2*dt,2*dt);e.y=max(1.7,e.y)
  let speed=clip(d-9,-2,4)*dt/max(.1,d)
  e.x+=(s.x-e.x)*speed;e.z+=(s.z-e.z)*speed
  e.cd-=dt
  if(e.cd<=0&&range<26){launch(e,s,false);e.cd=e.boss?.9:2.4}
 }
 if((s.auto||key.fire)&&s.cool<=0){
  let powered=m.gun>0
  if(aim&&near<(powered?38:17)){
   launch(s,aim,true);s.cool=powered?.31/(1+.6*(m.gun-1)):.8
  }else if(key.fire){
   launch(s,{x:s.x+fx*20,z:s.z+fz*20,y:s.y+1.1},true);s.cool=.38
  }
 }
 for(let b of s.shots){
  b.life-=dt;b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt
  if(b.player){
   for(let e of s.enemies)if(e.hp>0&&hypot(wd(e,b),e.y+groundWild(e.x,e.z)-b.y)<(e.boss?2.4:1.35)){
    e.hp-=b.damage;b.life=0;e.flash=.12
    if(e.hp<=0){
     s.kills++;s.bag[1]+=2;s.bag[2]++;event('撃破  鉄鉱 +2   結晶 +1','kill',e)
    }
    break
   }
  }else if(hypot(wd(b,s),b.y-height)<1.18){
   b.life=0;s.hurt=4;s.hp-=b.damage;event('','hit')
  }
  if(b.y<groundWild(b.x,b.z))b.life=0
 }
 s.shots=s.shots.filter(b=>b.life>0)
 s.enemies=s.enemies.filter(e=>e.hp>0)
 for(let e of s.enemies)e.flash=max(0,(e.flash||0)-dt)
 let i=s.flags.length
 if(i<4&&s.spawned>i&&s.y<4&&hypot(s.x-towersWild[i][0],s.z-towersWild[i][1])<12&&!s.enemies.some(e=>e.guard===i)){
  s.cruise=false;s.flags.push(i);s.hp=m.maxHP;s.bag=s.bag.map(x=>x+5);s.mark=null
  event(i===3?'嵐の中枢を停止！  全域解放':towersWild[i][2]+' 解放  全資源 +5','win')
 }
 if(s.hp<=0){s.cruise=false;s.race=null;s.dead=2;s.hp=0;event('機体損傷   工房に帰還中')}
}
