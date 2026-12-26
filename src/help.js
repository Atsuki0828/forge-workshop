// This module reads simulation state. Hints never mutate a design or resolve a task.
function guidance(w,lesson,selected,playing,rolling,events={}){
 const parts=w.parts,has=t=>w.elec.find(d=>d.type===t)
 const next=(tab,hint,step,done=false)=>({tab,hint,step,done})
 const seen=(p,k)=>p.history.includes(k)
 if(lesson===0){
  if(events.weakFrame&&events.strongFrame)return next(6,'同じ荷重で破断と保持を確認できました。',6,true)
  if(parts.length===1&&!seen(parts[0],'切断')){
   let size=stats(parts[0]).size
   if(size[1]!==12||size[2]!==81)return next(0,'数値をクリックし、軟鋼を長さ320・幅81・厚さ12で追加します。',1)
   return next(1,'方向90°、加工点Zを0にして「切断する」。',2)
  }
  if(parts.length===2&&!parts.some(p=>seen(p,'切断')))return next(0,'左下の #01 を選択し、材料の「撤去」で最初の板だけを外します。',1)
  let rails=parts.slice(0,2)
  for(let i=0;i<rails.length;i++){
   let z=i?59.5:-59.5
   if(abs(rails[i].pos[2]-z)>.01)return next(1,'#0'+(i+1)+' を選び「基準 Z」を '+z+' mm にします。加工点Zとは別です。',2)
  }
  for(let i=0;i<rails.length;i++)if(!seen(rails[i],'曲げ'))return next(1,'#0'+(i+1)+' を選択。「曲げ」で方向0°、加工点X=110、曲げ角8°を実行。',3)
  for(let i=2;i<4;i++){
   if(!parts[i])return next(0,'軟鋼の横材 #0'+(i+1)+' を長さ120・幅40・厚さ12で追加します。',3)
   let x=i===2?-140:140
   if(abs(cos(parts[i].a))>.001)return next(1,'#0'+(i+1)+' を選び「右へ90°」を1回押します。',4)
   if(abs(parts[i].pos[0]-x)>.01||abs(parts[i].pos[2])>.01)return next(1,'#0'+(i+1)+' の基準Xを '+x+'、基準Zを 0 に合わせます。',4)
  }
  if(w.lastTest?.broken&&w.links.some(j=>j.broken))return next(6,'破断を確認。「戻す」で試験を取り消し、4継手を外して80 Aで再接合。',6)
  if(events.weakFrame&&w.links.some(j=>j.Jmm&&j.Jmm<=6.01))return next(3,'「最後の接合を外す」で弱い継手を全て外してから80 Aで再接合。',5)
  for(let a of [0,1])for(let b of [2,3]){
   if(!w.links.some(j=>!j.broken&&j.Jmm&&((j.a===a&&j.b===b)||(j.a===b&&j.b===a))))
    return next(3,'#0'+(a+1)+' を選び相手を '+(b+1)+' に。TIG、接合長5、電流'+(events.weakFrame?80:10)+'、送り20で接合。',5)
  }
  return next(6,'「端部荷重」に 1000 N を入力し、荷重試験で限界を確認します。',6)
 }
 if(lesson===1){
  let i=parts.findIndex(p=>p.mat===1),p=parts[i]
  if(!p)return next(0,'炭素鋼 1045を選び、長さ260・幅30・厚さ8で追加します。',1)
  if(selected!==i)return next(2,'炭素鋼の部材 #'+(i+1)+' を左下から選んでください。',2)
  if(seen(p,'焼戻し')&&seen(p,'鍛造')&&seen(p,'焼入れ')&&p.hard.at(-1)>180&&p.hard.at(-1)<595)return next(2,'先端と母材の硬さを比較できました。',4,true)
  if(p.hard.at(-1)>180&&seen(p,'鍛造'))return next(2,'先端の硬さを読み、焼戻し温度350℃で「焼戻し」を押します。',4)
  if(p.T.at(-1)<800)return next(2,'炉温900℃で「先端を加熱」。冷めたらもう一度加熱できます。',2)
  if(!seen(p,'鍛造'))return next(1,'「鍛造」で加工点X=60、方向0°。打撃仕事を決めて実行します。',2)
  return next(2,'先端が800℃以上のうちに「水冷・焼入れ」を押します。',3)
 }
 if(lesson===2){
  let led=has('LED'),sw=has('スイッチ')
  if(led?.burn&&led.lit&&led.sawOpen&&led.overcurrent)return next(4,'開閉、点灯、過電流による焼損を確認しました。',5,true)
  if(led?.burn)return next(4,'「戻す」で通電前に戻り、抵抗を入れて正常点灯と開閉を先に確認。',3)
  let bypass=led?.lit&&!has('抵抗')
  let checklist=[['電池',1,0],['スイッチ',1,2],...bypass?[]:[['抵抗',2,3]],['LED',bypass?2:3,0]]
  for(let [t,a,b] of checklist){
   let e=has(t)
   if(!e)return next(4,t+'を選び、＋を'+a+'、−を'+b+'にして「＋ 配置」。同じ番号同士はつながります。',2)
   if(e.a!==a||e.b!==b)return next(4,'中央の一覧で'+t+'を選び、＋を'+a+'、−を'+b+'にして「選択を更新」。',bypass?4:2)
  }
  if(!sw.value)return next(4,'スイッチを選択して「閉じる」。LEDを選択して電流を読みます。',3)
  if(bypass)return next(4,playing?'直結中。LEDの温度と電流がどう変わるか観察します。':'通電して直結したLEDの温度と電流を観察します。',4)
  if(led.lit&&led.sawOpen)return next(4,playing?'「停止」を押してから抵抗を外します。':'中央の一覧で抵抗を選択し「素子を撤去」。',4)
  if(!playing)return next(4,'右上の「通電」を押し、一覧でLEDを選んで電流を読みます。',3)
  return next(4,'電流は約13 mA。スイッチを選んで「開く」を押し、消灯を確認。',3)
 }
 const fpv=lesson===4
 if(fpv&&!parts[0].history.length)return next(1,'#01 の板を選び「穴あけ」を実行。加工した板がシャシーになります。',1)
 for(let t of ['電池','AVR',...fpv?['無線','カメラ','液晶']:[],'モーター','サーボ']){
  let d=has(t),signal=t==='モーター'?3:t==='サーボ'?4:0
  if(!d||d.a!==1||d.b!==0||(signal&&d.c!==signal)){
   let name=d?'一覧で'+t+'を選択':'「'+t+'」を選択'
   return next(4,name+'。＋1、−0'+(signal?'、信号'+signal:'')+' で「'+(d?'選択を更新':'＋ 配置')+'」。',signal?(fpv?3:2):(fpv?2:1))
  }
  if(d.burn)return next(4,t+'が焼損しました。停止して素子を撤去し、電源を確認してください。',2)
 }
 let step=fpv?4:3
 if(!w.rom.length||w.program!==w.code)return next(5,'エディタで上の例を入力して反映し、「コンパイルして書込み」。',step)
 if(!fpv){
  if(has('モーター').omega&&abs(has('サーボ').angle)>1&&w.io[3]>0&&w.io[4]!==undefined)return next(4,'サーボ角とモーター回転数を確認できました。',4,true)
  if(!playing)return next(4,'「通電」してサーボを選ぶと角度、モーターを選ぶと回転数が読めます。',4)
  return next(5,'PWM 3 と SERVO 4 を確認。サーボの指令値は中央の128から離します。',3)
 }
 for(let [role,x] of [['駆動',80],['操舵',-80]])if(!w.axles.some(a=>a.role===role&&a.part===0))
  return next(6,'#01 を選び「車軸 X」を '+x+' mm に設定して「＋ '+role+'軸」。',5)
 if(has('無線').value!==w.channel)return next(6,'無線部品と試験タブの無線チャンネルを一致させます。',5)
 if(!rolling)return next(6,'「走行開始」。↑で前進、↓で後退、← →で操舵、Vで受信画面を拡大。',6)
 if(w.frames>=3&&w.car.travel>=1&&w.video.image)return next(6,'受信映像で1 m以上の走行を確認しました。',6,true)
 return next(6,'↑を押し続けて1 m走行。映像はVで拡大します。受信 '+w.frames+' 枚、距離 '+w.car.travel.toFixed(2)+' m。',6)
}
