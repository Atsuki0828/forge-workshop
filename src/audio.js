// All music and effects are synthesised, so there are no sound files to load.
function soundKit(){
 let ac,music,sfx,echo,noiseBuf,engine,engineGain,engineFilter,wind,windGain
 let on={bgm:1,sfx:1},next=0,step=0,battle=0
 const hz=n=>440*2**((n-69)/12)
 function unlock(){
  try{
   if(!ac){
    let A=window.AudioContext||window.webkitAudioContext
    ac=new A()
    let out=ac.createDynamicsCompressor();out.connect(ac.destination)
    music=ac.createGain();sfx=ac.createGain();music.gain.value=on.bgm?.3:0;sfx.gain.value=on.sfx?.7:0
    music.connect(out);sfx.connect(out)
    let delay=ac.createDelay(1),back=ac.createGain();delay.delayTime.value=.33;back.gain.value=.32
    delay.connect(back);back.connect(delay);delay.connect(music)
    echo=ac.createGain();echo.gain.value=.45;echo.connect(delay)
    noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
    let d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
    engine=ac.createOscillator();engine.type='sawtooth';engineFilter=ac.createBiquadFilter();engineFilter.type='lowpass';engineGain=ac.createGain();engineGain.gain.value=0
    engine.connect(engineFilter);engineFilter.connect(engineGain);engineGain.connect(sfx);engine.start()
    wind=ac.createBufferSource();wind.buffer=noiseBuf;wind.loop=true
    let band=ac.createBiquadFilter();band.type='bandpass';band.frequency.value=520;band.Q.value=.7;windGain=ac.createGain();windGain.gain.value=0
    wind.connect(band);band.connect(windGain);windGain.connect(sfx);wind.start()
   }
   if(ac.state==='suspended')ac.resume()
  }catch{ac=null}
 }
 const ready=()=>ac&&ac.state==='running'
 function tone(dest,type,from,to,t,dur,level,attack=.006,send){
  let o=ac.createOscillator(),g=ac.createGain()
  o.type=type;o.frequency.setValueAtTime(from,t)
  if(to!==from)o.frequency.exponentialRampToValueAtTime(to,t+dur)
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur)
  o.connect(g);g.connect(dest)
  if(send)g.connect(send)
  o.start(t);o.stop(t+dur+.05)
 }
 function hiss(dest,t,dur,level,kind,from,to){
  let s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain()
  s.buffer=noiseBuf;f.type=kind;f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+dur)
  g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur)
  s.connect(f);f.connect(g);g.connect(dest);s.start(t,Math.random());s.stop(t+dur+.05)
 }
 function play(kind){
  if(!ready()||!on.sfx)return
  let t=ac.currentTime
  if(kind==='fire'){tone(sfx,'square',880,160,t,.11,.07);hiss(sfx,t,.07,.09,'highpass',2600,1200)}
  if(kind==='kill'){hiss(sfx,t,.75,.55,'lowpass',3400,90);tone(sfx,'sine',130,34,t,.55,.6);hiss(sfx,t+.04,.2,.18,'highpass',3000,1500)}
  if(kind==='hit'){tone(sfx,'triangle',190,50,t,.2,.34);hiss(sfx,t,.14,.2,'bandpass',900,300)}
  if(kind==='bump'){tone(sfx,'sine',100,42,t,.2,.45);hiss(sfx,t,.12,.22,'lowpass',700,150)}
  if(kind==='loot'){tone(sfx,'sine',hz(81),hz(81),t,.14,.14);tone(sfx,'sine',hz(88),hz(88),t+.07,.26,.14);tone(sfx,'triangle',hz(93),hz(93),t+.13,.3,.07)}
  if(kind==='chop'){tone(sfx,'triangle',240,85,t,.13,.4);hiss(sfx,t,.09,.32,'bandpass',1300,420)}
  if(kind==='clink'){tone(sfx,'triangle',1350+Math.random()*500,900,t,.09,.16);tone(sfx,'sine',2900,2300,t,.06,.07);hiss(sfx,t,.06,.24,'highpass',2600,1500)}
  if(kind==='crack'){hiss(sfx,t,.3,.5,'bandpass',900,180);hiss(sfx,t+.05,.12,.3,'highpass',2400,1200);tone(sfx,'triangle',150,52,t,.28,.4)}
  if(kind==='thump'){tone(sfx,'sine',110,44,t,.17,.42);hiss(sfx,t,.12,.16,'lowpass',600,140)}
  if(kind==='swing')hiss(sfx,t,.2,.1,'bandpass',500,1500)
  if(kind==='rustle')hiss(sfx,t,.28,.2,'highpass',2600,4600)
  if(kind==='chirp'){let f=2300+Math.random()*1700,n=2+Math.floor(Math.random()*4);for(let i=0;i<n;i++)tone(sfx,'sine',f*(1+Math.random()*.12),f*(1.12+Math.random()*.2),t+i*(.09+Math.random()*.03),.06,.022)}
  if(kind==='cricket')for(let i=0;i<5;i++)tone(sfx,'sine',4300,4200,t+i*.045,.025,.012)
  if(kind==='splash'){hiss(sfx,t,.4,.32,'bandpass',900,2600);hiss(sfx,t+.08,.35,.16,'highpass',2500,4200)}
  if(kind==='creak'){tone(sfx,'sawtooth',95,62,t,.55,.09);tone(sfx,'sawtooth',140,88,t+.18,.5,.06);hiss(sfx,t+.3,.9,.2,'highpass',1800,3600)}
  if(kind==='ignite')hiss(sfx,t,.7,.3,'lowpass',500,1800)
  if(kind==='blast'){hiss(sfx,t,1.1,.8,'lowpass',2600,60);tone(sfx,'sine',95,26,t,.8,.8)}
  if(kind==='fizz')hiss(sfx,t,.6,.16,'highpass',3500,6500)
  if(kind==='spark'){hiss(sfx,t,.05,.3,'highpass',5000,3000);tone(sfx,'triangle',2400,1500,t,.06,.12)}
  if(kind==='forge'){tone(sfx,'triangle',980,860,t,.35,.28);tone(sfx,'sine',2210,2150,t,.5,.1);hiss(sfx,t,.05,.3,'highpass',3000,1800)}
  if(kind==='beam')tone(sfx,'sawtooth',1300,260,t,.2,.09)
  if(kind==='hop')tone(sfx,'sine',210,330,t,.11,.07)
  if(kind==='fuse')tone(sfx,'square',880,980,t,.05,.07)
  if(kind==='eat'){tone(sfx,'triangle',300,200,t,.08,.2);tone(sfx,'triangle',340,220,t+.12,.08,.2);tone(sfx,'sine',760,900,t+.26,.16,.1)}
  if(kind==='hurt'){tone(sfx,'sawtooth',180,80,t,.18,.24)}
  if(kind==='switch')tone(sfx,'square',420,620,t,.04,.1)
  if(kind==='step')hiss(sfx,t,.07,.045,'lowpass',900,300)
  if(kind==='pop'){tone(sfx,'sine',420,760,t,.1,.22);tone(sfx,'triangle',760,1150,t+.06,.12,.12)}
  if(kind==='click')tone(sfx,'triangle',660,900,t,.06,.09)
  if(kind==='win')[69,73,76,81,85,88].forEach((n,i)=>{tone(sfx,'triangle',hz(n),hz(n),t+i*.1,.75,.16);tone(sfx,'sine',hz(n+12),hz(n+12),t+i*.1,.5,.06)})
 }
 // D major: I, vi, IV, V, one bar each. A slow pad, a bass note and a plucked line with a little echo.
 const chords=[[50,57,62,66,69],[47,54,59,62,66],[43,50,55,59,62],[45,52,57,61,64]]
 const line=[4,-1,2,3,-1,4,3,-1,1,-1,3,2,-1,1,2,-1]
 function schedule(){
  const beat=60/92/2
  if(next<ac.currentTime)next=ac.currentTime+.05
  while(next<ac.currentTime+.25){
   let bar=Math.floor(step/8),c=chords[bar%4],i=step%8,t=next
   if(i===0){
    for(let n of c.slice(1,4)){tone(music,'triangle',hz(n),hz(n),t,beat*8.4,.075,beat*2.5);tone(music,'sine',hz(n)*1.006,hz(n)*1.006,t,beat*8.4,.06,beat*3)}
    tone(music,'sine',hz(c[0]-12),hz(c[0]-12),t,beat*3.6,.26,.03)
   }
   if(i===4)tone(music,'sine',hz(c[0]-5),hz(c[0]-5),t,beat*2.6,.16,.03)
   let k=line[(step+(bar%8>3?8:0))%16]
   if(k>=0&&(bar%8!==7||i<4))tone(music,'triangle',hz(c[k]+12),hz(c[k]+12),t,beat*1.5,.11,.008,echo)
   if(i%2)hiss(music,t,.05,.035,'highpass',7000,5000)
   if(battle){
    if(i%2===0)tone(music,'sine',150,45,t,.2,.34)
    if(i%4===2)hiss(music,t,.14,.13,'bandpass',1900,900)
    tone(music,'square',hz(c[1+i%3]),hz(c[1+i%3]),t,beat*.6,.022)
   }
   step++;next+=beat
  }
 }
 function update(state){
  if(!ready())return
  battle=state.battle
  if(on.bgm)schedule()
  let t=ac.currentTime,v=abs(state.speed)
  engine.frequency.setTargetAtTime(42+v*5,t,.08);engineFilter.frequency.setTargetAtTime(180+v*24,t,.08)
  engineGain.gain.setTargetAtTime(state.engine?.035+min(.075,v*.004):0,t,.12)
  windGain.gain.setTargetAtTime(state.air?min(.2,v*.006):0,t,.25)
 }
 function settings(s){
  on={bgm:s.bgm,sfx:s.sfx}
  if(!ac)return
  music.gain.setTargetAtTime(on.bgm?.3:0,ac.currentTime,.05);sfx.gain.setTargetAtTime(on.sfx?.7:0,ac.currentTime,.05)
 }
 return {unlock,play,update,settings,suspend:()=>ac?.suspend()}
}
