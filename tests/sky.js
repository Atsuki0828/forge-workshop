let s=wildScene()
s.bag=[50,50,50]
for(let i=0;i<5;i++)installWild(s,i,i)
s.race={index:0,start:0};s.flight=true
for(let i=0;i<3600&&s.race;i++){
 let r=wildTarget(s),a=Math.atan2(r.x-s.x,s.z-r.z)-s.a
 wildStep(s,{up:1,right:clip(a*4,-1,1)},1/60)
}
console.log('Sky circuit',s.record,s.race,s.x,s.z,s.y)
assert.ok(s.record>10&&s.record<60)
