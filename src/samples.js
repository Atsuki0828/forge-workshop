// Ready-made designs a player can build, ride and take apart. Each one is driven or flown in tests/machines.cjs.
// A part is [piece, position, rotation, parent index, contact point].
function assemble(list,at=O){
 let P=[],L=[]
 list.forEach(([q,p,r,parent,c],i)=>{P.push(movePiece({...q},r||qId,p));if(parent!==undefined)L.push({a:parent,b:i,p:c})})
 return makeBody(P,L,at,qId)
}
const rawPart=(m,f)=>({m,f}),devPart=(m,o={})=>({...makeDevice(m),...o})
const wheelOf=(r=.36,w=.14)=>rawPart(0,prism(16,r,r,w))
const stoneOf=(a,b,c)=>rawPart(1,moveFaces(lumpFaces(5,13,.74),v=>[v[0]*a,v[1]*b,v[2]*c]))
const sideways=x=>qAxis(Z,x*PI/2)
const sampleList=[
 {name:'石斧',note:'木を切る基本の道具',make:()=>[[rawPart(0,prism(6,.026,.022,.9)),O],[stoneOf(.12,.085,.05),[.04,.4,0],qId,0,[0,.4,0]]]},
 {name:'石のハンマー',note:'石や鉱石を割る',make:()=>[[rawPart(0,prism(6,.028,.026,.85)),O],[rawPart(1,block(.2,.11,.11)),[0,.4,0],qId,0,[0,.37,0]]]},
 {name:'いかだ',note:'水に浮く。上に乗せて使う',make:()=>{let L=[[rawPart(0,block(1.5,.1,.16,1)),O]];for(let i=0;i<5;i++)L.push([rawPart(0,prism(8,.13,.13,2.2)),[-.6+i*.3,-.17,0],qAxis(X,PI/2),0,[-.6+i*.3,-.05,0]]);L.push([devPart(SEAT),[0,.26,0],qId,0,[0,.05,0]]);return L}},
 {name:'鉄の小舟',note:'水辺で作って操縦席で漕ぐ',make:()=>{
  // Five plates, a dry cockpit and a seat. No special flotation flags.
  let w=2,d=3,h=.62,t=.012,L=[[rawPart(4,block(w,t,d)),O]]
  for(let a of [-1,1]){
   let x=a*(w-t)/2,z=a*(d-t)/2
   L.push([rawPart(4,block(t,h,d)),[x,(t+h)/2,0],qId,0,[x,t/2,0]])
   L.push([rawPart(4,block(w-2*t,h,t)),[0,(t+h)/2,z],qId,0,[0,t/2,z]])
  }
  L.push([devPart(SEAT),[0,t/2+.21,.12],qId,0,[0,t/2,.12]])
  return L}},
 {name:'熱エンジン車',note:'エンジンを火で熱してから乗る',make:()=>{
  let L=[[rawPart(0,block(.9,.1,1.8,1)),O],[devPart(SEAT),[0,.26,.1],qId,0,[0,.05,.1]]]
  for(let sx of [-1,1])for(let sz of [-1,1]){let e=sz>0,k=L.length;L.push([devPart(e?ENGINE:BEARING),[sx*(e?.6:.49),-.1,sz*.7],sideways(sx),0,[sx*.45,-.03,sz*.7]]);L.push([wheelOf(.34),[sx*(e?.84:.61),-.1,sz*.7],qAxis(Z,PI/2),k,[sx*(e?.75:.525),-.1,sz*.7]])}
  return L}},
 {name:'電気自動車',note:'太陽電池で充電しながら走る',make:()=>{
  let L=[[rawPart(0,block(1,.1,2,1)),O],[rawPart(4,block(.05,.05,1.9)),[0,-.07,0],qId,0,[0,-.05,0]],[devPart(SEAT),[0,.26,.1],qId,0,[0,.05,.1]],[devPart(BATTERY),[0,-.21,0],qId,1,[0,-.095,0]],[rawPart(4,block(.05,.62,.05)),[0,.3,.98],qId,1,[0,-.02,.95]],[devPart(SOLAR),[0,.635,.98],qId,4,[0,.61,.98]]]
  for(let sx of [-1,1])for(let sz of [-1,1]){let k=L.length;L.push([rawPart(4,block(.5,.05,.06)),[sx*.27,-.12,sz*.75],qId,1,[sx*.02,-.095,sz*.75]]);L.push([devPart(MOTOR),[sx*.62,-.12,sz*.75],sideways(sx),k,[sx*.52,-.12,sz*.75]]);L.push([wheelOf(),[sx*.8,-.12,sz*.75],qAxis(Z,PI/2),k+1,[sx*.72,-.12,sz*.75]])}
  return L}},
 {name:'プロペラ飛行機',note:'前に倒して加速し「上昇」で離陸',make:()=>{
  let L=[[rawPart(0,block(.2,.22,3,1)),O],[rawPart(0,block(5,.035,.9,1)),[0,.13,-.25],qAxis(X,.05),0,[0,.12,-.25]],[rawPart(0,block(1.7,.03,.5,1)),[0,.13,1.35],qId,0,[0,.12,1.35]],[rawPart(0,block(.03,.7,.5,1)),[0,.45,1.35],qId,2,[0,.14,1.35]],[devPart(SEAT),[0,.36,.35],qId,0,[0,.12,.35]],[devPart(BATTERY),[0,0,-1.6],qAxis(X,PI/2),0,[0,0,-1.5]],[devPart(MOTOR),[0,0,-1.82],qAxis(X,PI/2),5,[0,0,-1.72]],[rawPart(0,prism(8,.07,.07,.08)),[0,0,-1.96],qAxis(X,PI/2),6,[0,0,-1.92]]]
  for(let k of [-1,1])L.push([rawPart(0,block(.6,.02,.24,1)),[k*.33,0,-1.96],qAxis(X,k*(PI/2+.5)),7,[k*.06,0,-1.96]])
  for(let [x,z,d] of [[-.6,-.7,0],[.6,-.7,0],[0,1.3,.3]]){let k=L.length,s=x<0?-1:1;L.push([rawPart(0,block(.06,.5-d,.06,1)),[x*.4,-.34+d/2,z],qId,0,[x*.2,-.1,z]]);L.push([devPart(BEARING),[x*.4+s*.065,-.55+d,z],sideways(s),k,[x*.4+s*.03,-.55+d,z]]);L.push([wheelOf(.17,.08),[x*.4+s*.14,-.55+d,z],qAxis(Z,PI/2),k+1,[x*.4+s*.1,-.55+d,z]])}
  return L}},
 {name:'ロケット台',note:'「上昇」で宇宙まで飛ぶ',make:()=>[[rawPart(0,block(.9,.12,.9,1)),O],[devPart(SEAT),[0,.27,0],qId,0,[0,.06,0]],[devPart(ROCKET),[-.3,-.46,0],qId,0,[-.3,-.06,0]],[devPart(ROCKET),[.3,-.46,0],qId,0,[.3,-.06,0]]]},
 {name:'風力発電機',note:'強い所へ置くと電気がたまる',skip:true,make:()=>[]}
].filter(s=>!s.skip)
// The same shape as a registered blueprint.
function sampleBook(){return sampleList.map(s=>{let b=assemble(s.make());return {name:s.name,note:s.note,s:packBody(b),need:recipe(b),mass:b.mass,parts:b.pieces.length,grip:[0,0,0],sample:true}})}
