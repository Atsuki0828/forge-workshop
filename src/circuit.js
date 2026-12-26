// AVR registers r16..r31. Loop body is re-entered at each sampling instant.
const ports={radio:16,adc:20,uart:24,i2c:25,spi:26,read:0}
function compile(code){
 const rom=[],vars=new Map()
 const emit=(ins,d,r)=>rom.push(ins|(d<<4)|(r&15)|((r&16)<<5))
 function expr(str,d){
  let pair=str.replace(/\s/g,'').match(/^(.+?)([+\-&|^])([^+\-&|^]+)$/)
  if(d>=32)throw Error('レジスタ不足')
  if(pair){
   expr(pair[1],d);expr(pair[3],d+1)
   emit({'+':0x0c00,'-':0x1800,'&':0x2000,'|':0x2800,'^':0x2400}[pair[2]],d,d+1)
   return
  }
  str=str.trim()
  if(vars.has(str)){emit(0x2c00,d,vars.get(str));return}
  let m=str.match(/^(radio|adc|uart|i2c|spi|read)\((\d+)\)$/)
  if(m){
   let a=ports[m[1]]+Number(m[2])
   if(a>63)throw Error('入力ポート範囲外')
   rom.push(0xb000|(d<<4)|((a&48)<<5)|(a&15));return
  }
  let k=Number(str)
  if(!/^\d+$/.test(str)||k>255)throw Error('値または式を確認 '+str)
  rom.push(0xe000|((d-16)<<4)|((k&240)<<4)|(k&15))
 }
 for(let row of code.replace(/\/\/[^\n]*/g,'').split(/[;\n]/)){
  row=row.trim();if(!row)continue
  let m=row.match(/^(?:let )?(\w+)\s*=\s*(.*)$/)
  if(m){
   // Evaluate assignments above all live variables before committing the result.
   let scratch=16+vars.size
   expr(m[2],scratch)
   if(vars.has(m[1]))emit(0x2c00,vars.get(m[1]),scratch)
   else vars.set(m[1],scratch)
   continue
  }
  let guard=row.match(/^if\s*\((.+?)\s*(>=|<=|==|!=|<|>)\s*(.+?)\)\s*(\w+\(.*)$/)
  if(guard)row=guard[4]
  m=row.match(/^(pwm|servo|gpio|uart|i2c|spi|radio)\(\s*(\d+)\s*,\s*(.+)\)$/)
  if(!m)throw Error('命令エラー '+row)
  let a=(ports[m[1]]||0)+Number(m[2]),d=16+vars.size
  if(a>63)throw Error('出力ポート範囲外')
  let jump
  if(guard){
   let op=guard[2],swap=op==='>'||op==='<='
   expr(guard[swap?3:1],d);expr(guard[swap?1:3],d+1)
   emit(0x1400,d,d+1)
   jump=rom.length
   rom.push({'<':0xf400,'>':0xf400,'>=':0xf000,'<=':0xf000,'==':0xf401,'!=':0xf001}[op])
  }
  expr(m[3],d)
  rom.push(0xb800|(d<<4)|((a&48)<<5)|(a&15))
  if(guard)rom[jump]|=(rom.length-jump-1)<<3
 }
 if(rom.length>2047)throw Error('プログラムが長すぎます')
 rom.push(0xc000|((-rom.length-1)&4095))
 return rom
}
function cpu(rom,io,inputs=io){
 let r=new Uint8Array(32),flags=0
 for(let pc=0;pc<rom.length;pc++){
  let w=rom[pc],d=(w>>4)&31,s=(w&15)|((w>>5)&16),a=(w&15)|((w>>5)&48)
  if((w&0xf000)===0xe000)r[d|16]=(w&15)|((w>>4)&240)
  else if((w&0xf800)===0xb800)io[a]=r[d]
  else if((w&0xf800)===0xb000)r[d]=inputs[a]||0
  else if((w&0xf000)===0xc000){if(pc+1+((w<<20)>>20)!==0)throw Error('RJMP');break}
  else if((w&0xf800)===0xf000){
   if(!!(flags&(1<<(w&7)))!==!!(w&1024))pc+=(w>>3)&127
  }
  else switch(w&0xfc00){
   case 0x1400:flags=(r[d]<r[s]?1:0)|(r[d]===r[s]?2:0);break
   case 0x0c00:r[d]+=r[s];break
   case 0x1800:r[d]-=r[s];break
   case 0x2000:r[d]&=r[s];break
   case 0x2400:r[d]^=r[s];break
   case 0x2800:r[d]|=r[s];break
   case 0x2c00:r[d]=r[s];break
   default:throw Error('opcode')
  }
 }
 return io
}
function linear(A){
 const n=A.length
 for(let i=0;i<n;i++){
  let j=i
  for(let k=i+1;k<n;k++)if(abs(A[k][i])>abs(A[j][i]))j=k
  let p=A[j];A[j]=A[i];A[i]=p
  for(let k=i+1;k<n;k++){
   let row=A[k],scale=row[i]/p[i]
   if(!scale)continue
   for(let l=i;l<=n;l++)row[l]-=p[l]*scale
  }
 }
 let x=new Float64Array(n)
 for(let i=n-1;i>=0;i--){
  let v=A[i][n]
  for(let j=i+1;j<n;j++)v-=A[i][j]*x[j]
  x[i]=v/A[i][i]
 }
 return x
}
const devices={
 '電池':[5,'V'], 'スイッチ':[1,'1=閉'], '抵抗':[220,'Ω'], LED:[2,'Vf'], 'コンデンサ':[100,'µF'], 'コイル':[50,'mH'], 'ダイオード':[.7,'Vf'], 'NPN':[100,'β'], 'モーター':[4,'Ω'], 'サーボ':[180,'°'], 'AVR':[5,'V'], '無線':[1,'ch'], 'カメラ':[128,'px'], '液晶':[2000,'kbps'], '温度計':[10,'mV/°C'], '回転計':[10,'mV/(rad/s)'], '導線':[.02,'Ω'], GPIO:[5,'V'],UART:[9600,'baud'],I2C:[100,'kHz'],SPI:[1000,'kHz']
}
function component(type,a=1,b=0,c=0,value=devices[type][0]){
 return {type,a,b,c,value,T:20,I:0,U:0,burn:false,angle:0,omega:0}
}
function circuit(parts,dt,io=[],sense={},maxIterations=16){
 const nodes=[...new Set(parts.flatMap(p=>[p.a,p.b,...(p.type==='NPN'?[p.c]:[])]))].filter(n=>n!==0)
 const n=nodes.length,idx=Object.fromEntries(nodes.map((v,i)=>[v,i]))
 let V=[0],edges,nonlinear=parts.some(p=>['LED','ダイオード','NPN'].includes(p.type))
 let converged=false
 for(let iteration=0;iteration<maxIterations;iteration++){
  let A=Array.from({length:n},(_,i)=>{let row=new Float64Array(n+1);row[i]=1e-10;return row})
  edges=[]
  function stamp(a,b,g,i,p){
   let x=idx[a],y=idx[b]
   if(a){A[x][x]+=g;A[x][n]-=i;if(b)A[x][y]-=g}
   if(b){A[y][y]+=g;A[y][n]+=i;if(a)A[y][x]-=g}
   if(p)edges.push({p,g,i})
  }
  for(let p of parts){
   let {a,b,c,value:k,type}=p,R=max(k,1e-6),g=0,i=0
   let u=(V[a]||0)-(V[b]||0),gm=0
   if(!p.burn)switch(type){
    case '電池':g=4;i=-k*g;break
    case 'スイッチ':g=k?20:0;break
    case '抵抗':case '導線':g=1/R;break
    case 'コンデンサ':g=k*1e-6/dt;i=-g*p.U;break
    case 'コイル':g=dt/(R*.001);i=p.I;break
    case 'LED':case 'ダイオード':if(u>k){g=type==='LED'?.1:1;i=-k*g}break
    case 'NPN':{
     let vbe=(V[c]||0)-(V[b]||0)
     if(vbe>.65){
      stamp(c,b,.01,-.0065)
      let Ic=k*(vbe-.65)*.01
      if(u<.2*Ic)g=5
      else{
       // VCCS derivative in the collector and emitter KCL rows.
       gm=k*.01;i=-gm*.65
       if(a){if(c)A[idx[a]][idx[c]]+=gm;if(b)A[idx[a]][idx[b]]-=gm}
       if(b){if(c)A[idx[b]][idx[c]]-=gm;A[idx[b]][idx[b]]+=gm}
      }
     }break
    }
    case 'GPIO':g=1/25;i=-g*k*(io[c]?1:0);break
    case 'モーター':{
     let duty=c?(io[c]||0)/255:1
     g=duty*duty/R;i=-.03*p.omega*duty/R;break
    }
    case '温度計':case '回転計':g=.01;i=-g*k*.001*(type==='温度計'?sense.T||0:sense.omega||0);break
    case 'サーボ':g=.02;break
    default:g=.005
   }
   stamp(a,b,g,i,p)
   if(gm)edges.at(-1).gm=gm
  }
  let r=linear(A),diff=0
  nodes.forEach((v,i)=>{diff=max(diff,abs((V[v]||0)-r[i]));V[v]=r[i]})
  if(!Number.isFinite(diff))break
  if(!nonlinear||diff<1e-7){converged=true;break}
 }
 if(!converged)throw Error('回路が収束しません。配線と素子の値を確認してください')
 for(let {p,g,i,gm} of edges){
  p.U=V[p.a]-V[p.b];p.I=g*p.U+i+(gm?gm*(V[p.c]-V[p.b]):0)
  let P=max(0,p.U*p.I)
  if(p.type==='モーター'){
   let d=p.c?(io[p.c]||0)/255:1
   p.tau=p.burn?0:torque(p.U*d,p.omega,max(.01,p.value),.03)
   P=(p.tau/.03)**2*p.value
  }
  if(p.type==='サーボ'&&p.U>3&&!p.burn){
   let target=((io[p.c]??128)/255-.5)*p.value
   p.angle+=clip(target-p.angle,-500*dt,500*dt)
  }
  if(p.type==='NPN'&&!p.burn){
   let Vbe=V[p.c]-V[p.b]
   p.Ib=max(0,(Vbe-.65)*.01)
   P+=p.Ib*Vbe
  }
  if(p.type==='電池')P=p.I*p.I*.25
  let led=p.type==='LED',Rth=led?500:200,C=led?.002:.1
  if(!['コイル','コンデンサ','温度計','回転計'].includes(p.type)){
   p.T+=(P-(p.T-20)/Rth)*dt/C
   if(led&&p.I>.001&&p.I<.03)p.lit=true
   if(led&&p.lit&&abs(p.I)<1e-6&&parts.some(e=>e.type==='スイッチ'&&!e.value))p.sawOpen=true
   if(led&&p.I>=.03)p.overcurrent=true
   if(p.T>150)p.burn=true
  }
 }
 return V
}
// Virtual breakout modules. Master writes TX latch, RX receives the module's ADC sample.
function busTick(w,dt){
 for(let p of w.elec){
  let port={UART:24,I2C:25,SPI:26}[p.type]
  if(port===undefined||!live(p))continue
  if(p.pending){
   p.pending.seconds-=dt
   if(p.pending.seconds<=0){
    p.data=p.pending.byte
    p.rx=p.pending.rx
    p.transfers=(p.transfers||0)+1
    p.pending=null
   }
  }
  w.io[port]=p.rx||0
 }
}
function busSend(w){
 for(let p of w.elec){
  let port={UART:24,I2C:25,SPI:26}[p.type]
  if(port===undefined||!live(p)||p.pending)continue
  let bits=p.type==='I2C'?18:p.type==='UART'?10:8
  let rate=p.value*(p.type==='UART'?1:1000)
  p.pending={seconds:bits/rate,byte:w.io[port]||0,rx:clip(round((w.volts[p.c]||0)*51),0,255)}
 }
}
