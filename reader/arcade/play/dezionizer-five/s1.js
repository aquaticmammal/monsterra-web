
/*
 * DEZIONIZER 5 / AUDIO COLLABORATOR 0.3 — ROOT SIGNAL: FIVE SUITES
 * Music and sound only. No game, renderer, physics or gameplay dependencies.
 * AquatiQuest-inspired pearl glides / softened bell overtones, rebuilt in a
 * composed industrial / organic score. All phrases and rhythms original.
 * Usage: const a=new DZ5Audio(); await a.play(); a.setZone('airbase');
 *        a.setIntensity(.7); a.setRestoration(.35);
 *        a.cue('fire','thorn',3); a.cue('impact','rail',5);
 * Optional bridge: a.installBridge(); preserves existing bridge callbacks.
 * Android Web Audio: all audio starts after a user gesture; single AudioContext,
 * one scheduler, reusable buffers, six buses, modest event voice count.
 */
(function(root){'use strict';
const TAU=Math.PI*2, clamp=(v,a,b)=>Math.min(b,Math.max(a,Number.isFinite(+v)?+v:a));
const hz=n=>440*Math.pow(2,(n-69)/12);
const SCALES={minor:[0,2,3,5,7,8,10,12,14,15,17,19,20,22,24],
 dorian:[0,2,3,5,7,9,10,12,14,15,17,19,21,22,24],
 phrygian:[0,1,3,5,7,8,10,12,13,15,17,19,20,22,24],
 harmonic:[0,2,3,5,7,8,11,12,14,15,17,19,20,23,24]};
const R=s=>s.trim().split(/\s+/).map(x=>x==='.'?-1:Number(x));
const SONGS=[
 {
 id:'grove',title:'GROVE · THE ROOTS RETURN',bpm:96,key:45,mode:'dorian',kit:'wood',style:'pearl',
 chords:[[0,'m9'],[8,'maj9'],[3,'maj7'],[10,'sus'],[0,'m9'],[5,'m7'],[8,'maj9'],[10,'sus']],
 altChords:[[0,'m9'],[3,'maj7'],[5,'m7'],[8,'maj9'],[10,'sus'],[8,'maj9'],[3,'maj7'],[0,'m9']],
 bass:R('0 . . . 0 . 7 . . . 3 . 0 . . 7'),
 kick:R('1 . . . . . . . 1 . . . . . . .'),
 snare:R('. . . . 1 . . . . . . . 1 . . .'),
 hat:R('. . 1 . . . 1 . . . 1 . . . 1 .'),
 leadA:R('0 . 2 . 4 . . . 3 . 2 . 0 . . . 2 . 4 . 6 . 5 . 4 . . . 2 . . .'),
 leadB:R('4 . 5 . 7 . . . 6 . 4 . 2 . . . 3 . 5 . 4 . 2 . 0 . . . 1 . 0 .'),
 answer:R('. . . . 7 . 6 . . . . . 4 . . . . . 5 . . . 3 . . . . . 2 . . .'),
 arp:[0,2,4,2,5,4,2,1],character:'Soft wood, moving water, breathing harmonies, an emerging melodic answer.'
 },
 {
 id:'airbase',title:'AIRBASE · BLACK RUNWAY',bpm:120,key:40,mode:'minor',kit:'metal',style:'aerial',
 chords:[[0,'m9'],[1,'maj7'],[10,'maj9'],[7,'sus'],[0,'m9'],[8,'maj7'],[5,'m7'],[7,'sus']],
 altChords:[[0,'m9'],[10,'maj9'],[7,'sus'],[8,'maj7'],[5,'m7'],[7,'sus'],[1,'maj7'],[0,'m9']],
 bass:R('0 . 0 . . 7 . . 0 . . 3 . 7 . .'),
 kick:R('1 . . . 1 . . . . . 1 . 1 . . .'),
 snare:R('. . . . 1 . . . . . . . 1 . . .'),
 hat:R('1 . . 1 1 . . 1 1 . . 1 1 . 1 .'),
 leadA:R('7 . 6 . 4 . . 3 4 . . . 2 . . . 7 . 9 . 8 . 6 . 4 . . 3 2 . . .'),
 leadB:R('4 . 6 . 9 . . 8 7 . 6 . 4 . . . 3 . 4 . 6 . . 7 9 . 6 4 . . . .'),
 answer:R('. . 2 . . . 4 . . . 6 . . . . . . . 5 . 4 . . . . . 2 . . . . .'),
 arp:[0,4,2,6,3,5,1,4],character:'Fast turbine ostinati, off-beat snares and aerated metallic FM lines.'
 },
 {
 id:'factory',title:'TANK FACTORY · FORGE HEART',bpm:108,key:38,mode:'phrygian',kit:'anvil',style:'forge',
 chords:[[0,'m9'],[1,'maj7'],[0,'m9'],[8,'maj7'],[0,'m9'],[5,'m7'],[1,'maj7'],[7,'sus']],
 altChords:[[0,'m9'],[8,'maj7'],[1,'maj7'],[0,'m9'],[5,'m7'],[1,'maj7'],[7,'sus'],[0,'m9']],
 bass:R('0 . . 0 . . 1 . 0 . 7 . 0 . . 1'),
 kick:R('1 . . . . . 1 . 1 . . . . . 1 .'),
 snare:R('. . . . 1 . . . . . . . 1 . . .'),
 hat:R('1 . 1 . 1 . 1 . 1 . . 1 1 . 1 .'),
 leadA:R('0 . 1 . 3 . . . 0 . 1 . 4 . . . 3 . 4 . 6 . . . 5 . 3 . 1 . . .'),
 leadB:R('5 . 4 . 3 . 1 . 0 . . . 1 . 3 . 4 . 6 . 5 . . . 3 . 1 . 0 . . .'),
 answer:R('. . . . . . 6 . . . . . 5 . . . . . 4 . . . 3 . . . . . 1 . . .'),
 arp:[0,0,2,1,0,3,1,2],character:'Concrete kick, hammering patterns, strained metal and a grinding harmonic bass.'
 },
 {
 id:'raidbase',title:'RAIDBASE · FRACTURED PERIMETER',bpm:132,key:43,mode:'dorian',kit:'dry',style:'staccato',
 chords:[[0,'m9'],[3,'maj7'],[10,'sus'],[5,'m7'],[0,'m9'],[8,'maj9'],[10,'sus'],[3,'maj7']],
 altChords:[[0,'m9'],[10,'sus'],[3,'maj7'],[5,'m7'],[8,'maj9'],[10,'sus'],[0,'m9'],[0,'m9']],
 bass:R('0 . . 0 7 . . . 0 . 3 . . 7 . 0'),
 kick:R('1 . . . . . 1 . 1 . . 1 . . 1 .'),
 snare:R('. . . . 1 . . . . . . . 1 . . .'),
 hat:R('1 1 . 1 . 1 1 . 1 1 . 1 . 1 . 1'),
 leadA:R('0 . 2 . . 4 3 . 2 . . . 5 . 4 . 6 . 7 . 5 . . . 4 . 2 . 3 . . .'),
 leadB:R('7 . 9 . 7 . 6 . 4 . 5 . 3 . . . 2 . 3 . 5 . 6 . 7 . . 4 2 . . .'),
 answer:R('. . 4 . . . . . 7 . 6 . . . . . . . 5 . . . 4 . . . 2 . . . . .'),
 arp:[0,3,4,1,5,2,4,1],character:'Uneven skittering polyrhythms, sharp rests, doubled melodic fragments.'
 },
 {
 id:'government',title:'GOVERNMENT HOUSE · HOLLOW CROWN',bpm:92,key:35,mode:'harmonic',kit:'clock',style:'ritual',
 chords:[[0,'m9'],[8,'maj9'],[5,'m7'],[7,'dom7'],[0,'m9'],[1,'maj7'],[5,'m7'],[7,'dom7']],
 altChords:[[0,'m9'],[5,'m7'],[8,'maj9'],[7,'dom7'],[1,'maj7'],[5,'m7'],[7,'dom7'],[0,'m9']],
 bass:R('0 . . . . . 7 . 0 . . . 1 . . .'),
 kick:R('1 . . . . . . . . . . . 1 . . .'),
 snare:R('. . . . . . . . . . . . 1 . . .'),
 hat:R('1 . . . 1 . . . 1 . . . 1 . . .'),
 leadA:R('0 . . 2 . 3 . . 6 . . 5 . 4 . . 7 . . . 6 . 4 . . 3 . 1 . 0 . .'),
 leadB:R('3 . . 4 . 6 . . 8 . . 7 . . 6 . 4 . 3 . 1 . . . 0 . . . 1 . 0 .'),
 answer:R('. . 7 . . . 6 . . . 5 . . . 4 . . . 3 . . . 2 . . . 1 . . . 0 .'),
 arp:[0,1,3,2,4,2,1,5],character:'Uneasy harmonic-minor procession, hollow bells and clockwork counterpoint.'
 }
];
const SONG_BY_ID=Object.fromEntries(SONGS.map((s,i)=>[s.id,i]));
const QUAL={m9:[0,3,7,10,14],m7:[0,3,7,10],maj7:[0,4,7,11],maj9:[0,4,7,11,14],sus:[0,5,7,10,14],dom7:[0,4,7,10]};
const WEAPONS=['spitter','thorn','lance','arc','gravity','rail','saw','cinder','brood','mortar'];
const DESCRIPTIONS={spitter:'Elastic acid volleys. Phase V opens a chorus of mouths.',thorn:'Branching seed splits, then a spreading crystalline thicket.',lance:'A single continuous pressure spine, with moving harmonics.',arc:'Target-seeking electric call-and-response, jumping between machines.',gravity:'One climbing singularity, satellite hums, impossible falling pitch.',rail:'Hypervelocity launch; delayed distant impact and conspicuous silence.',saw:'Ten cutting machines: acid mills, guillotines, gravity wheels, siege blades and more.',cinder:'Sinuous sheets of heat and sparks; never a pellet weapon.',brood:'Little chittering hunters; a mother voice summons the next generation.',mortar:'Heavy launch, ballistic travel, then separated ground-shaking impacts.'};
class DZ5Audio {
 constructor(options={}){
  this.ctx=null; this.running=false;this.timer=null;this.nextTime=0;this.step=0;this.zone=this._zone(options.zone??'grove');
  this.pendingZone=null;this.boss=false;this.intensity=clamp(options.intensity??.65,0,1);this.restoration=clamp(options.restoration??.18,0,1);
  this.masterLevel=clamp(options.volume??.82,0,1);this.sfxLevel=clamp(options.sfxVolume??.82,0,1);
  this.mix={bass:.87,drums:.76,lead:1,fm:.76,pad:.67,air:.42};this.muted={};this.buses={};
  this._noise=null; this._last={};this._bridgePrevious=null;this._bridgeInstalled=false;this._bridgeObject=null;
  this.onStatus=null;
 }
 _zone(v){if(typeof v==='number')return Math.round(clamp(v,0,4)); return SONG_BY_ID[String(v).toLowerCase()]??0;}
 getSong(){return SONGS[this.zone]}
 getState(){const s=this.getSong();return {playing:this.running,zone:s.id,title:s.title,bpm:s.bpm,step:this.step,bar:Math.floor(this.step/16)%32,section:['INTRO','THEME A','COUNTERPOINT','RETURN'][Math.floor(this.step/128)%4],intensity:this.intensity,restoration:this.restoration};}
 _notify(){if(typeof this.onStatus==='function')try{this.onStatus(this.getState())}catch(e){}}
 _init(){if(this.ctx)return;const A=root.AudioContext||root.webkitAudioContext;if(!A)throw Error('Web Audio unavailable');
  const ac=this.ctx=new A({latencyHint:'interactive'});
  this.compressor=ac.createDynamicsCompressor();this.compressor.threshold.value=-15;this.compressor.knee.value=10;this.compressor.ratio.value=3.5;this.compressor.attack.value=.003;this.compressor.release.value=.19;
  this.master=ac.createGain();this.master.gain.value=this.masterLevel*1.8;
  this.softClip=ac.createWaveShaper();const curve=new Float32Array(2048);for(let i=0;i<curve.length;i++){const x=2*i/(curve.length-1)-1;curve[i]=Math.tanh(1.45*x)/Math.tanh(1.45);}this.softClip.curve=curve;this.softClip.oversample='2x';this.finalOutput=ac.createGain();this.finalOutput.gain.value=.82;
  this.compressor.connect(this.master).connect(this.softClip).connect(this.finalOutput).connect(ac.destination);
  for(const k of ['bass','drums','lead','fm','pad','air','sfx']){const g=ac.createGain();g.gain.value=k==='sfx'?this.sfxLevel:this.mix[k];g.connect(this.compressor);this.buses[k]=g;}
  const n=Math.round(ac.sampleRate*.82),buf=ac.createBuffer(1,n,ac.sampleRate),d=buf.getChannelData(0);let seed=4921;
  for(let i=0;i<n;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;d[i]=((seed/2147483648)-1)*(.75+.25*Math.sin(i*.47));}
  this._noise=buf;
  this.delay=ac.createDelay(.75);this.delay.delayTime.value=.285;this.feedback=ac.createGain();this.feedback.gain.value=.21;
  this.delayFilter=ac.createBiquadFilter();this.delayFilter.type='lowpass';this.delayFilter.frequency.value=2700;
  this.delay.connect(this.delayFilter).connect(this.feedback).connect(this.delay);
  this.delayWet=ac.createGain();this.delayWet.gain.value=.12;this.delay.connect(this.delayWet).connect(this.compressor);
 }
 async arm(){this._init();await this.ctx.resume();this._notify();}
 async play(){this._init();await this.ctx.resume();if(this.running)return;for(const k of ['bass','drums','lead','fm','pad','air'])this._setBus(k);this.running=true;this.nextTime=this.ctx.currentTime+.095;this._ticker();this.timer=setInterval(()=>this._ticker(),25);this._notify();}
 pause(){if(!this.running)return;this.running=false;if(this.timer){clearInterval(this.timer);this.timer=null;}const t=this.ctx.currentTime;for(const k of ['bass','drums','lead','fm','pad','air'])this.buses[k].gain.setTargetAtTime(.0001,t,.06);this._notify();}
 async resume(){if(this.running)return;this._init();await this.ctx.resume();for(const k of ['bass','drums','lead','fm','pad','air'])this._setBus(k);this.running=true;this.nextTime=this.ctx.currentTime+.09;this._ticker();this.timer=setInterval(()=>this._ticker(),25);this._notify();}
 stop(){this.pause();if(this.pendingZone!==null){this.zone=this.pendingZone;this.pendingZone=null;}this.step=0;this._notify();}
 destroy(){this.stop();if(this._bridgeInstalled&&this._bridgeObject){this._bridgeObject.onCue=this._bridgePrevious;this._bridgeInstalled=false;}if(this.ctx){this.ctx.close().catch(()=>{});this.ctx=null;}}
 setZone(v){const z=this._zone(v);if(this.running&&z!==this.zone){this.pendingZone=z;}else {this.zone=z;this.step=0;this._notify();}return SONGS[z].id;}
 setIntensity(v){this.intensity=clamp(v,0,1);}
 setBoss(v){this.boss=!!v;}
 seekSection(v){const i=Math.round(clamp(v,0,3));this.step=i*128;if(this.ctx&&this.running)this.nextTime=this.ctx.currentTime+.07;this._notify();}
 setRestoration(v){this.restoration=clamp(v,0,1);}
 setVolume(v){this.masterLevel=clamp(v,0,1);if(this.ctx)this.master.gain.setTargetAtTime(this.masterLevel*1.8,this.ctx.currentTime,.04);}
 setSfxVolume(v){this.sfxLevel=clamp(v,0,1);if(this.ctx)this._setBus('sfx');}
 setMix(k,v){if(!(k in this.mix))return;this.mix[k]=clamp(v,0,1.25);if(this.ctx)this._setBus(k);}
 mute(k,v){if(!(k in this.buses))return;this.muted[k]=v===undefined?!this.muted[k]:!!v;this._setBus(k);}
 _setBus(k){if(!this.ctx||!this.buses[k])return;const v=this.muted[k]?0:k==='sfx'?this.sfxLevel:this.mix[k];this.buses[k].gain.setTargetAtTime(v,this.ctx.currentTime,.03);}
 _ticker(){if(!this.running||!this.ctx||this.ctx.state!=='running')return;const ac=this.ctx,s=SONGS[this.pendingZone===null?this.zone:this.zone];let q=0;
  if(this.nextTime<ac.currentTime-.12){const len=60/s.bpm/4,missing=Math.ceil((ac.currentTime+.02-this.nextTime)/len);this.step+=Math.max(0,missing);this.nextTime=ac.currentTime+.04;}
  while(this.nextTime<ac.currentTime+.16&&q++<18){
   if(this.pendingZone!==null&&this.step%16===0){this.zone=this.pendingZone;this.pendingZone=null;this.step=0;this._notify();}
   const song=SONGS[this.zone];this._schedule(this.step,this.nextTime,song);
   this.nextTime+=60/song.bpm/4;this.step++;if(this.step%16===0)this._notify();
  }
 }
 _envGain(t,d,v,attack=.005,dest='lead') {const ac=this.ctx,g=ac.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(Math.max(.00011,v),t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+Math.max(attack+.02,d));g.connect(this.buses[dest]);return g;}
 _osc(t,n,d,v,wave='sine',filter=0,pan=0,where='lead',end=null,attack=.006,echo=0){
  if(!this.ctx||v<=0)return;const ac=this.ctx,o=ac.createOscillator(),g=this._envGain(t,d,v,attack,where);o.type=wave;let out=o;
  if(filter){const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=filter;f.Q.value=.65;o.connect(f);out=f;}
  if(ac.createStereoPanner&&pan){const p=ac.createStereoPanner();p.pan.value=clamp(pan,-1,1);out.connect(p);out=p;}
  out.connect(g);
  const a=hz(n),b=hz(end===null?n:end);o.frequency.setValueAtTime(a,t);if(end!==null)o.frequency.exponentialRampToValueAtTime(Math.max(20,b),t+Math.max(.016,d*.75));
  o.start(t);o.stop(t+d+.035);
  if(echo&&this.delay){const send=ac.createGain();send.gain.value=echo;g.connect(send).connect(this.delay);}
 }
 _toneHz(t,f,d,v,wave='sine',cut=0,pan=0,where='sfx',end=null,attack=.003){
  if(!this.ctx||v<=0)return;const ac=this.ctx,o=ac.createOscillator(),g=this._envGain(t,d,v,attack,where);o.type=wave;let out=o;
  if(cut){const fNode=ac.createBiquadFilter();fNode.type='lowpass';fNode.frequency.value=cut;o.connect(fNode);out=fNode;}
  if(pan&&ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=clamp(pan,-1,1);out.connect(p);out=p;}
  out.connect(g);o.frequency.setValueAtTime(Math.max(20,f),t);if(end!==null)o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+Math.max(.02,d*.76));o.start(t);o.stop(t+d+.04);
 }
 _noiseHit(t,d,v,cut=3300,where='drums',hipass=true,pan=0){if(!this.ctx||v<=0)return;const ac=this.ctx,source=ac.createBufferSource();source.buffer=this._noise;
  const f=ac.createBiquadFilter();f.type=hipass?'highpass':'lowpass';f.frequency.value=cut;f.Q.value=.5;
  const g=this._envGain(t,d,v,.002,where);source.connect(f);
  if(ac.createStereoPanner&&pan){const p=ac.createStereoPanner();p.pan.value=clamp(pan,-1,1);f.connect(p).connect(g);}else f.connect(g);
  source.start(t);source.stop(t+Math.min(d+.03,.80));}
 _pearl(t,n,d,v,pan=0,where='lead'){
  // Adapted from the user-owned AquatiQuest synthesis idea: sine-glide with an octave glint.
  this._osc(t,n+.18,d,v,'sine',2800,pan,where,n-.16,.013,.075);
  this._osc(t+.006,n+12,d*.63,v*.20,'sine',4400,-pan,where,n+11.5,.003,.04);
 }
 _fm(t,n,d,v,which='glass',pan=0){
  // True short-envelope FM (not just two static sine waves): metallic identity
  // comes from the modulator ratio and its decay. Shared spectral vocabulary
  // descends from AquatiQuest's bell/pluck sound research.
  const a=this.ctx,base=hz(n),metallic=which==='aerial'||which==='forge'||which==='ritual';
  const carrier=a.createOscillator(),mod=a.createOscillator(),index=a.createGain(),env=this._envGain(t,d,v,.006,'fm');
  carrier.type='sine';carrier.frequency.setValueAtTime(base,t);
  mod.frequency.setValueAtTime(base*(which==='forge'?1.414:which==='aerial'?2.13:which==='ritual'?1.49:2.01),t);
  index.gain.setValueAtTime(base*(which==='forge'?.91:which==='aerial'?.73:which==='ritual'?.45:.28),t);
  index.gain.exponentialRampToValueAtTime(.001,t+Math.max(.05,d*.88));mod.connect(index).connect(carrier.frequency);
  if(a.createStereoPanner){const p=a.createStereoPanner();p.pan.value=clamp(pan,-1,1);carrier.connect(p).connect(env);}else carrier.connect(env);
  carrier.start(t);mod.start(t);carrier.stop(t+d+.03);mod.stop(t+d+.03);
  if(which==='pearl'||which==='ritual')this._osc(t+.004,n+12,d*.64,v*.16,'sine',4400,-pan,'fm',null,.003,.035);
 }
 _chord(t,tones,root,d,amp,kind){const shift=kind==='ritual'?0:12;for(let i=0;i<Math.min(4,tones.length);i++){
  this._osc(t+i*.009,root+tones[i]+shift,d*(.91+i*.012),amp*(i===0?.60:.43),i%2?'triangle':'sine',kind==='forge'?710:kind==='ritual'?1100:1500,(i-1.5)*.24,'pad',null,.18,.045);
 }}
 _kick(t,v,kind){const f=kind==='anvil'?67:kind==='wood'?90:kind==='clock'?80:105;this._toneHz(t,f*2.25,.20,v*.75,'sine',0,0,'drums',f*.58,.003);if(kind==='anvil')this._noiseHit(t,.06,v*.2,750,'drums',false);}
 _hat(t,v,kind){this._noiseHit(t,kind==='clock'?.028:.052,v,kind==='wood'?2500:kind==='anvil'?4200:kind==='metal'?6500:5100,'drums',true);if(kind==='clock')this._toneHz(t,1600,.025,v*.3,'sine',0,0,'drums',null,.002);}
 _snare(t,v,kind){this._noiseHit(t,kind==='wood'?.12:.095,v,kind==='wood'?850:kind==='anvil'?1400:2000,'drums',true);this._toneHz(t,kind==='anvil'?125:180,.065,v*.43,'triangle',1600,0,'drums',92,.002);}
 _schedule(step,t,s){const pos=step%16,bar=Math.floor(step/16),within8=bar%8,section=Math.floor(bar/8)%4,cycle=Math.floor(bar/32);const beat=60/s.bpm;
  const level=clamp(this.intensity+(this.boss?.18:0),0,1),live=1-clamp(this.restoration,0,1),isQuiet=section===0&&within8<2,delta=section===2,phrase=(bar%4)*8+Math.floor(pos/2);
  const chords=(section===2?s.altChords:s.chords),ch=chords[within8],q=QUAL[ch[1]],root=s.key+ch[0];
  const dynamics=[.68,1,1.07,.92][section]*(1+level*.13);
  const life=(.4+.6*this.restoration),metal=(.52+.55*live);
  if(pos===0){this._chord(t,q,root,beat*3.85,(.013+life*.008)*(isQuiet?1.3:1),s.style);
    this._osc(t,root-12,beat*3.7,.016*(isQuiet?1.25:1),'sine',400,-.16,'air',null,.20);
    if(bar%4===0&&section!==0){this._noiseHit(t,beat*.44,.018*metal,s.style==='pearl'?360:1250,'air',false);}
  }
  if(s.kick[pos]===1&&(!isQuiet||pos===0||pos===8))this._kick(t,(.028+.012*level)*dynamics*(s.kit==='anvil'?1.2:.85),s.kit);
  if(s.snare[pos]===1&&!isQuiet)this._snare(t,.022*dynamics*(s.kit==='dry'?1.17:1),s.kit);
  if(s.hat[pos]===1&&(!isQuiet||pos%4===0))this._hat(t, (isQuiet?.008:.012)*dynamics*(s.kit==='wood'?.7:1.1),s.kit);
  const bassDegree=s.bass[pos];if(bassDegree>=0&&(section!==0||pos===0||pos===8)){
   const iv=bassDegree===7?7:bassDegree===3?3:bassDegree===1?1:0;
   const midi=root+iv,amp=(.026+.016*level)*dynamics*(1-.16*this.restoration);
   this._osc(t,midi,beat*(pos===0?.87:.51),amp,'sawtooth',s.style==='forge'?560:s.style==='aerial'?950:760,-.05,'bass',midi-.15,.009);
   this._osc(t,midi-12,beat*.58,amp*.72,'sine',400,0,'bass',null,.007);
  }
  if(pos%2===0){const m=(section===2?s.leadB:s.leadA)[phrase],ans=s.answer[phrase];
   if(m>=0&&(!isQuiet||phrase%4===0)){
    const next=(section===1||section===2)? (phrase%8===7?beat*.76:beat*.56):beat*.88;
    const midi=s.key+12+SCALES[s.mode][clamp(m,0,14)];
    const amp=(.020+.012*level)*dynamics*(1+.22*this.restoration);
    if(s.style==='pearl')this._pearl(t+.015,midi,next,amp,phrase%4===0?-.27:.25);
    else if(s.style==='ritual')this._fm(t,midi,next*1.1,amp*.92,'ritual',(phrase%4-1.5)*.16);
    else this._osc(t,midi,next,amp,s.style==='forge'?'sawtooth':'triangle',s.style==='forge'?1250:2400,(phrase%4-1.5)*.2,'lead',midi+(s.style==='aerial'?.14:-.12),.01,.055);
   }
   if(ans>=0&&(section===2||section===3||cycle%2===1&&section===1)&&!isQuiet){const nn=s.key+12+SCALES[s.mode][clamp(ans,0,14)];
     this._pearl(t+beat*.11,nn,beat*.72,.012*dynamics*(section===2?1.2:.9),.24,'lead');}
  }
  if(section!==0||pos%4===0){const p=s.arp[(Math.floor(pos/2)+bar*2)%8],note=root+24+q[p%q.length];
   if(pos%2===0&&(section===1||section===2||(pos%4===0&&section===3))){
    if(s.style==='pearl')this._pearl(t+beat*.18,note,beat*.31,(.006+.004*level)*life,(pos%4?.36:-.36),'fm');
    else this._fm(t,note,beat*(s.style==='ritual'?.48:.29),(.011+.005*level)*metal,s.style,(pos%4?.35:-.35));
   }
  }
  // Composed two-beat turn at the end of each eight-bar page, with no random beeps.
  if(pos===12&&within8===7&&section>0){this._pearl(t+beat*.12,root+24+q[2],beat*.48,.017,-.4,'lead');this._pearl(t+beat*.85,root+24+q[1],beat*.62,.014,.43,'lead');}
  // Boss and high-pressure layers modify the same song instead of restarting it.
  if((level>.8||this.boss)&&section>0&&pos===8){this._kick(t+beat*.5,.025*(level-.5),s.kit);this._fm(t+beat*.55,root+24+q[1],beat*.3,.012,s.style,.2);}
 }
 cue(type='fire',weapon='spitter',level=1,extra={}){
  if(!this.ctx||this.ctx.state!=='running')return false;
  const id=typeof weapon==='number'?WEAPONS[Math.round(clamp(weapon,0,9))]:String(weapon).toLowerCase();
  const lv=Math.round(clamp(level,1,5)),t=this.ctx.currentTime+.006;
  if(!WEAPONS.includes(id))return this._globalCue(type,lv,t);
  const key=id+'/'+type,limit=type==='fire'?id==='spitter'?.035:id==='lance'?.09:.055:type==='sustain'?.10:.02;
  if(t-(this._last[key]||-999)<limit)return false;this._last[key]=t;
  const phase=lv===5,body=.78+(lv-1)*.09,pan=clamp(extra.pan??(Number.isFinite(+extra.x)?(+extra.x-.5)*1.35:0),-1,1);
  const tone=(f,fe,d,v,shape='sine',cut=0,p=pan,off=0)=>this._toneHz(t+off,f,d,v*body,shape,cut,p,'sfx',fe);
  const hiss=(d,v,cut,off=0,hp=true,p=pan)=>this._noiseHit(t+off,d,v*body,cut,'sfx',hp,p);
  // Distinct event families: separate bullet launch from its actual collision.
  // The engine must never invent a collision before the game reports one.
  if(type==='impact'){
   switch(id){
    case 'spitter': hiss(.15,.045,480,0,false);tone(280,90,.14,.026,'sine',800);break;
    case 'thorn': for(let i=0;i<(phase?6:3);i++)tone(2200+i*260,840+i*85,.08,.014,'sine',6000,i%2?.7:-.7,i*.025);hiss(.065,.025,4000);break;
    case 'lance': tone(1800,380,.19,.027,'sawtooth',2900);hiss(.075,.018,2300);break;
    case 'arc': for(let i=0;i<3;i++)tone(2400-i*550,410,.075,.020,'sawtooth',4100,i%2?.8:-.8,i*.043);break;
    case 'gravity': tone(80,34,.49,.064,'sine',0,0);hiss(.28,.018,550,.025,false);break;
    case 'rail': hiss(.085,.046,1800);tone(124,39,.41,.062,'triangle',700);if(phase)tone(96,35,.28,.031,'sine',0,-.5,.19);break;
    case 'saw': hiss(.12,.039,2000);tone(1800,510,.15,.032,'sawtooth',3200,pan>.0?-.7:.7);break;
    case 'cinder': hiss(.31,.043,900,0,false);tone(320,150,.18,.014,'sine',650);break;
    case 'brood': for(let i=0;i<(phase?5:3);i++)tone(880+i*140,340+i*30,.115,.016,'sine',2200,i%2?.6:-.6,i*.037);break;
    case 'mortar': tone(98,35,.55,.077,'sine',0);hiss(.39,.066,630,0,false);if(phase){tone(70,29,.39,.047,'triangle',530,-.5,.15);hiss(.22,.022,1500,.16,false);}break;
   }
   return true;
  }
  if(type==='evolve'){this._evolve(lv,t);if(phase){tone(100,290,.55,.038,'sawtooth',920);for(let i=0;i<3;i++)tone(560+i*200,930+i*250,.32,.016,'sine',2300,i%2?.6:-.6,.12+i*.16);}return true;}
  if(type==='sustain'&&!['lance','arc','gravity','saw','cinder','brood'].includes(id))return false;
  switch(id){
   case 'spitter':
    // Phase V is a polyrhythmic ensemble of valves, not simply louder drops.
    for(let i=0;i<(phase?5:Math.min(3,1+Math.floor(lv/2)));i++){
     const off=i*(phase?.038:.056),f=310+17*i+lv*24;
     tone(f*1.38,f*.63,.105,.033,'sine',1500,(i%2?.34:-.34),off);
     if(i===0||phase)hiss(.035,.008,540,off,false,(i%2?.45:-.45));
    }break;
   case 'thorn':
    tone(1120+lv*70,510,.09,.026,'triangle',4900,-.1);
    for(let i=0;i<(phase?6:lv);i++)tone(1720+350*i,950+i*85,.055,.012+(phase?.002:0),'sine',6000,i%2?.55:-.55,.042+i*(phase?.029:.047));
    if(type==='impact')hiss(.13,.027,3900,.05);break;
   case 'lance':
    // Sustain called ~3-5 times/s by the main engine; each mini-window overlaps smoothly.
    tone(100+lv*9,97+lv*6,.37,.025,'sawtooth',690,pan);
    tone(775+lv*37,1060+lv*52,.39,.029,'sine',2400,-pan,.018);
    tone(1510+lv*27,1460,.33,.012,'triangle',3200,pan*.6,.04);
    if(phase)tone(2300,1740,.39,.013,'sine',4300,-.36,.015);
    break;
   case 'arc':
    for(let i=0;i<(phase?5:2+Math.floor(lv/2));i++){
     const off=i*(phase?.054:.08),f=1350+(i%3)*410+lv*65;
     tone(f,f*.24,.087,.018,'sawtooth',4200,i%2?.72:-.72,off);hiss(.038,.008,1900,off);
    }break;
   case 'gravity':
    tone(114,43,.65,.051,'sine',0,0);
    tone(63,104,.57,.022,'triangle',520,-.24,.04);
    for(let i=0;i<(phase?5:Math.ceil(lv/2));i++)tone(290+i*95,225+i*64,.32,.014,'sine',1000,i%2?.65:-.65,.11+i*.061);
    if(phase)hiss(.30,.012,480,.15,false);break;
   case 'rail':
    // One solitary strike, whisper/echo after the shock. No bullet storm.
    hiss(.045,.045,4300,0);tone(1800,102,.13,.072,'sawtooth',3100,pan);
    tone(100,39,.36,.045,'sine',0,pan*.24,.024);
    if(lv>=3)tone(650,80,.11,.025,'triangle',1600,-pan,.18);
    if(phase){tone(380,62,.17,.039,'triangle',1300,.68,.25);hiss(.16,.020,970,.25,false,-.52);}
    this._last[key]=t+.12;break;
   case 'saw':
    for(let i=0;i<(phase?3:2);i++){
     const p=i%2?.75:-.75,off=i*.085;
     tone(400+i*45,1150+i*220,.34,.026,'sawtooth',1450+lv*220,p,off);
     hiss(.045,.012,2400,off+.05,true,p);
     if(phase)tone(1550+i*180,850,.12,.013,'triangle',3100,-p,off+.18);
    }break;
   case 'cinder':
    hiss(phase?.65:.45,.035,phase?1600:1050,0,false);
    tone(95+lv*7,155+lv*12,.40,.031,'sawtooth',570,pan);
    for(let i=0;i<(phase?5:2);i++)tone(520+i*87,230+i*41,.18,.009,'sine',1300,i%2?.5:-.5,i*.071);
    break;
   case 'brood':
    tone(245,370,.23,.037,'triangle',1100,-.08);
    for(let i=0;i<(phase?8:lv+1);i++){
     const off=.06+i*(phase?.045:.07);
     tone(730+i*53,520+i*38,.095,.012+(phase?.003:0),'sine',2600,(i%3-1)*.6,off);
    }
    if(phase)tone(180,510,.54,.026,'sine',1600,.2,.13);break;
   case 'mortar':
    tone(155,62,.26,.053,'triangle',620,pan);hiss(.16,.026,800,.02,false);
    tone(280,720,.27,.016,'sine',1500,pan,.11);
    break;
  }
  return true;
 }
 _evolve(lv,t){for(let i=0;i<(lv===5?6:3);i++)this._toneHz(t+i*.074,320*Math.pow(1.189,i),.22,.018,'sine',1800,(i%3-1)*.4,'sfx',null,.008);}
 _globalCue(type,lv,t){const ev=String(type).toLowerCase();if(ev==='boss'){this._toneHz(t,150,.9,.058,'sawtooth',400,0,'sfx',48);this._noiseHit(t+.18,.24,.03,400,'sfx',false);}
  else if(ev==='restore'||ev==='recovery'){for(let i=0;i<4;i++)this._toneHz(t+i*.13,hz(56+[0,3,7,12][i]),.37,.027,'sine',0,0,'sfx');}
  else if(ev==='evolve'||ev==='upgrade')this._evolve(lv,t);
  else if(ev==='impact'||ev==='destroy'){this._toneHz(t,210,.18,.035,'triangle',900,0,'sfx',78);this._noiseHit(t,.075,.018,800,'sfx',false);}
  else if(ev==='damage'){this._toneHz(t,180,.19,.042,'sawtooth',1100,0,'sfx',76);}
  else if(ev==='pickup'){this._toneHz(t,650,.17,.029,'sine',0,0,'sfx',1010);}
  else return false;return true;
 }
 // Only install when main agent explicitly opts in; no implicit game monkeypatch.
 installBridge(){const b=root.DZ5AudioBridge||{};this._bridgeObject=b;this._bridgePrevious=typeof b.onCue==='function'?b.onCue:null;
  const self=this,prev=this._bridgePrevious;
  b.onCue=function(data){if(prev)try{prev(data)}catch(e){}if(!data)return;self.cue(data.type,data.weapon,data.level??1,data);};
  root.DZ5AudioBridge=b;this._bridgeInstalled=true;return b;
 }
}
root.DZ5Audio=DZ5Audio;root.DZ5AudioLibrary={songs:SONGS.map(s=>({id:s.id,title:s.title,bpm:s.bpm,character:s.character})),weapons:WEAPONS.map((name)=>({id:name,description:DESCRIPTIONS[name]}))};
})(typeof window!=='undefined'?window:globalThis);

