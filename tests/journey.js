let s=wildScene(),events=[]
function runFor(seconds,keys={},until=()=>false){
 for(let t=0;t<seconds*60&&!until();t++)wildStep(s,keys,1/60,(msg,k)=>{if(k==='win'||s.dead)events.push(msg)})
}
s.cruise=true
runFor(1,{up:1})
assert.equal(s.cruise,false)
;[7,10,4].forEach((slot,k)=>installWild(s,slot,k))
s.auto=true
for(let i=0;i<4;i++){
 s.cruise=true
 runFor(65,{},()=>s.flags.length>i)
 console.log('Tower',i+1,Math.round(s.t),Math.round(s.travel),s.kills,s.hp,s.x,s.z)
 assert.equal(s.flags.length,i+1)
 if(i===0){installWild(s,6,3);installWild(s,8,4);s.flight=true}
 if(i===1){installWild(s,1,2);installWild(s,3,5)}
 if(i===2)installWild(s,9,2)
}
assert.ok(s.air>0&&s.kills>=14)
assert.equal(events.length,4)
runFor(2,{up:1})
assert.equal(s.flags.length,4)
console.log('Guided journey, flight, all towers and postgame passed')
