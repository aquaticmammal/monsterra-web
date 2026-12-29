
(()=>{
"use strict";
const cc=document.getElementById("combatCanvas"),cg=cc.getContext("2d",{alpha:false});
const tc=document.getElementById("townCanvas"),tg=tc.getContext("2d",{alpha:false});
cg.imageSmoothingEnabled=false;tg.imageSmoothingEnabled=false;
const $=id=>document.getElementById(id);
addEventListener("error",e=>{
  const box=document.getElementById("runtimeError");
  if(box){box.textContent="GAME ERROR: "+(e.message||"Unknown error")+"\nReload the file or use Reset Game.";box.classList.add("show")}
});

const AUDIO_PREF_KEY="ROJ_audio_v1";
const AUDIO_SETTINGS_KEY="ROJ_audio_settings_v1";
const AUDIO_DEFAULTS={musicVolume:94,sfxVolume:72,reverb:28,scoreEnergy:92,scoreVoice:"adaptive",dynamicScore:true};
let audioSettings=(()=>{
  try{return Object.assign({},AUDIO_DEFAULTS,JSON.parse(localStorage.getItem(AUDIO_SETTINGS_KEY)||"{}"))}
  catch(e){return Object.assign({},AUDIO_DEFAULTS)}
})();
let audioMode=(()=>{
  try{
    const n=Number(localStorage.getItem(AUDIO_PREF_KEY));
    return Number.isFinite(n)?Math.max(0,Math.min(2,n|0)):0;
  }catch(e){return 0}
})();
let gameAudio=null;

class JaffaAudio{
  constructor(){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)throw new Error("Web Audio is unavailable");
    this.ctx=new AC({latencyHint:"interactive"});
    this.master=this.ctx.createGain();
    this.musicBus=this.ctx.createGain();
    this.sfxBus=this.ctx.createGain();
    this.reverbBus=this.ctx.createGain();
    this.compressor=this.ctx.createDynamicsCompressor();
    this.filter=this.ctx.createBiquadFilter();
    this.reverb=this.ctx.createConvolver();

    this.master.gain.value=.84;
    this.musicBus.gain.value=.56;
    this.sfxBus.gain.value=.70;
    this.reverbBus.gain.value=.18;
    this.compressor.threshold.value=-16;
    this.compressor.knee.value=10;
    this.compressor.ratio.value=5;
    this.compressor.attack.value=.003;
    this.compressor.release.value=.16;
    this.filter.type="lowpass";
    this.filter.frequency.value=10500;
    this.filter.Q.value=.28;
    this.reverb.buffer=this.makeImpulse(1.35,2.7);

    this.musicBus.connect(this.filter);
    this.sfxBus.connect(this.filter);
    this.reverbBus.connect(this.reverb);
    this.reverb.connect(this.filter);
    this.filter.connect(this.compressor);
    this.compressor.connect(this.master);
    this.master.connect(this.ctx.destination);

    this.noiseBuffer=this.makeNoise(.55);
    this.musicClock=.05;
    this.musicStep=0;
    this.musicMode="";
    this.lastSfx={};
    this.enabled=true;
    this.applyMode(false);
  }
  makeNoise(seconds){
    const n=Math.max(1,Math.floor(this.ctx.sampleRate*seconds));
    const b=this.ctx.createBuffer(1,n,this.ctx.sampleRate),d=b.getChannelData(0);
    for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
    return b;
  }
  makeImpulse(seconds,decay){
    const n=Math.max(1,Math.floor(this.ctx.sampleRate*seconds));
    const b=this.ctx.createBuffer(2,n,this.ctx.sampleRate);
    for(let c=0;c<2;c++){
      const d=b.getChannelData(c);
      for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,decay);
    }
    return b;
  }
  resume(){
    if(this.ctx.state!=="running")return this.ctx.resume().catch(()=>{});
    return Promise.resolve();
  }
  musicGain(){return .68*Math.pow(Math.max(0,audioSettings.musicVolume)/100,1.12)}
  sfxGain(){return .88*Math.pow(Math.max(0,audioSettings.sfxVolume)/100,1.08)}
  reverbGain(){return .34*Math.pow(Math.max(0,audioSettings.reverb)/100,1.15)}
  applyMode(save=true){
    const now=this.ctx.currentTime;
    const musicOn=audioMode===0;
    const sfxOn=audioMode<2;
    this.musicBus.gain.setTargetAtTime(musicOn?this.musicGain():.0001,now,.035);
    this.sfxBus.gain.setTargetAtTime(sfxOn?this.sfxGain():.0001,now,.025);
    this.reverbBus.gain.setTargetAtTime(audioMode<2?this.reverbGain():.0001,now,.035);
    if(save){try{localStorage.setItem(AUDIO_PREF_KEY,String(audioMode))}catch(e){}}
    updateAudioButton();
  }
  midiFreq(m){return 440*Math.pow(2,(m-69)/12)}
  rateLimit(key,gap){
    const now=this.ctx.currentTime,last=this.lastSfx[key]||-99;
    if(now-last<gap)return false;
    this.lastSfx[key]=now;return true;
  }
  oscillator(freq,dur,type="sine",gain=.1,sweep=1,bus=this.sfxBus,when=0){
    if(audioMode===2&&bus===this.sfxBus)return;
    const t=this.ctx.currentTime+when,o=this.ctx.createOscillator(),g=this.ctx.createGain();
    o.type=type;o.frequency.setValueAtTime(Math.max(20,freq),t);
    if(sweep!==1)o.frequency.exponentialRampToValueAtTime(Math.max(20,freq*sweep),t+dur);
    g.gain.setValueAtTime(.0001,t);
    g.gain.exponentialRampToValueAtTime(Math.max(.0002,gain),t+.005);
    g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g);g.connect(bus);o.start(t);o.stop(t+dur+.03);
    o.onended=()=>{try{o.disconnect();g.disconnect()}catch(e){}};
  }
  noise(dur=.09,gain=.08,frequency=1800,when=0){
    if(audioMode>=2)return;
    const t=this.ctx.currentTime+when,s=this.ctx.createBufferSource(),bp=this.ctx.createBiquadFilter(),g=this.ctx.createGain();
    s.buffer=this.noiseBuffer;bp.type="bandpass";bp.frequency.value=frequency;bp.Q.value=.72;
    g.gain.setValueAtTime(Math.max(.0002,gain),t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    s.connect(bp);bp.connect(g);g.connect(this.sfxBus);s.start(t,0,Math.min(dur,this.noiseBuffer.duration));s.stop(t+dur+.02);
    s.onended=()=>{try{s.disconnect();bp.disconnect();g.disconnect()}catch(e){}};
  }
  piano(midi,dur=.8,vel=.12,style="warm",when=0){
    if(audioMode!==0)return;
    const t=this.ctx.currentTime+when,f=this.midiFreq(midi),g=this.ctx.createGain(),filter=this.ctx.createBiquadFilter();
    filter.type="lowpass";filter.Q.value=.45;filter.frequency.value=style==="glass"?7000:style==="felt"?2600:4300;
    const partials=style==="glass"?[[1,"sine",.52],[2,"sine",.19],[3,"sine",.07]]:
      style==="felt"?[[1,"triangle",.58],[1,"sine",.18],[2,"sine",.05]]:
      [[1,"triangle",.52],[1,"sine",.28],[2,"sine",.08]];
    const nodes=[];
    for(const [ratio,type,amp] of partials){
      const o=this.ctx.createOscillator(),pg=this.ctx.createGain();
      o.type=type;o.frequency.value=f*ratio;pg.gain.value=amp;
      o.connect(pg);pg.connect(filter);o.start(t);o.stop(t+dur+.55);nodes.push([o,pg]);
    }
    filter.connect(g);g.connect(this.musicBus);g.connect(this.reverbBus);
    const attack=style==="glass"?.004:.012,peak=Math.max(.002,vel);
    g.gain.setValueAtTime(.0001,t);
    g.gain.exponentialRampToValueAtTime(peak,t+attack);
    g.gain.exponentialRampToValueAtTime(Math.max(.0001,peak*.34),t+Math.min(.5,dur*.46));
    g.gain.exponentialRampToValueAtTime(.0001,t+dur+.42);
    nodes[0][0].onended=()=>{
      try{for(const [o,pg] of nodes){o.disconnect();pg.disconnect()}filter.disconnect();g.disconnect()}catch(e){}
    };
  }
  chord(notes,dur,vel,style="warm"){
    notes.forEach((m,i)=>this.piano(m,dur,vel*(i===0?1:.78),style,i*.018));
  }
  musicPattern(mode){
    const patterns={
      prep:{tempo:82,prog:[50,46,53,48],scale:[0,3,5,7,10,12,15,17],style:"warm"},
      battle:{tempo:98,prog:[50,48,46,45],scale:[0,3,7,5,10,7,3,12],style:"felt"},
      boss:{tempo:112,prog:[50,49,46,45],scale:[0,1,7,6,10,7,1,12],style:"felt"},
      city:{tempo:76,prog:[53,50,46,48],scale:[0,4,7,9,12,9,7,4],style:"glass"},
      night:{tempo:88,prog:[50,45,46,48],scale:[0,3,7,10,7,5,3,12],style:"glass"}
    };
    return patterns[mode]||patterns.prep;
  }
  playMusicStep(mode){
    const p=this.musicPattern(mode),step=this.musicStep++%16,root=p.prog[Math.floor(step/4)%p.prog.length];
    const tone=p.scale[step%p.scale.length];
    const energy=Math.max(.35,Math.min(1.3,audioSettings.scoreEnergy/100));
    const intensity=(mode==="boss"?.12:mode==="battle"?.095:mode==="city"?.085:.075)*energy;
    const voice=audioSettings.scoreVoice==="adaptive"?p.style:audioSettings.scoreVoice;
    if(step%2===0)this.piano(root+12+tone,.52,intensity,voice);
    if(step%4===0){
      const triad=mode==="city"?[root,root+4,root+7]:[root,root+3,root+7];
      this.chord(triad,1.25,intensity*.82,voice);
      this.piano(root-12,.78,intensity*.78,audioSettings.scoreVoice==="adaptive"?"felt":voice);
    }
    if((mode==="battle"||mode==="boss")&&step%2===1)this.piano(root-5,.28,intensity*.48,audioSettings.scoreVoice==="adaptive"?"felt":voice);
  }
  update(dt){
    if(!this.enabled)return;
    const active=started&&!paused&&audioMode===0;
    const target=active?this.musicGain():.0001;
    this.musicBus.gain.setTargetAtTime(target,this.ctx.currentTime,.08);
    this.sfxBus.gain.setTargetAtTime(audioMode<2?this.sfxGain():.0001,this.ctx.currentTime,.08);
    this.reverbBus.gain.setTargetAtTime(audioMode<2?this.reverbGain():.0001,this.ctx.currentTime,.08);
    if(!active)return;
    const mode=!audioSettings.dynamicScore?"prep":cityFocus?"city":phase==="prep"?"prep":plan&&plan.boss?"boss":weather.kind==="blackout"?"night":"battle";
    if(mode!==this.musicMode){this.musicMode=mode;this.musicStep=0;this.musicClock=.03}
    const tempo=this.musicPattern(mode).tempo;
    const interval=60/tempo/2;
    this.musicClock-=dt;
    if(this.musicClock<=0){
      this.musicClock+=interval;
      this.playMusicStep(mode);
    }
  }
  event(name,value=1){
    if(audioMode>=2)return;
    this.resume();
    switch(name){
      case "ui":
        if(this.rateLimit("ui",.035)){this.oscillator(520,.035,"square",.025,1.25);this.oscillator(790,.025,"sine",.016,.92)}
        break;
      case "deny":
        if(this.rateLimit("deny",.16)){this.oscillator(150,.13,"square",.07,.72);this.noise(.06,.025,520)}
        break;
      case "start":
        this.chord([50,53,57,62],1.6,.13,"warm");
        [62,65,69,74].forEach((m,i)=>this.piano(m,.8,.1,"glass",.12+i*.09));
        break;
      case "wave":
        this.oscillator(92,.35,"triangle",.12,.72);this.noise(.17,.08,820);
        [50,53,57].forEach((m,i)=>this.piano(m,.75,.085,"felt",i*.035));
        break;
      case "boss":
        this.oscillator(58,.65,"sawtooth",.14,.52);this.noise(.3,.12,430);
        break;
      case "victory":
        [50,53,57,62,65].forEach((m,i)=>this.piano(m,.95,.11,"glass",i*.085));
        break;
      case "breach":
        this.oscillator(90,.7,"sawtooth",.17,.38);this.noise(.38,.14,360);
        break;
      case "place":
        this.oscillator(value==="wire"?360:260,.065,"triangle",.045,1.5);this.noise(.045,.025,1200);
        break;
      case "mark":
        this.oscillator(720,.08,"sine",.05,1.35);this.oscillator(1080,.07,"sine",.03,.92,.04);
        break;
      case "shield":
        this.noise(.11,.08,3600);this.oscillator(850,.13,"square",.055,.45);
        break;
      case "kill":
        if(this.rateLimit("kill",.045)){this.oscillator(value==="boss"?82:130,.09,"sawtooth",value==="boss"?.11:.035,.55);this.noise(.055,value==="boss"?.09:.025,650)}
        break;
      case "blast":
        if(this.rateLimit("blast",.07)){this.oscillator(72,.38,"sine",Math.min(.2,.09+value*.005),.35);this.noise(.22,Math.min(.18,.07+value*.004),420)}
        break;
      case "repair":
        [520,660,790].forEach((f,i)=>this.oscillator(f,.12,"triangle",.035,1.08,i*.055));
        break;
      case "supply":
        this.oscillator(280,.34,"triangle",.06,.65);this.oscillator(560,.15,"sine",.035,1.15,.2);
        break;
      case "bells":
        [523,659,784].forEach((f,i)=>{this.oscillator(f,1.05,"sine",.065,1,i*.09);this.oscillator(f*2.01,.72,"sine",.022,1,i*.09)});
        break;
      case "air":
        this.noise(.42,.075,1250);this.oscillator(180,.7,"sawtooth",.055,1.7);
        break;
      case "upgrade":
        [53,57,60,65].forEach((m,i)=>this.piano(m,.8,.105,"glass",i*.065));
        break;
      case "festival":
        [60,64,67,72,76].forEach((m,i)=>this.piano(m,.72,.1,"glass",i*.055));
        break;
      case "objective":
        [57,62,65].forEach((m,i)=>this.piano(m,.75,.09,"warm",i*.065));
        break;
    }
  }
  shoot(kind){
    if(audioMode>=2)return;
    const key=kind==="bullet"||kind==="burst"||kind==="volley"?"smallshot":kind;
    const gap=key==="smallshot"?.045:key==="shell"?.12:.09;
    if(!this.rateLimit(key,gap))return;
    if(kind==="bullet"||kind==="burst"||kind==="volley"){
      this.noise(.038,.032,2500);this.oscillator(260,.045,"square",.025,.58);
    }else if(kind==="bolt"||kind==="stone"){
      this.oscillator(560,.055,"triangle",.032,.6);this.noise(.025,.016,3100);
    }else if(kind==="rocket"||kind==="mortar"||kind==="bottle"){
      this.noise(.19,.055,760);this.oscillator(kind==="rocket"?170:120,.28,"sawtooth",.055,.45);
    }else{
      this.noise(.065,.06,1600);this.oscillator(105,.13,"triangle",.065,.45);
    }
  }
}


function saveAudioSettings(){
  try{localStorage.setItem(AUDIO_SETTINGS_KEY,JSON.stringify(audioSettings))}catch(e){}
}
function syncAudioSettingsUI(){
  const values=[
    ["musicVolumeSlider","musicVolumeValue","musicVolume"],
    ["sfxVolumeSlider","sfxVolumeValue","sfxVolume"],
    ["reverbSlider","reverbValue","reverb"],
    ["scoreEnergySlider","scoreEnergyValue","scoreEnergy"]
  ];
  for(const [slider,value,key] of values){
    const s=document.getElementById(slider),o=document.getElementById(value);
    if(s)s.value=audioSettings[key];
    if(o)o.textContent=Math.round(audioSettings[key]);
  }
  const voice=document.getElementById("scoreVoiceSelect");
  if(voice)voice.value=audioSettings.scoreVoice;
  document.getElementById("dynamicScoreOn")?.classList.toggle("on",!!audioSettings.dynamicScore);
  document.getElementById("dynamicScoreOff")?.classList.toggle("on",!audioSettings.dynamicScore);
}
function applyAudioSettings(){
  saveAudioSettings();
  if(gameAudio)gameAudio.applyMode(false);
  syncAudioSettingsUI();
}
function openAudioSettings(){
  ensureGameAudio()?.resume();
  syncAudioSettingsUI();
  const panel=document.getElementById("audioSettingsOverlay");
  panel.classList.add("show");panel.setAttribute("aria-hidden","false");
  gameAudio?.event("ui");
}
function closeAudioSettings(){
  const panel=document.getElementById("audioSettingsOverlay");
  panel.classList.remove("show");panel.setAttribute("aria-hidden","true");
  gameAudio?.event("ui");
}
function testAudioMusic(){
  const a=ensureGameAudio();if(!a)return;
  a.resume();
  const oldMode=audioMode;
  if(audioMode===2)audioMode=0;
  a.applyMode(false);
  [50,53,57,62,65,69].forEach((m,i)=>a.piano(m,.9,.12+audioSettings.scoreEnergy/1000,audioSettings.scoreVoice==="adaptive"?"warm":audioSettings.scoreVoice,i*.085));
  setTimeout(()=>{audioMode=oldMode;a.applyMode(false);updateAudioButton()},900);
}
function setLoudAudioDefaults(){
  audioSettings=Object.assign({},AUDIO_DEFAULTS);
  applyAudioSettings();
  testAudioMusic();
}

function updateAudioButton(){
  const b=document.getElementById("audioToggle");
  if(!b)return;
  b.classList.toggle("sfxOnly",audioMode===1);
  b.classList.toggle("off",audioMode===2);
  b.textContent=audioMode===0?"AUDIO FULL":audioMode===1?"SFX ONLY":"AUDIO OFF";
}
function ensureGameAudio(){
  if(gameAudio)return gameAudio;
  try{
    gameAudio=new JaffaAudio();
    gameAudio.applyMode(false);
    return gameAudio;
  }catch(e){
    audioMode=2;updateAudioButton();
    const b=document.getElementById("audioToggle");
    if(b){b.textContent="NO AUDIO";b.disabled=true}
    return null;
  }
}
function cycleAudio(){
  audioMode=(audioMode+1)%3;
  const a=ensureGameAudio();
  if(a){a.resume();a.applyMode(true);if(audioMode<2)a.event("ui")}
  else updateAudioButton();
}


let CW=0,CH=0,TW=0,TH=0,DPR=1,last=performance.now();
let started=false,paused=false,time=0,gameSpeed=1,focusLane=-1,townPage=0,trapPage=0,cityFocus=false,cityAutoBuild=false,cityBuildClock=0,cityUIClock=0;
let phase="prep",phaseTime=11,wave=1,quota=12,spawned=0,killed=0,spawnClock=0;
let scrap=520,blocks=7,damage=24,fireRate=.28,crew=4;
let tool="mark",marked=null,fireClock=0,rocketCd=0,persianCd=0,cannonCd=0,supplyCd=0,repairCd=0,volleyCd=0,rallyCd=0,rallyTime=0,bellsCd=0,bellsTime=0,mortarClock=1.4,repeaterClock=.7;
let shake=0,particlesBudget=112,cursor={x:0,y:0,inside:false},slingClock=1.7,bottleClock=4.5,sewerEventDone=false,objective=null,weather={kind:'clear',name:'CLEAR',bonus:0},achievements=[],townGrowthKind='',townGrowthT=0,townSparkles=[],cityMilestoneTier=0,cityBirds=[],townBuildingHitboxes=[],townSelectedKind='',townSelectT=0,festivalT=0,townServiceFx=[],cityConvoys=[];
let combo=0,comboT=0,comboRewardTier=0,bestCombo=0,marketTick=0,saveClock=0,nextRatId=1,totalKills=0,perfectWave=true,perfectStreak=0,campaignCleared=false,districtRank=0,orderPicks=0,placedThisWave=0,markedKillsThisWave=0,shieldBreaksThisWave=0,packKillsThisWave=0,airCallsThisWave=0,maxComboWave=0,clinicClock=0,bakeryClock=0,waterClock=0,archiveClock=0,convoyClock=0;
let foundryLevel=1,carpenterLevel=1,volunteersLevel=2,marketLevel=1,armoryLevel=0,quarterLevel=0,clinicLevel=0,bakeryLevel=0,lookoutLevel=0,gardensLevel=0,waterLevel=0,archiveLevel=0;let trapDurability=.12,salvageBonus=.18,explosiveBonus=.08,prepBonus=2,critBonus=.02,cooldownBonus=.04;
const laneWallMax=[125,125,125],laneWalls=[125,125,125];
let plan=null;
const rats=[],shots=[],traps=[],burnZones=[],slowZones=[],fx=[],decals=[],workers=[],airstrikes=[],airbombs=[],streetBlasts=[],supplies=[],sewerHoles=[];

const FUN_HP=.76,FUN_SPEED=.88,FUN_DAMAGE=.72,FUN_REWARD=1.45;
const typeStats={
  scab:{hp:44,speed:58,dmg:10,scale:.90},
  hound:{hp:38,speed:83,dmg:8,scale:.84},
  plague:{hp:68,speed:43,dmg:13,scale:1.00},
  bomber:{hp:56,speed:50,dmg:54,scale:.95},
  shaman:{hp:86,speed:35,dmg:7,scale:1.02},
  brute:{hp:200,speed:28,dmg:32,scale:1.26},
  ironback:{hp:155,speed:31,dmg:20,scale:1.16},
  burrower:{hp:78,speed:48,dmg:17,scale:.98},
  screecher:{hp:102,speed:39,dmg:12,scale:1.04},
  packrat:{hp:76,speed:44,dmg:13,scale:1.02},
  shieldrat:{hp:118,speed:34,dmg:18,scale:1.12},
  splitter:{hp:112,speed:36,dmg:15,scale:1.08},
  sapper:{hp:94,speed:42,dmg:16,scale:1.03},
  torchrat:{hp:88,speed:45,dmg:15,scale:1.02},
  carrier:{hp:145,speed:30,dmg:20,scale:1.18},
  claimrat:{hp:72,speed:36,dmg:10,scale:1.04},
  tunnelking:{hp:980,speed:21,dmg:42,scale:1.66},
  queen:{hp:760,speed:18,dmg:46,scale:1.58}
};
const laneNames=["REAR","CENTER","FRONT"];
const laneScale=[.80,.94,1.08];
const PLANS=[
  {name:"SCAB FLOOD",desc:"COMMON RATS PRESS EVERY LANE",weights:{scab:70,hound:18,plague:7,bomber:5},gap:.78},
  {name:"HOUND RUN",desc:"FAST LEAPERS TEST THE FENCES",weights:{hound:58,scab:24,plague:8,bomber:10},gap:.64},
  {name:"PLAGUE SCREEN",desc:"DISEASE AND SHAMANS ADVANCE TOGETHER",weights:{plague:44,shaman:18,scab:24,brute:6,bomber:8},gap:.9},
  {name:"BOMBER COLUMN",desc:"BOMBERS HIDE BEHIND HEAVY RATS",weights:{bomber:32,brute:17,ironback:12,scab:25,hound:8,shaman:6},gap:.92,night:true},
  {name:"IRONBACK PUSH",desc:"RUSTED ARMOR COVERS THE WHOLE ADVANCE",weights:{ironback:44,brute:15,scab:21,plague:10,bomber:10},gap:.96},
  {name:"BURROW LINE",desc:"DIGGERS CROSS THE FIRING LINE UNDERGROUND",weights:{burrower:48,scab:22,hound:12,plague:10,ironback:8},gap:.82},
  {name:"SCREECH PACK",desc:"SCREECHERS DRIVE WHOLE LANES FORWARD",weights:{screecher:32,hound:28,scab:20,brute:10,bomber:10},gap:.76},
  {name:"LOOT TRAIN",desc:"PACK RATS CARRY EXTRA SALVAGE",weights:{packrat:42,scab:24,ironback:12,plague:12,hound:10},gap:.86},
  {name:"SHIELD WALL",desc:"ARMORED SHIELDS COVER THE FORMATION",weights:{shieldrat:38,ironback:18,scab:20,plague:10,hound:8,bomber:6},gap:.91},
  {name:"SPLITTER SWARM",desc:"LARGE RATS BREAK INTO SMALLER ATTACKERS",weights:{splitter:42,scab:20,hound:16,bomber:10,plague:12},gap:.82},
  {name:"SAPPER RAID",desc:"TOOL-CARRYING RATS ATTACK THE DEFENSES",weights:{sapper:40,scab:22,shieldrat:12,hound:12,bomber:8,plague:6},gap:.84},
  {name:"TORCH RUN",desc:"FIRE-CARRYING RATS BURN THROUGH DEFENSES",weights:{torchrat:38,hound:20,scab:18,sapper:10,shieldrat:8,bomber:6},gap:.80},
  {name:"BROOD CARRIERS",desc:"HEAVY CARRIERS RELEASE SMALLER RATS",weights:{carrier:34,scab:22,ironback:14,plague:12,hound:10,sapper:8},gap:.92},
  {name:"CLAIM STAKES",desc:"WRETCHED CLAIM RATS CARRY MAPS AND STOLEN MARKERS",weights:{claimrat:38,scab:24,hound:14,sapper:10,shieldrat:8,bomber:6},gap:.96}
];
function planForWave(w){
  if(w%15===0)return{
    name:"TUNNEL KING",
    desc:"BOSS WAVE — THE GREAT BURROWER SURFACES INSIDE THE YARD",
    weights:{burrower:34,sapper:18,scab:18,torchrat:12,ironback:10,bomber:8},
    gap:.82,boss:true,bossCount:1,bossType:"tunnelking",night:true
  };
  if(w%10===0)return{
    name:"TWIN NESTS",
    desc:"BOSS WAVE — TWO QUEENS ENTER THE YARD",
    weights:{scab:30,plague:22,hound:16,bomber:10,ironback:10,carrier:12},
    gap:.86,boss:true,bossCount:2,bossType:"queen",night:true
  };
  if(w%5===0)return{
    name:"NEST QUEEN",
    desc:"BOSS WAVE — DESTROY THE BROOD MOTHER",
    weights:{scab:31,plague:20,hound:16,bomber:10,ironback:11,carrier:12},
    gap:.9,boss:true,bossCount:1,bossType:"queen",night:w%10===0
  };
  const p={...PLANS[(w-1)%PLANS.length]};
  if(w%4===0)p.night=true;
  return p;
}
function weightedType(weights){
  const entries=Object.entries(weights),total=entries.reduce((s,e)=>s+e[1],0);
  let r=Math.random()*total;
  for(const [name,w] of entries){r-=w;if(r<=0)return name}
  return entries[0][0];
}
plan=planForWave(1);

function resize(){
  DPR=Math.min(1.45,devicePixelRatio||1);
  CW=cc.clientWidth;CH=cc.clientHeight;TW=tc.clientWidth;TH=tc.clientHeight;
  cc.width=Math.floor(CW*DPR);cc.height=Math.floor(CH*DPR);tc.width=Math.floor(TW*DPR);tc.height=Math.floor(TH*DPR);
  cg.setTransform(DPR,0,0,DPR,0,0);tg.setTransform(DPR,0,0,DPR,0,0);
  cg.imageSmoothingEnabled=false;tg.imageSmoothingEnabled=false;
  cursor.x=CW*.6;cursor.y=laneY(1,CW*.6);
}
addEventListener("resize",resize);resize();


function weatherForWave(w){
  if(w%9===0)return{kind:"blackout",name:"BLACKOUT",bonus:.18,desc:"LATER FIRING LINE · HIGHER REWARD"};
  if(w%8===0)return{kind:"dust",name:"DUST WIND",bonus:.13,desc:"SHORTER SIGHT · HIGHER REWARD"};
  if(w%6===0)return{kind:"rain",name:"RAIN",bonus:.09,desc:"RATS SLOW · FIRE WEAKENS"};
  return{kind:"clear",name:"CLEAR",bonus:0,desc:"NORMAL CONDITIONS"};
}
function objectiveForWave(w){
  const kind=["build","marked","combo","shield","persians","pack","walls"][(w-1)%7];
  const bonus=45+w*4;
  if(kind==="build")return{kind,goal:3,progress:0,bonus,label:"BUILD 3 DEFENSES",done:false};
  if(kind==="marked")return{kind,goal:3,progress:0,bonus,label:"3 PRIORITY KILLS",done:false};
  if(kind==="combo")return{kind,goal:10,progress:0,bonus,label:"REACH COMBO 10",done:false};
  if(kind==="shield")return{kind,goal:2,progress:0,bonus,label:"BREAK 2 SHIELDS",done:false};
  if(kind==="persians")return{kind,goal:1,progress:0,bonus,label:"CALL THE PERSIANS",done:false};
  if(kind==="pack")return{kind,goal:1,progress:0,bonus,label:"DESTROY A PACK RAT",done:false};
  return{kind:"walls",goal:65,progress:0,bonus,label:"KEEP ALL WALLS ABOVE 65%",done:false};
}
function objectiveEvent(kind,value=1){
  if(!objective||phase!=="wave"||objective.done)return;
  if(objective.kind!==kind)return;
  if(kind==="combo")objective.progress=Math.max(objective.progress,value);
  else objective.progress+=value;
  if(objective.progress>=objective.goal){
    objective.done=true;
    note("OBJECTIVE COMPLETE");
    gameAudio?.event("objective");
    buzz([14,16,28]);
  }
}
function finishObjective(){
  if(!objective)return 0;
  if(objective.kind==="walls"){
    const lowest=Math.min(...laneWalls.map((v,i)=>v/laneWallMax[i]*100));
    objective.progress=Math.floor(lowest);
    objective.done=lowest>=objective.goal;
  }
  if(objective.done){
    const reward=Math.ceil(objective.bonus*(1+salvageBonus)*(1+archiveLevel*.08));
    note("OBJECTIVE BONUS +"+reward);
    return reward;
  }
  note("OBJECTIVE MISSED");
  return 0;
}
function unlockAchievement(key,title){
  if(achievements.includes(key))return;
  achievements.push(key);
  note("RIBBON: "+title);
  buzz([12,16,30,16]);
  saveGame();
}

function wallX(){return Math.max(112,CW*.135)}
function engagementX(){
  let x=Math.max(wallX()+180,CW*.72)+lookoutLevel*18;
  if(weather.kind==="blackout")x-=72;
  else if(weather.kind==="dust")x-=38;
  return Math.max(wallX()+155,Math.min(CW-65,x));
}
function engageableRats(){
  let live=rats.filter(r=>!r.dead&&!r.submerged&&r.x<=engagementX());
  if(focusLane>=0){
    const focused=live.filter(r=>r.lane===focusLane);
    if(focused.length)live=focused;
  }
  return live;
}
function densestTarget(){
  const live=engageableRats();
  let best=null,bestScore=-1;
  for(const r of live){
    let score=0;
    for(const q of live)if(q.lane===r.lane&&Math.abs(q.x-r.x)<105)score++;
    if(r.marked)score+=3;
    if(score>bestScore){bestScore=score;best=r}
  }
  return best;
}
function farthestTarget(){
  const live=engageableRats();
  let best=null;
  for(const r of live)if(!best||r.x>best.x)best=r;
  return best;
}

const TRAP_COST={wire:12,mine:20,oil:28,spikes:16,caltrops:10,snare:18,decoy:22,boltpost:34,sandbags:30,flamebarrel:26,pitfall:24,tripbell:18,mint:14,olive:20,citrus:22,fruitcart:28};
function trapBand(type){
  if(type==="wire"||type==="tripbell")return 0;
  if(type==="boltpost"||type==="flamebarrel"||type==="mint")return 1;
  if(type==="spikes"||type==="sandbags"||type==="snare"||type==="decoy"||type==="fruitcart")return 2;
  return 3;
}
function trapYOffset(type){
  if(type==="wire"||type==="tripbell")return -28;
  if(type==="boltpost")return -20;
  if(type==="flamebarrel"||type==="mint")return -14;
  if(type==="sandbags"||type==="decoy"||type==="fruitcart")return -4;
  if(type==="spikes"||type==="snare")return 2;
  if(type==="mine"||type==="oil"||type==="pitfall"||type==="caltrops"||type==="olive"||type==="citrus")return 14;
  return 0;
}
function trapY(type,lane,x){return laneY(lane,x)+trapYOffset(type)}
function trapSpacing(type){
  return type==="wire"?24:
    type==="caltrops"?16:
    type==="mint"?18:
    type==="snare"?20:
    type==="mine"?20:
    type==="olive"?20:
    type==="citrus"?22:
    type==="pitfall"?24:
    type==="tripbell"?24:
    type==="spikes"?22:
    type==="decoy"?28:
    type==="fruitcart"?30:
    type==="flamebarrel"?26:
    type==="sandbags"?30:
    type==="boltpost"?22:22;
}
function canPlaceTrap(type,lane,x){
  const sameBand=trapBand(type), spacing=trapSpacing(type);
  for(const t of traps){
    if(t.used||t.lane!==lane)continue;
    const dx=Math.abs(t.x-x), same=trapBand(t.type)===sameBand;
    if(same){
      if(dx<Math.max(spacing,trapSpacing(t.type))*0.52)return false;
    }else{
      if(dx<8)return false;
    }
  }
  return true;
}

function laneY(lane,x=0){
  const bases=[.585,.705,.825];
  return CH*bases[lane]+Math.sin(x*.012+lane*.8)*5+Math.sin(x*.033)*2;
}
function laneAt(y){
  let best=0,bd=Infinity;
  for(let i=0;i<3;i++){const d=Math.abs(y-laneY(i,CW*.55));if(d<bd){bd=d;best=i}}
  return best;
}
function buzz(v){try{navigator.vibrate&&navigator.vibrate(v)}catch(e){}}
function note(t){const n=$("notice");n.textContent=t;n.classList.add("show");clearTimeout(n._t);n._t=setTimeout(()=>n.classList.remove("show"),1100)}
function spend(n){if(scrap<n){note("NOT ENOUGH SALVAGE");buzz([18,28,18]);gameAudio?.event("deny");return false}scrap-=n;return true}
function actionCost(base){return Math.max(4,Math.ceil(base*.78*(1-quarterLevel*.055)))}
function actionCooldown(base){return Math.max(base*.46,base*(1-quarterLevel*.07-cooldownBonus))}
function prepDuration(){return 11+prepBonus+gardensLevel*.6}

const ORDER_POOL=[
  {key:"stakes",name:"HARDWOOD STAKES",desc:"+18% durability for newly built traps."},
  {key:"salvage",name:"SALVAGE CREWS",desc:"+12% salvage from kills and held waves."},
  {key:"powder",name:"POWDER STORES",desc:"+15% rocket, mortar, mine, and air-strike damage."},
  {key:"watch",name:"LONG WATCH",desc:"+2 seconds of preparation before each wave."},
  {key:"shots",name:"SHARPSHOOTERS",desc:"+3.5% critical-hit chance for direct weapons."},
  {key:"hands",name:"FAST HANDS",desc:"Action buttons rearm 7% faster."},
  {key:"bricks",name:"RESERVE BRICKS",desc:"+1 block and stronger walls immediately."},
  {key:"drill",name:"RIFLE DRILL",desc:"+2 damage and slightly faster main fire."}
];
function orderNeeded(){return Math.floor((wave-1)/3)>orderPicks}
function applyBattleOrder(key){
  if(key==="stakes")trapDurability+=.18;
  else if(key==="salvage")salvageBonus+=.12;
  else if(key==="powder")explosiveBonus+=.15;
  else if(key==="watch")prepBonus+=2;
  else if(key==="shots")critBonus+=.035;
  else if(key==="hands")cooldownBonus+=.07;
  else if(key==="bricks"){
    blocks++;
    for(let i=0;i<3;i++){laneWallMax[i]+=8;laneWalls[i]=Math.min(laneWallMax[i],laneWalls[i]+18)}
  }else if(key==="drill"){
    damage+=2;fireRate=Math.max(.20,fireRate*.96);
  }
  orderPicks++;
  $("orderModal").classList.remove("show");
  $("orderModal").setAttribute("aria-hidden","true");
  paused=false;last=performance.now();
  const chosen=ORDER_POOL.find(o=>o.key===key);
  note(chosen?chosen.name:"BATTLE ORDER RECEIVED");gameAudio?.event("upgrade");
  saveGame();hud();buzz([16,18,32]);
  if(orderNeeded())setTimeout(showBattleOrder,220);
}
function showBattleOrder(){
  if(!started||!orderNeeded())return;
  paused=true;
  const start=(orderPicks*3+wave)%ORDER_POOL.length;
  const count=Math.min(5,3+Math.floor(archiveLevel/2));
  const offsets=[0,2,5,7,1];
  const picks=[];
  for(let i=0;i<count;i++)picks.push(ORDER_POOL[(start+offsets[i])%ORDER_POOL.length]);
  $("orderChoices").style.gridTemplateColumns=count>=4?"repeat(2,1fr)":"repeat(3,1fr)";
  $("orderChoices").innerHTML=picks.map(o=>
    '<button class="orderChoice" data-order="'+o.key+'"><strong>'+o.name+'</strong><span>'+o.desc+'</span></button>'
  ).join("");
  $("orderModal").classList.add("show");
  $("orderModal").setAttribute("aria-hidden","false");
}
$("orderChoices").addEventListener("click",e=>{
  const b=e.target.closest("[data-order]");
  if(b)applyBattleOrder(b.dataset.order);
});
function hud(){
  const total=laneWalls[0]+laneWalls[1]+laneWalls[2],max=laneWallMax[0]+laneWallMax[1]+laneWallMax[2];
  $("scrap").textContent=Math.floor(scrap);
  $("wall").textContent=Math.max(0,Math.ceil(total/max*100))+"%";
  $("blocks").textContent=blocks;
  $("wave").textContent=(phase==="prep"?"PREP ":"WAVE ")+wave;
  $("phaseText").textContent=phase==="prep"?"PREP: "+plan.name:plan.name;
  $("planBadge").textContent=(phase==="prep"?"NEXT: ":"ACTIVE: ")+plan.name;
  const autoTarget=currentTarget();
  $("targetBadge").textContent=autoTarget&&!autoTarget.dead?("TARGET: "+laneNames[autoTarget.lane]+" "+autoTarget.type.toUpperCase()):"TARGET: NONE";
  if(persianCd>0)$("arsenalBadge").textContent="PERSIANS "+Math.ceil(persianCd)+"s · CANNON "+Math.ceil(cannonCd)+"s · BELLS "+Math.ceil(bellsCd)+"s";
  else if(cannonCd>0||bellsCd>0)$("arsenalBadge").textContent="PERSIANS READY · CANNON "+Math.ceil(cannonCd)+"s · BELLS "+Math.ceil(bellsCd)+"s";
  else $("arsenalBadge").textContent="PERSIANS · CANNON · BELLS READY";

  const obj=objective||objectiveForWave(wave);
  const progress=obj.kind==="walls"?(phase==="wave"?Math.floor(Math.min(...laneWalls.map((v,i)=>v/laneWallMax[i]*100))):0):obj.progress;
  $("objectiveBadge").textContent=(obj.done?"OBJECTIVE COMPLETE: ":"OBJECTIVE: ")+obj.label+(obj.kind==="walls"?" · "+progress+"%":" · "+Math.min(progress,obj.goal)+"/"+obj.goal);
  $("weatherBadge").textContent="WEATHER: "+weather.name+" · "+weather.desc;

  $("campaignBadge").innerHTML=campaignCleared?("ENDLESS<br>WAVE "+wave):("RUN<br>"+Math.min(wave,30)+" / 30");
  $("perfectBadge").textContent=perfectWave?"WALL BONUS READY":("RIBBONS "+achievements.length+" · KILLS "+totalKills);
  $("townHint").textContent="RANK "+districtRank+" · "+cityServiceSummary()+" · RIBBONS "+achievements.length+" · KILLS "+totalKills;
  const p=phase==="prep"?phaseTime/prepDuration():killed/Math.max(1,quota);
  $("phaseFill").style.width=Math.max(0,Math.min(1,p))*100+"%";
  const c=$("combo");c.textContent="COMBO ×"+combo;c.classList.toggle("show",combo>1&&comboT>0);
}
function spawnRat(forcedType=null,forcedLane=null,bonus=false){
  if(rats.length>=Math.min(32,18+wave*2))return false;
  let type=forcedType;
  if(!type){
    if(plan.boss&&spawned<(plan.bossCount||1))type=plan.bossType||"queen";
    else type=weightedType(plan.weights);
  }
  if(wave<2&&(type==="brute"||type==="shaman"||type==="ironback"||type==="burrower"||type==="screecher"||type==="shieldrat"||type==="splitter"||type==="sapper"||type==="torchrat"||type==="carrier"))type="scab";
  const s=typeStats[type],lane=forcedLane===null?((type==="queen"||type==="tunnelking")?Math.min(2,spawned):Math.floor(Math.random()*3)):forcedLane;
  const startX=CW+12+Math.random()*38;
  const scaleUp=1+wave*.072;
  const hp=Math.max(12,s.hp*scaleUp*FUN_HP);
  const armor=type==="shieldrat"?Math.round(56*(1+wave*.05)):0;
  rats.push({
    id:nextRatId++,type,lane,x:startX,y:laneY(lane,startX),
    hp,max:hp,armor,armorMax:armor,
    speed:s.speed*FUN_SPEED,dmg:s.dmg*FUN_DAMAGE,scale:s.scale*laneScale[lane],
    state:"walk",attack:0,dead:false,deathT:0,burn:0,hit:0,anim:Math.random()*10,
    cast:3+Math.random()*2,summon:3.5,shriek:2.5+Math.random()*2,sabotage:0,torch:0,
    marked:false,leaped:false,jump:0,buffed:0,snared:0,decoy:null,splitDone:false,carrierDone:false,
    submerged:type==="burrower"||type==="tunnelking",surfaceFx:false,bonus,entered:false
  });
  return true;
}
function spawnRatAt(type,lane,x){
  if(!spawnRat(type,lane,true))return null;
  const r=rats[rats.length-1];
  r.x=x;r.y=laneY(lane,x);r.entered=true;r.submerged=false;
  return r;
}

function addFx(x,y,type,n=1){
  if(type==="blast"&&n>=8)gameAudio?.event("blast",n);
  if(fx.length>particlesBudget)fx.splice(0,Math.ceil(n*1.3));
  for(let i=0;i<n;i++)fx.push({x,y,vx:(Math.random()-.5)*160,vy:-30-Math.random()*140,t:0,life:.34+Math.random()*.35,type});
}

function triggerComboReward(){
  if(combo>=25&&comboRewardTier<3){
    comboRewardTier=3;
    airstrikes.push({t:0,dur:2.3,dropped:0,maxDrops:4});
    showWaveBanner("COMBO 25","FREE SHORT AIR STRIKE");
    buzz([18,20,18,20,45]);
  }else if(combo>=16&&comboRewardTier<2){
    comboRewardTier=2;
    const t=densestTarget()||currentTarget();
    if(t)streetBlasts.push({lane:t.lane,t:0,dur:.52,x:wallX()+18,hit:{}});
    note("COMBO 16 — FREE STREET CANNON");
  }else if(combo>=8&&comboRewardTier<1){
    comboRewardTier=1;
    engageableRats().slice(0,7).forEach((r,i)=>setTimeout(()=>fireAt(r,1.25,1,"volley"),i*42));
    note("COMBO 8 — FREE VOLLEY");
  }
}

function hit(r,d){
  if(r.dead)return;
  if(r.submerged)d*=.18;
  if(r.type==="ironback")d*=.74;
  if(r.marked)d*=1.25;
  if(r.buffed>0&&r.type!=="shaman"&&r.type!=="queen"&&r.type!=="screecher"&&r.type!=="tunnelking")d*=.88;

  if(r.armor>0&&d>0){
    const before=r.armor,absorbed=Math.min(r.armor,d*.82);
    r.armor-=absorbed;d-=absorbed;
    if(Math.random()<.35)addFx(r.x,r.y-22,"spark",2);
    if(before>0&&r.armor<=0){
      r.armor=0;shieldBreaksThisWave++;objectiveEvent("shield",1);
      addFx(r.x,r.y-22,"spark",9);note("SHIELD BROKEN");gameAudio?.event("shield");
    }
  }

  r.hp-=d;r.hit=.08;addFx(r.x,r.y-18,"dust",2);
  if(r.hp<=0){
    const wasMarked=r.marked;
    r.dead=true;r.state="death";r.deathT=0;killed++;totalKills++;gameAudio?.event("kill",(r.type==="queen"||r.type==="tunnelking")?"boss":"rat");
    combo=Math.min(99,combo+(wasMarked?2:1));comboT=3.5;bestCombo=Math.max(bestCombo,combo);maxComboWave=Math.max(maxComboWave,combo);
    objectiveEvent("combo",combo);
    triggerComboReward();

    const base=
      r.type==="tunnelking"?90:
      r.type==="queen"?55:
      r.type==="brute"?22:
      r.type==="carrier"?20:
      r.type==="claimrat"?24:
      r.type==="ironback"?16:
      r.type==="shieldrat"?17:
      r.type==="splitter"?14:
      r.type==="torchrat"?14:
      r.type==="sapper"?15:
      r.type==="screecher"?15:
      r.type==="burrower"?13:
      r.type==="packrat"?12:
      r.type==="shaman"?12:
      r.type==="plague"?8:5;

    const multiplier=(1+Math.min(combo,20)*.035+marketLevel*.12)*(1+salvageBonus)*FUN_REWARD;
    scrap+=Math.ceil(base*multiplier)+(wasMarked?5:0);

    if(wasMarked){
      markedKillsThisWave++;objectiveEvent("marked",1);
      marked=null;note("PRIORITY KILL +5");
    }

    if(r.type==="claimrat"){
      const seized=Math.ceil((26+marketLevel*5)*FUN_REWARD);
      scrap+=seized;addFx(r.x,r.y-28,"coin",12);note("CLAIM RAT ROUTED +"+seized+" SALVAGE");
    }

    if(r.type==="packrat"){
      packKillsThisWave++;objectiveEvent("pack",1);
      const loot=Math.ceil((28+marketLevel*4)*(1+salvageBonus));
      scrap+=loot;addFx(r.x,r.y-30,"coin",10);note("PACK RAT +"+loot+" SALVAGE");
    }

    if(r.type==="splitter"&&!r.splitDone){
      r.splitDone=true;
      const a=spawnRatAt("scab",r.lane,r.x+22);
      const b=spawnRatAt(Math.random()<.5?"scab":"hound",r.lane,r.x+40);
      if(a){a.hp*=.62;a.max=a.hp;a.scale*=.78}
      if(b){b.hp*=.58;b.max=b.hp;b.scale*=.75}
      addFx(r.x,r.y-16,"dust",12);
    }

    if(r.type==="carrier"&&!r.carrierDone){
      r.carrierDone=true;
      for(let i=0;i<3;i++){
        const q=spawnRatAt(i===2?"hound":"scab",r.lane,r.x+18+i*17);
        if(q){q.hp*=.66;q.max=q.hp;q.scale*=.78}
      }
      addFx(r.x,r.y-18,"dust",14);
      note("BROOD RELEASED");
    }

    if(r.type==="torchrat"){
      burnZones.push({x:r.x,lane:r.lane,t:2.4,radius:42});
      addFx(r.x,r.y-16,"fire",9);
    }

    addFx(r.x,r.y-18,r.type==="plague"?"bile":"blood",(r.type==="queen"||r.type==="tunnelking")?18:8);
    decals.push({x:r.x,y:r.y-2,lane:r.lane,kind:r.type==="plague"?"bile":"blood",t:(r.type==="queen"||r.type==="tunnelking")?28:18});
    if(decals.length>40)decals.shift();

    if(totalKills>=100)unlockAchievement("kills100","100 RATS REMOVED");
    if(totalKills>=500)unlockAchievement("kills500","500 RATS REMOVED");
    if(combo>=25)unlockAchievement("combo25","COMBO 25");
    if(r.type==="queen")unlockAchievement("queen","NEST QUEEN DOWN");
    if(r.type==="tunnelking")unlockAchievement("tunnelking","TUNNEL KING DOWN");

    if(r.type==="queen"||r.type==="tunnelking"){
      shake=1;note(r.type==="tunnelking"?"TUNNEL KING DOWN":"NEST QUEEN DOWN");buzz([45,35,70,35,100]);
    }else buzz(12);
  }
}
function currentTarget(){
  if(marked&&!marked.dead&&!marked.submerged&&marked.x<=engagementX())return marked;
  let best=null,dist=1e9;
  for(const r of engageableRats()){
    const d=Math.abs(r.x-wallX());
    if(d<dist){dist=d;best=r}
  }
  return best;
}
function shotOrigin(target,index,kind="bullet"){
  const lane=target?target.lane:1;
  if(kind==="mortar")return{x:wallX()-18,y:laneY(0,wallX())-112};
  if(kind==="burst")return{x:wallX()-78,y:laneY(0,wallX())-88};
  if(kind==="stone")return{x:wallX()-88,y:laneY(0,wallX())-63};
  if(kind==="bottle")return{x:wallX()-42,y:laneY(0,wallX())-94};
  return{x:wallX()-40-index*11,y:laneY(lane,wallX())-56-index*7};
}
function fireAt(r,mult=1,index=0,kind=null){
  if(!r)return;
  const k=kind||(index===0?"shell":"bullet"),o=shotOrigin(r,index,k);
  const canCrit=k==="shell"||k==="bullet"||k==="burst"||k==="stone";
  const crit=canCrit&&Math.random()<(.05+armoryLevel*.035+critBonus);
  shots.push({
    sx:o.x,sy:o.y,x:o.x,y:o.y,tx:r.x,ty:r.y-18,r,
    dmg:damage*mult*(crit?1.85:1)*((k==="rocket"||k==="mortar"||k==="bottle")?(1+explosiveBonus):1),crit,t:0,
    dur:k==="mortar"?.76:k==="rocket"?.58:k==="bottle"?.72:k==="stone"?.5:k==="volley"?.46:k==="shell"?.34:k==="burst"?.16:.18,
    kind:k,
    arc:k==="mortar"?155:k==="rocket"?115:k==="bottle"?115:k==="stone"?82:k==="volley"?78:k==="shell"?42:k==="burst"?5:8
  });
  addFx(o.x,o.y,"muzzle",k==="mortar"?3:2);gameAudio?.shoot(k);
}
function placeTrap(x,y){
  if(x<wallX()+46){note("BUILD EAST OF THE BARRICADE");return}
  if(x>CW-72){note("LEAVE THE ENTRY CLEAR");return}
  const lane=laneAt(y),cost=TRAP_COST[tool];
  if(!canPlaceTrap(tool,lane,x)){note("TOO CLOSE TO ANOTHER TRAP");return}
  if(!spend(cost))return;
  let hp=
    tool==="wire"?7:
    tool==="spikes"?10:
    tool==="caltrops"?13:
    tool==="decoy"?55:
    tool==="boltpost"?36:
    tool==="sandbags"?92:
    tool==="flamebarrel"?22:
    tool==="mint"?16:
    tool==="olive"?1:
    tool==="citrus"?1:
    tool==="fruitcart"?76:1;
  hp=Math.ceil(hp*(1+trapDurability));
  traps.push({type:tool,lane,x,y:trapY(tool,lane,x),hp,used:false,anim:Math.random()*3,armed:.35,holding:null,cooldown:.5});
  placedThisWave++;objectiveEvent("build",1);
  addFx(x,trapY(tool,lane,x),"dust",5);note(laneNames[lane]+" LANE "+tool.toUpperCase());gameAudio?.event("place",tool);buzz(18);
}
function pointerPos(e){
  const r=cc.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};
}
cc.addEventListener("pointermove",e=>{const p=pointerPos(e);cursor.x=p.x;cursor.y=p.y;cursor.inside=true},{passive:true});
cc.addEventListener("pointerleave",()=>cursor.inside=false);
cc.addEventListener("pointerdown",e=>{
  if(!started||paused)return;const p=pointerPos(e);cursor.x=p.x;cursor.y=p.y;cursor.inside=true;
  if(tool==="mark"){
    let best=null,bd=60;for(const rat of rats){const d=Math.hypot(p.x-rat.x,p.y-rat.y);if(!rat.dead&&d<bd){bd=d;best=rat}}
    if(best){rats.forEach(q=>q.marked=false);best.marked=true;marked=best;note(laneNames[best.lane]+" "+best.type.toUpperCase()+" MARKED");gameAudio?.event("mark");buzz(16)}
  }else placeTrap(p.x,p.y);
  $("arrow").style.display="none";
},{passive:true});
document.querySelectorAll(".tool[data-tool]").forEach(b=>b.onclick=()=>{
  document.querySelectorAll(".tool").forEach(x=>x.classList.remove("sel"));b.classList.add("sel");tool=b.dataset.tool;$("arrow").style.display="none";gameAudio?.event("ui");
});
function showTrapPage(page){
  trapPage=((page%3)+3)%3;
  document.querySelectorAll(".trapPage1").forEach(b=>b.style.display=trapPage===0?"":"none");
  document.querySelectorAll(".trapPage2").forEach(b=>b.style.display=trapPage===1?"":"none");
  document.querySelectorAll(".trapPage3").forEach(b=>b.style.display=trapPage===2?"":"none");
  $("trapPageToggle").innerHTML='<small>PAGE</small><div class="big">↔</div>TRAPS '+(trapPage+1)+' / 3';
  const visible=document.querySelector((trapPage===0?".trapPage1[data-tool]":trapPage===1?".trapPage2[data-tool]":".trapPage3[data-tool]"));
  if(visible){document.querySelectorAll(".tool").forEach(x=>x.classList.remove("sel"));visible.classList.add("sel");tool=visible.dataset.tool}
}
$("trapPageToggle").onclick=()=>{showTrapPage((trapPage+1)%3);gameAudio?.event("ui")};
showTrapPage(0);
$("rocket").onclick=()=>{if(rocketCd<=0&&spend(actionCost(14))){const r=currentTarget();if(r){fireAt(r,5.2,0,"rocket");rocketCd=actionCooldown(4.8);note("HEAVY ROCKET ARC");buzz(40)}}};
$("persians").onclick=()=>{
  if(persianCd>0){note("PERSIAN AIR SUPPORT REARMING");return}
  if(!spend(actionCost(34)))return;
  airstrikes.push({t:0,dur:3.0,dropped:0});
  airCallsThisWave++;objectiveEvent("persians",1);unlockAchievement("persians","PERSIAN AIR SUPPORT");
  persianCd=actionCooldown(16);
  showWaveBanner("PERSIAN AIR SUPPORT","STRIKE AIRCRAFT CROSSING THE SIEGE YARD");
  note("CALLING THE PERSIANS");gameAudio?.event("air");
  buzz([25,30,25,30,55]);
};
$("cannon").onclick=()=>{
  if(cannonCd>0){note("STREET CANNON RELOADING");return}
  if(!spend(actionCost(16)))return;
  const t=densestTarget()||currentTarget();
  if(!t){scrap+=16;note("NO TARGET IN THE FIRING ZONE");return}
  streetBlasts.push({lane:t.lane,t:0,dur:.52,x:wallX()+18,hit:{}});
  cannonCd=actionCooldown(7);
  note(laneNames[t.lane]+" LANE CANNON");gameAudio?.event("blast",12);
  buzz([20,18,55]);
};
$("supply").onclick=()=>{
  if(supplyCd>0){note("SUPPLY CREW REPACKING");return}
  supplies.push({x:wallX()+95,y:-35,targetY:laneY(0,wallX()+95)-10,vy:15,t:0,landed:false});
  supplyCd=actionCooldown(20);
  note("SUPPLY DROP INBOUND");gameAudio?.event("supply");
};
$("repair").onclick=()=>{if(repairCd<=0&&spend(actionCost(12))){let weakest=0;for(let i=1;i<3;i++)if(laneWalls[i]<laneWalls[weakest])weakest=i;for(let i=0;i<3;i++)laneWalls[i]=Math.min(laneWallMax[i],laneWalls[i]+(i===weakest?48:13));repairCd=actionCooldown(2.8);note(laneNames[weakest]+" WALL RECEIVES EMERGENCY REPAIR");gameAudio?.event("repair");buzz([16,16,34])}};
$("volley").onclick=()=>{if(volleyCd<=0&&spend(actionCost(18))){engageableRats().slice(0,9).forEach((r,i)=>setTimeout(()=>fireAt(r,1.55,1,"volley"),i*55));volleyCd=actionCooldown(6.5);note("ROOFTOP ARC VOLLEY")}};
$("rally").onclick=()=>{if(rallyCd<=0&&spend(actionCost(14))){rallyTime=5;rallyCd=actionCooldown(8.5);note("ALL LANES RALLY");gameAudio?.event("objective");buzz([18,38,18,38])}};
$("bells").onclick=()=>{
  if(bellsCd>0){note("BELLS ARE STILL RINGING DOWN");return}
  if(!spend(actionCost(20)))return;
  bellsTime=4.5;rallyTime=Math.max(rallyTime,4);
  for(const r of engageableRats())r.snared=Math.max(r.snared,1.25);
  engageableRats().slice(0,7).forEach((r,i)=>setTimeout(()=>fireAt(r,1.05,1,"volley"),i*45));
  bellsCd=actionCooldown(12);
  note("THE NEIGHBORHOOD BELLS RING");gameAudio?.event("bells");
  buzz([18,22,18,22,40]);
};
$("pause").onclick=()=>{paused=!paused;note(paused?"PAUSED":"DEFENSE RESUMED")};
$("startNow").onclick=()=>{
  if(phase==="prep"){phaseTime=.04;note("WAVE STARTED EARLY");buzz(16)}
  else note("THE WAVE IS ALREADY MOVING");
};
$("speedToggle").onclick=()=>{
  gameSpeed=gameSpeed===1?2:1;
  $("speedToggle").innerHTML="SPEED<br>×"+gameSpeed;
  note("SPEED ×"+gameSpeed);
};
$("focusLane").onclick=()=>{
  focusLane++;
  if(focusLane>2)focusLane=-1;
  $("focusLane").innerHTML="FOCUS<br>"+(focusLane<0?"AUTO":laneNames[focusLane]);
  note(focusLane<0?"ALL LANES AUTO":laneNames[focusLane]+" LANE FOCUS");
};
$("fortify").onclick=()=>{
  const cost=actionCost(48);
  if(!spend(cost))return;
  let lane=0;
  for(let i=1;i<3;i++)if(laneWalls[i]/laneWallMax[i]<laneWalls[lane]/laneWallMax[lane])lane=i;
  const bagX=wallX()+105,postX=wallX()+172;
  if(canPlaceTrap("sandbags",lane,bagX))
    traps.push({type:"sandbags",lane,x:bagX,y:trapY("sandbags",lane,bagX),hp:Math.ceil(92*(1+trapDurability)),used:false,anim:0,armed:0,holding:null,cooldown:0});
  if(canPlaceTrap("boltpost",lane,postX))
    traps.push({type:"boltpost",lane,x:postX,y:trapY("boltpost",lane,postX),hp:Math.ceil(36*(1+trapDurability)),used:false,anim:0,armed:0,holding:null,cooldown:.2});
  placedThisWave+=2;objectiveEvent("build",2);addFx(bagX,trapY("sandbags",lane,bagX),"dust",10);
  note("QUICK FORTIFY — "+laneNames[lane]+" LANE");
  saveGame();buzz([16,18,30]);
};
$("resetGame").onclick=openResetDialog;
$("cancelReset").onclick=closeResetDialog;
$("confirmReset").addEventListener("pointerdown",e=>{if(e.target.id==="confirmReset")closeResetDialog()});
$("confirmResetBtn").onclick=hardResetGame;


const TOWN_KIND_PAGE={
  foundry:0,carpenter:0,volunteer:0,
  market:1,armory:1,quarter:1,
  clinic:2,bakery:2,lookout:2,
  gardens:3,waterworks:3,archive:3
};
const TOWN_KIND_BUTTON={
  foundry:"townDamage",carpenter:"townWall",volunteer:"townCrew",
  market:"townMarket",armory:"townArmory",quarter:"townQuarter",
  clinic:"townClinic",bakery:"townBakery",lookout:"townLookout",
  gardens:"townGardens",waterworks:"townWater",archive:"townArchive"
};
function selectTownBuilding(kind){
  const page=TOWN_KIND_PAGE[kind];
  if(page===undefined)return;
  townSelectedKind=kind;townSelectT=3.2;showTownPage(page);
  document.querySelectorAll(".townBtn").forEach(b=>b.classList.remove("citySelected"));
  const button=$(TOWN_KIND_BUTTON[kind]);
  if(button){
    button.classList.add("citySelected");
    button.animate([{transform:"translateY(0)"},{transform:"translateY(-5px)"},{transform:"translateY(0)"}],{duration:330});
  }
  note(kind.toUpperCase()+" UPGRADE SELECTED");
}
tc.addEventListener("pointerdown",e=>{
  const rect=tc.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
  for(let i=townBuildingHitboxes.length-1;i>=0;i--){
    const h=townBuildingHitboxes[i];
    if(x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h){selectTownBuilding(h.kind);break}
  }
});


const CITY_UPGRADES=[
  {kind:"foundry",button:"townDamage",level:()=>foundryLevel,cost:()=>65+foundryLevel*45},
  {kind:"carpenter",button:"townWall",level:()=>carpenterLevel,cost:()=>70+carpenterLevel*45},
  {kind:"volunteer",button:"townCrew",level:()=>volunteersLevel,cost:()=>90+volunteersLevel*60},
  {kind:"market",button:"townMarket",level:()=>marketLevel,cost:()=>80+marketLevel*50},
  {kind:"armory",button:"townArmory",level:()=>armoryLevel,cost:()=>95+armoryLevel*65},
  {kind:"quarter",button:"townQuarter",level:()=>quarterLevel,cost:()=>100+quarterLevel*70},
  {kind:"clinic",button:"townClinic",level:()=>clinicLevel,cost:()=>85+clinicLevel*55},
  {kind:"bakery",button:"townBakery",level:()=>bakeryLevel,cost:()=>90+bakeryLevel*60},
  {kind:"lookout",button:"townLookout",level:()=>lookoutLevel,cost:()=>95+lookoutLevel*65},
  {kind:"gardens",button:"townGardens",level:()=>gardensLevel,cost:()=>100+gardensLevel*65},
  {kind:"waterworks",button:"townWater",level:()=>waterLevel,cost:()=>110+waterLevel*70},
  {kind:"archive",button:"townArchive",level:()=>archiveLevel,cost:()=>120+archiveLevel*75}
];
function affordableCityUpgrades(){
  return CITY_UPGRADES.filter(u=>u.cost()<=scrap);
}
function updateTownAffordability(){
  for(const u of CITY_UPGRADES){
    const b=$(u.button),ok=u.cost()<=scrap;
    b.classList.toggle("affordable",ok);
    b.classList.toggle("unaffordable",!ok);
  }
}
function chooseCheapestCityUpgrade(){
  const affordable=affordableCityUpgrades();
  if(!affordable.length)return null;
  affordable.sort((a,b)=>a.level()-b.level()||a.cost()-b.cost());
  return affordable[0];
}
function buyCheapestCityUpgrade(){
  const u=chooseCheapestCityUpgrade();
  if(!u){note("NO CITY UPGRADE IS AFFORDABLE");buzz([15,25,15]);return false}
  showTownPage(TOWN_KIND_PAGE[u.kind]);
  selectTownBuilding(u.kind);
  $(u.button).click();
  return true;
}
$("cityBuyCheapest").onclick=buyCheapestCityUpgrade;
$("cityAutoBuild").onclick=()=>{
  cityAutoBuild=!cityAutoBuild;
  $("cityAutoBuild").classList.toggle("on",cityAutoBuild);
  $("cityAutoBuild").textContent=cityAutoBuild?"AUTO BUILD ON":"AUTO BUILD OFF";
  note(cityAutoBuild?"CITY AUTO BUILD ENABLED":"CITY AUTO BUILD DISABLED");
  saveGame();
};

const CITY_THRESHOLDS=[0,4,9,15,22,30,39,49,60,72];
const CITY_NAMES=[
  "COURTYARD QUARTER","WORKSHOP STREET","BAZAAR DISTRICT","GARDEN CITY",
  "WALLED CITY","DOME CITY","TOWER CITY","GRAND JAFFA","JEWEL CITY","CITY OF LIGHT"
];
const CITY_PROJECTS=[
  "COURTYARD QUARTER",
  "WORKSHOP STREET",
  "GRAND BAZAAR",
  "GARDEN AXIS",
  "CITY WALLS",
  "GREAT DOME",
  "TWIN TOWERS",
  "GRAND CARAVANSERAI",
  "HOUSE OF LEARNING",
  "CITY OF LIGHT"
];


function townKindCenter(kind){
  const h=townBuildingHitboxes.find(v=>v.kind===kind);
  return h?{x:h.x+h.w*.5,y:h.y+h.h*.35}:{x:TW*.5,y:TH*.55};
}
function addTownServiceFx(kind,text){
  const p=townKindCenter(kind);
  townServiceFx.push({kind,text,x:p.x,y:p.y,t:2.2});
  if(townServiceFx.length>12)townServiceFx.shift();
}
function cityServiceSummary(){
  const income=marketLevel+Math.floor(cityTier()/3)+bakeryLevel;
  const repair=clinicLevel*2+waterLevel;
  return "INCOME +"+income+" · REPAIR "+repair+" · CONVOYS "+(quarterLevel>0?"ACTIVE":"LOCKED");
}
function triggerCityConvoy(reason="CITY CONVOY"){
  if(quarterLevel<=0&&marketLevel<=1)return;
  const reward=18+quarterLevel*7+marketLevel*5+bakeryLevel*3;
  cityConvoys.push({x:-35,y:0,t:0,reward,delivered:false});
  addTownServiceFx("quarter",reason);
}

function startCityFestival(reason="CITY FESTIVAL"){
  if(cityTier()<2)return 0;
  festivalT=Math.max(festivalT,7);
  const reward=12+cityTier()*7+marketLevel*3+bakeryLevel*4;
  scrap+=reward;
  const b=$("festivalBadge");b.textContent=reason+" · +"+reward+" SALVAGE";b.classList.add("show");
  clearTimeout(b._t);b._t=setTimeout(()=>b.classList.remove("show"),2600);
  for(let i=0;i<34;i++)townSparkles.push({
    x:TW*(.05+Math.random()*.9),y:TH*(.08+Math.random()*.65),
    vx:(Math.random()-.5)*42,vy:-12-Math.random()*36,t:1.4+Math.random()*1.8
  });
  note(reason+" +"+reward);gameAudio?.event("festival");buzz([12,14,12,14,34]);
  return reward;
}

function cityProsperity(){
  return foundryLevel+carpenterLevel+volunteersLevel+marketLevel+armoryLevel+quarterLevel+
    clinicLevel+bakeryLevel+lookoutLevel+gardensLevel+waterLevel+archiveLevel;
}
function cityTier(){
  const p=cityProsperity();
  let tier=0;
  for(let i=1;i<CITY_THRESHOLDS.length;i++)if(p>=CITY_THRESHOLDS[i])tier=i;
  return tier;
}
function cityPopulation(){
  return 140+cityProsperity()*48+volunteersLevel*38+marketLevel*25+gardensLevel*18;
}
function updateCityHUD(){
  const p=cityProsperity(),tier=cityTier();
  const low=CITY_THRESHOLDS[tier]||0,high=CITY_THRESHOLDS[Math.min(tier+1,CITY_THRESHOLDS.length-1)]||low+1;
  const pct=tier>=CITY_THRESHOLDS.length-1?100:Math.max(0,Math.min(100,(p-low)/(high-low)*100));
  $("cityMeterFill").style.width=pct+"%";
  $("cityMeterText").textContent="CITY TIER "+tier+" · "+CITY_NAMES[tier]+" · POP. "+cityPopulation();
  const next=Math.min(CITY_PROJECTS.length-1,cityMilestoneTier+1);
  $("cityProjects").textContent=cityMilestoneTier>=CITY_PROJECTS.length-1?
    "ALL LANDMARKS COMPLETE":
    "NEXT: "+CITY_PROJECTS[next]+" · "+p+"/"+CITY_THRESHOLDS[next];
  $("cityServiceBadge").textContent=cityServiceSummary()+" · "+Math.floor(scrap);
  updateTownAffordability();
}
function grantCityMilestone(tier){
  let message=CITY_PROJECTS[tier];
  if(tier===1){scrap+=45;message+=" · +45 SALVAGE"}
  else if(tier===2){blocks++;message+=" · +1 BLOCK"}
  else if(tier===3){prepBonus+=1;message+=" · +1 PREP SECOND"}
  else if(tier===4){
    for(let i=0;i<3;i++){laneWallMax[i]+=12;laneWalls[i]=Math.min(laneWallMax[i],laneWalls[i]+20)}
    message+=" · STRONGER WALLS";
  }else if(tier===5){damage+=2;message+=" · +2 DAMAGE"}
  else if(tier===6){crew=Math.min(8,crew+1);message+=" · +1 DEFENDER"}
  else if(tier===7){salvageBonus+=.08;message+=" · +8% SALVAGE"}
  else if(tier===8){critBonus+=.035;message+=" · +3.5% CRITICALS"}
  else if(tier===9){
    damage+=2;blocks++;scrap+=180;
    for(let i=0;i<3;i++)laneWalls[i]=laneWallMax[i];
    message+=" · GRAND DEFENSE BONUS";
  }
  if(tier>=2)triggerCityConvoy("LANDMARK CONVOY");
  showWaveBanner("CITY LANDMARK COMPLETE",message);
  note(message);buzz([16,18,16,18,45]);
}
function checkCityMilestones(){
  const target=cityTier();
  while(cityMilestoneTier<target){
    cityMilestoneTier++;
    grantCityMilestone(cityMilestoneTier);
  }
  updateCityHUD();
}
function celebrateTownUpgrade(kind){
  townGrowthKind=kind;townGrowthT=2.5;
  const level=getTownLevel(kind);
  const n=$("townGrowthNotice");
  n.textContent=kind.toUpperCase()+" RISES TO LEVEL "+level;
  n.classList.add("show");
  clearTimeout(n._t);n._t=setTimeout(()=>n.classList.remove("show"),1600);
  const tw=$("townWindow");tw.classList.remove("upgrading");void tw.offsetWidth;tw.classList.add("upgrading");
  for(let i=0;i<26;i++)townSparkles.push({
    x:TW*(.12+Math.random()*.76),y:TH*(.25+Math.random()*.55),
    vx:(Math.random()-.5)*28,vy:-18-Math.random()*32,t:1.2+Math.random()*1.3
  });
  checkCityMilestones();updateCityHUD();saveGame();buzz([12,16,28]);
}
function finishTownUpgrade(kind,message){
  celebrateTownUpgrade(kind);note(message);gameAudio?.event("upgrade");updateTownButtons();
}
$("audioToggle").onclick=cycleAudio;
$("audioSettingsBtn").onclick=openAudioSettings;
$("audioSettingsClose").onclick=closeAudioSettings;
$("audioSettingsOverlay").onclick=e=>{if(e.target.id==="audioSettingsOverlay")closeAudioSettings()};
$("audioTestBtn").onclick=testAudioMusic;
$("audioDefaultsBtn").onclick=setLoudAudioDefaults;
for(const [id,key] of [
  ["musicVolumeSlider","musicVolume"],
  ["sfxVolumeSlider","sfxVolume"],
  ["reverbSlider","reverb"],
  ["scoreEnergySlider","scoreEnergy"]
]){
  $(id).oninput=e=>{
    audioSettings[key]=Number(e.target.value);
    applyAudioSettings();
  };
}
$("scoreVoiceSelect").onchange=e=>{audioSettings.scoreVoice=e.target.value;applyAudioSettings();testAudioMusic()};
$("dynamicScoreOn").onclick=()=>{audioSettings.dynamicScore=true;applyAudioSettings();gameAudio&&(gameAudio.musicMode="")};
$("dynamicScoreOff").onclick=()=>{audioSettings.dynamicScore=false;applyAudioSettings();gameAudio&&(gameAudio.musicMode="")};
syncAudioSettingsUI();
updateAudioButton();
$("cityViewToggle").onclick=()=>{
  cityFocus=!cityFocus;
  $("app").classList.toggle("cityFocus",cityFocus);
  $("cityViewToggle").classList.toggle("active",cityFocus);
  $("cityViewToggle").textContent=cityFocus?"RETURN TO BATTLE":"EXPAND CITY";
  setTimeout(resize,40);
};

function updateTownButtons(){
  const dc=65+foundryLevel*45,wc=70+carpenterLevel*45,ccost=90+volunteersLevel*60,mc=80+marketLevel*50;
  const ac=95+armoryLevel*65,qc=100+quarterLevel*70;
  const hc=85+clinicLevel*55,bc=90+bakeryLevel*60,lc=95+lookoutLevel*65;
  const gc=100+gardensLevel*65,waterc=110+waterLevel*70,arc=120+archiveLevel*75;
  $("townDamage").innerHTML="FOUNDRY LV."+foundryLevel+"<br><b>+ DAMAGE · "+dc+"</b>";
  $("townWall").innerHTML="CARPENTER LV."+carpenterLevel+"<br><b>+ WALL · "+wc+"</b>";
  $("townCrew").innerHTML="VOLUNTEERS LV."+volunteersLevel+"<br><b>+ CREW · "+ccost+"</b>";
  $("townMarket").innerHTML="MARKET LV."+marketLevel+"<br><b>+ SALVAGE · "+mc+"</b>";
  $("townArmory").innerHTML="ARMORY LV."+armoryLevel+"<br><b>+ CRITICALS · "+ac+"</b>";
  $("townQuarter").innerHTML="QUARTERMASTER LV."+quarterLevel+"<br><b>+ COOLDOWNS · "+qc+"</b>";
  $("townClinic").innerHTML="CLINIC LV."+clinicLevel+"<br><b>+ REPAIR · "+hc+"</b>";
  $("townBakery").innerHTML="BAKERY LV."+bakeryLevel+"<br><b>+ WAVE SALVAGE · "+bc+"</b>";
  $("townLookout").innerHTML="LOOKOUT LV."+lookoutLevel+"<br><b>+ FIRING RANGE · "+lc+"</b>";
  $("townGardens").innerHTML="GARDENS LV."+gardensLevel+"<br><b>+ PREP · "+gc+"</b>";
  $("townWater").innerHTML="WATERWORKS LV."+waterLevel+"<br><b>+ FIRE CONTROL · "+waterc+"</b>";
  $("townArchive").innerHTML="ARCHIVE LV."+archiveLevel+"<br><b>+ OBJECTIVES · "+arc+"</b>";
  updateCityHUD();
}
$("townDamage").onclick=()=>{
  const cost=65+foundryLevel*45;
  if(spend(cost)){foundryLevel++;damage+=4;finishTownUpgrade("foundry",foundryLevel>=3?"FOUNDRY: SHELL SPLASH UNLOCKED":"FOUNDRY: HEAVIER SHOT")}
};
$("townWall").onclick=()=>{
  const cost=70+carpenterLevel*45;
  if(spend(cost)){
    carpenterLevel++;
    for(let i=0;i<3;i++){laneWallMax[i]+=24;laneWalls[i]=Math.min(laneWallMax[i],laneWalls[i]+32)}
    finishTownUpgrade("carpenter","CARPENTERS STRENGTHEN ALL LANES");
  }
};
$("townCrew").onclick=()=>{
  const cost=90+volunteersLevel*60;
  if(spend(cost)){volunteersLevel++;crew=Math.min(7,crew+1);finishTownUpgrade("volunteer","A VOLUNTEER TAKES ANOTHER LANE")}
};
$("townMarket").onclick=()=>{
  const cost=80+marketLevel*50;
  if(spend(cost)){marketLevel++;finishTownUpgrade("market","MARKET: SALVAGE INCOME RISES")}
};
$("townArmory").onclick=()=>{
  const cost=95+armoryLevel*65;
  if(spend(cost)){
    armoryLevel++;
    finishTownUpgrade("armory",armoryLevel===2?"ARMORY: SLING CREW UNLOCKED":armoryLevel===3?"ARMORY: FIRE BOTTLES UNLOCKED":"ARMORY: CRITICAL CHANCE RISES");
  }
};
$("townQuarter").onclick=()=>{
  const cost=100+quarterLevel*70;
  if(spend(cost)){quarterLevel++;finishTownUpgrade("quarter","QUARTERMASTER: ACTIONS REARM FASTER")}
};
$("townClinic").onclick=()=>{
  const cost=85+clinicLevel*55;
  if(spend(cost)){clinicLevel++;finishTownUpgrade("clinic","CLINIC: MORE WALL REPAIR BETWEEN WAVES")}
};
$("townBakery").onclick=()=>{
  const cost=90+bakeryLevel*60;
  if(spend(cost)){bakeryLevel++;finishTownUpgrade("bakery","BAKERY: MORE SALVAGE AFTER EACH WAVE")}
};
$("townLookout").onclick=()=>{
  const cost=95+lookoutLevel*65;
  if(spend(cost)){lookoutLevel++;finishTownUpgrade("lookout","LOOKOUT: FIRING LINE MOVES EAST")}
};
$("townGardens").onclick=()=>{
  const cost=100+gardensLevel*65;
  if(spend(cost)){gardensLevel++;finishTownUpgrade("gardens","GARDENS: LONGER PREPARATION AND A GREENER CITY")}
};
$("townWater").onclick=()=>{
  const cost=110+waterLevel*70;
  if(spend(cost)){waterLevel++;finishTownUpgrade("waterworks","WATERWORKS: FIRES FADE FASTER AND WALLS REPAIR")}
};
$("townArchive").onclick=()=>{
  const cost=120+archiveLevel*75;
  if(spend(cost)){archiveLevel++;finishTownUpgrade("archive","ARCHIVE: OBJECTIVES PAY MORE AND OFFER MORE ORDERS")}
};
updateTownButtons();
function showWaveBanner(title,sub){
  const b=$("waveBanner");
  b.querySelector("strong").textContent=title;
  b.querySelector("span").textContent=sub;
  b.classList.add("show");
  clearTimeout(b._t);
  b._t=setTimeout(()=>b.classList.remove("show"),1000);
}

const SAVE_KEY="ratsOutOfJaffa_v010";
function snapshot(){
  return {
    wave,phase:"prep",phaseTime:prepDuration(),scrap,blocks,damage,fireRate,crew,
    combo:0,bestCombo,totalKills,perfectStreak,campaignCleared,districtRank,orderPicks,achievements,
    foundryLevel,carpenterLevel,volunteersLevel,marketLevel,armoryLevel,quarterLevel,clinicLevel,bakeryLevel,lookoutLevel,gardensLevel,waterLevel,archiveLevel,
    trapDurability,salvageBonus,explosiveBonus,prepBonus,critBonus,cooldownBonus,
    gameSpeed,focusLane,trapPage,townPage,cityMilestoneTier,cityAutoBuild,
    laneWallMax:[...laneWallMax],laneWalls:[...laneWalls],
    traps:traps.filter(t=>!t.used).map(t=>({
      type:t.type,lane:t.lane,x:t.x/CW,hp:t.hp,used:false,anim:t.anim,armed:0,holding:null,cooldown:Number.isFinite(t.cooldown)?t.cooldown:.2
    }))
  };
}
function saveGame(){
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(snapshot()))}catch(e){}
}
function loadGame(){
  try{
    const raw=localStorage.getItem(SAVE_KEY);
    if(!raw)return false;
    const s=JSON.parse(raw);
    if(!s||!Number.isFinite(s.wave))return false;
    wave=Math.max(1,s.wave|0);phase="prep";
    scrap=Math.max(220,Number(s.scrap)||520);blocks=Math.max(5,s.blocks|0);
    damage=Math.max(20,Number(s.damage)||24);fireRate=Math.min(.31,Math.max(.18,Number(s.fireRate)||.28));crew=Math.max(4,s.crew|0);
    bestCombo=Math.max(0,s.bestCombo|0);totalKills=Math.max(0,s.totalKills|0);perfectStreak=Math.max(0,s.perfectStreak|0);
    campaignCleared=!!s.campaignCleared;districtRank=Math.max(0,s.districtRank|0);cityMilestoneTier=Number.isFinite(s.cityMilestoneTier)?Math.max(0,s.cityMilestoneTier|0):0;
    achievements=Array.isArray(s.achievements)?s.achievements.slice(0,20):[];
    foundryLevel=Math.max(0,s.foundryLevel|0);carpenterLevel=Math.max(0,s.carpenterLevel|0);
    volunteersLevel=Math.max(0,s.volunteersLevel|0);marketLevel=Math.max(0,s.marketLevel|0);
    armoryLevel=Math.max(0,s.armoryLevel|0);quarterLevel=Math.max(0,s.quarterLevel|0);
    clinicLevel=Math.max(0,s.clinicLevel|0);bakeryLevel=Math.max(0,s.bakeryLevel|0);lookoutLevel=Math.max(0,s.lookoutLevel|0);gardensLevel=Math.max(0,s.gardensLevel|0);waterLevel=Math.max(0,s.waterLevel|0);archiveLevel=Math.max(0,s.archiveLevel|0);
    trapDurability=Math.max(0,Number(s.trapDurability)||0);
    salvageBonus=Math.max(0,Number(s.salvageBonus)||0);
    explosiveBonus=Math.max(0,Number(s.explosiveBonus)||0);
    prepBonus=Math.max(0,Number(s.prepBonus)||0);
    critBonus=Math.max(0,Number(s.critBonus)||0);
    cooldownBonus=Math.max(0,Number(s.cooldownBonus)||0);
    orderPicks=Number.isFinite(s.orderPicks)?Math.max(0,s.orderPicks|0):Math.floor((wave-1)/3);
    phaseTime=prepDuration();weather=weatherForWave(wave);objective=objectiveForWave(wave);
    gameSpeed=s.gameSpeed===2?2:1;focusLane=Number.isFinite(s.focusLane)?Math.max(-1,Math.min(2,s.focusLane|0)):-1;
    trapPage=Number.isFinite(s.trapPage)?Math.max(0,Math.min(2,s.trapPage|0)):0;townPage=Number.isFinite(s.townPage)?Math.max(0,Math.min(3,s.townPage|0)):0;cityAutoBuild=!!s.cityAutoBuild;
    $("speedToggle").innerHTML="SPEED<br>×"+gameSpeed;
    $("focusLane").innerHTML="FOCUS<br>"+(focusLane<0?"AUTO":laneNames[focusLane]);
    if(Array.isArray(s.laneWallMax))for(let i=0;i<3;i++)laneWallMax[i]=Math.max(105,Number(s.laneWallMax[i])||125);
    if(Array.isArray(s.laneWalls))for(let i=0;i<3;i++)laneWalls[i]=Math.min(laneWallMax[i],Math.max(laneWallMax[i]*.55,Number(s.laneWalls[i])||laneWallMax[i]));
    traps.length=0;
    if(Array.isArray(s.traps)){
      for(const t of s.traps.slice(0,38)){
        const lane=Math.max(0,Math.min(2,t.lane|0)),x=Math.max(wallX()+65,Math.min(CW-73,(Number(t.x)||.55)*CW));
        traps.push({
          type:t.type,lane,x,y:trapY(t.type,lane,x),hp:Number(t.hp)||1,used:false,
          anim:Number(t.anim)||0,armed:0,holding:null,cooldown:Number.isFinite(t.cooldown)?t.cooldown:.2
        });
      }
    }
    plan=planForWave(wave);if(!Number.isFinite(s.cityMilestoneTier))cityMilestoneTier=cityTier();
    return true;
  }catch(e){return false}
}
function clearSavedGame(){
  try{
    const keys=[];
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      if(k&&k.indexOf("ratsOutOfJaffa")===0)keys.push(k);
    }
    keys.forEach(k=>localStorage.removeItem(k));
    localStorage.removeItem(SAVE_KEY);
  }catch(e){}
}
function hardResetGame(){
  clearSavedGame();

  started=false;paused=false;time=0;gameSpeed=1;focusLane=-1;townPage=0;trapPage=0;cityFocus=false;cityAutoBuild=false;
  cityBuildClock=0;cityUIClock=0;phase="prep";phaseTime=13;wave=1;quota=12;spawned=0;killed=0;spawnClock=0;

  scrap=520;blocks=7;damage=24;fireRate=.28;crew=4;
  tool="mark";marked=null;fireClock=0;rocketCd=0;persianCd=0;cannonCd=0;supplyCd=0;repairCd=0;volleyCd=0;rallyCd=0;rallyTime=0;bellsCd=0;bellsTime=0;
  mortarClock=1.4;repeaterClock=.7;slingClock=1.7;bottleClock=4.5;shake=0;

  combo=0;comboT=0;comboRewardTier=0;bestCombo=0;marketTick=0;saveClock=0;nextRatId=1;totalKills=0;
  perfectWave=true;perfectStreak=0;campaignCleared=false;districtRank=0;orderPicks=0;placedThisWave=0;
  markedKillsThisWave=0;shieldBreaksThisWave=0;packKillsThisWave=0;airCallsThisWave=0;maxComboWave=0;
  clinicClock=0;bakeryClock=0;waterClock=0;archiveClock=0;convoyClock=0;

  foundryLevel=1;carpenterLevel=1;volunteersLevel=2;marketLevel=1;armoryLevel=0;quarterLevel=0;
  clinicLevel=0;bakeryLevel=0;lookoutLevel=0;gardensLevel=0;waterLevel=0;archiveLevel=0;
  trapDurability=.12;salvageBonus=.18;explosiveBonus=.08;prepBonus=2;critBonus=.02;cooldownBonus=.04;

  for(let i=0;i<3;i++){laneWallMax[i]=125;laneWalls[i]=125}
  achievements=[];cityMilestoneTier=0;townGrowthKind="";townGrowthT=0;festivalT=0;townSelectedKind="";townSelectT=0;
  objective=objectiveForWave(1);weather=weatherForWave(1);plan=planForWave(1);sewerEventDone=false;

  for(const arr of [rats,shots,traps,burnZones,slowZones,fx,decals,workers,airstrikes,airbombs,streetBlasts,supplies,sewerHoles,townSparkles,townServiceFx,cityConvoys,cityBirds,townBuildingHitboxes])arr.length=0;
  initWorkers();

  $("confirmReset").classList.remove("show");$("confirmReset").setAttribute("aria-hidden","true");
  $("orderModal").classList.remove("show");$("orderModal").setAttribute("aria-hidden","true");
  $("runtimeError").classList.remove("show");$("runtimeError").textContent="";
  $("intro").classList.remove("off");$("start").textContent="BEGIN DEFENDING JAFFA";
  $("app").classList.remove("cityFocus");
  $("cityViewToggle").classList.remove("active");$("cityViewToggle").textContent="EXPAND CITY";
  $("cityAutoBuild").classList.remove("on");$("cityAutoBuild").textContent="AUTO BUILD OFF";
  $("speedToggle").innerHTML="SPEED<br>×1";$("focusLane").innerHTML="FOCUS<br>AUTO";
  document.querySelectorAll(".tool").forEach(x=>x.classList.remove("sel"));
  const markButton=document.querySelector('.tool[data-tool="mark"]');if(markButton)markButton.classList.add("sel");
  showTrapPage(0);showTownPage(0);updateTownButtons();updateCityHUD();syncAudioSettingsUI();hud();drawCombat();drawTown();
  last=performance.now();
  note("EVERYTHING RESET");
}
function openResetDialog(){
  paused=true;
  const m=$("confirmReset");m.classList.add("show");m.setAttribute("aria-hidden","false");
}
function closeResetDialog(){
  const m=$("confirmReset");m.classList.remove("show");m.setAttribute("aria-hidden","true");
  paused=false;last=performance.now();
}

function showTownPage(page){
  townPage=((page%4)+4)%4;
  const groups=[".townPage1",".townPage2",".townPage3",".townPage4"];
  groups.forEach((selector,index)=>{
    document.querySelectorAll(selector).forEach(b=>{
      b.style.display=index===townPage?"inline-flex":"none";
      b.classList.toggle("pageVisible",index===townPage);
    });
  });
  const labels=["DEFENSE DISTRICT","WORKSHOP DISTRICT","CIVIC SERVICES","GARDENS & LEARNING"];
  const next=["WORKSHOPS","SERVICES","CIVIC PROJECTS","DEFENSE"];
  $("townDistrictLabel").textContent=labels[townPage]+" · PAGE "+(townPage+1)+" / 4";
  $("townPageToggle").innerHTML=townPage===3?"BACK<br><b>◀ DEFENSE</b>":"MORE<br><b>"+next[townPage]+" ▶</b>";
  $("cityPageDots").textContent=[0,1,2,3].map(i=>i===townPage?"●":"○").join(" ");
}
$("townPageToggle").onclick=()=>{showTownPage((townPage+1)%4);gameAudio?.event("ui")};
showTownPage(0);

const restored=loadGame();
if(restored){
  $("start").textContent="CONTINUE DEFENDING JAFFA";
  updateTownButtons();
  $("speedToggle").innerHTML="SPEED<br>×"+gameSpeed;
  $("focusLane").innerHTML="FOCUS<br>"+(focusLane<0?"AUTO":laneNames[focusLane]);
  showTrapPage(trapPage);showTownPage(townPage);updateCityHUD();
  $("cityAutoBuild").classList.toggle("on",cityAutoBuild);
  $("cityAutoBuild").textContent=cityAutoBuild?"AUTO BUILD ON":"AUTO BUILD OFF";
}

function startGame(){
  if(started)return;
  ensureGameAudio()?.resume();
  started=true;$("intro").classList.add("off");gameAudio?.event("start");
  plan=planForWave(wave);
  note(prepDuration()+" SECONDS — BUILD FOR "+plan.name);
  showWaveBanner("PREPARE: "+plan.name,plan.desc);
  last=performance.now();
  if(orderNeeded())setTimeout(showBattleOrder,120);
}
const startButton=$("start");
if(startButton){
  startButton.addEventListener("click",startGame);
  startButton.addEventListener("pointerup",startGame);
  startButton.addEventListener("touchend",e=>{e.preventDefault();startGame()},{passive:false});
}
$("intro").addEventListener("pointerup",e=>{if(e.target.id==="intro")startGame()});
function beginWave(){
  phase="wave";spawned=0;killed=0;perfectWave=true;plan=planForWave(wave);
  quota=plan.boss?Math.max(12,8+Math.floor(wave*1.45)):11+wave*4;
  spawnClock=.35;mortarClock=.8;repeaterClock=.3;slingClock=.8;bottleClock=2.7;
  sewerEventDone=false;sewerHoles.length=0;
  placedThisWave=0;markedKillsThisWave=0;shieldBreaksThisWave=0;packKillsThisWave=0;airCallsThisWave=0;maxComboWave=0;
  weather=weatherForWave(wave);objective=objectiveForWave(wave);
  showWaveBanner(plan.name,plan.desc);
  note("OBJECTIVE: "+objective.label+" · FUN MODE");gameAudio?.event(plan.boss?"boss":"wave");
}
function endWave(){
  phase="prep";phaseTime=prepDuration();gameAudio?.event("victory");
  const weatherReward=Math.ceil((27+wave*6)*weather.bonus);
  let reward=Math.ceil((38+wave*8)*(1+marketLevel*.1)*(1+salvageBonus)*FUN_REWARD)+weatherReward+bakeryLevel*10;
  reward+=finishObjective();

  if(perfectWave){
    const perfect=Math.ceil((55+wave*4)*(1+salvageBonus));
    reward+=perfect;perfectStreak++;
    note("WALL BONUS +"+perfect);
  }else perfectStreak=0;

  if(wave%5===0){
    districtRank++;
    const rankReward=Math.ceil((55+districtRank*20)*(1+salvageBonus));
    reward+=rankReward;damage+=1;
    for(let i=0;i<3;i++){
      laneWallMax[i]+=5;
      laneWalls[i]=Math.min(laneWallMax[i],laneWalls[i]+10);
    }
    showWaveBanner("DEFENSE RANK "+districtRank,"+1 DAMAGE · STRONGER WALLS · +"+rankReward+" SALVAGE");
  }

  scrap+=reward;
  for(let i=0;i<3;i++)laneWalls[i]=Math.min(laneWallMax[i],laneWalls[i]+22+carpenterLevel*3+clinicLevel*5+waterLevel*3);

  if(perfectWave&&cityTier()>=2)startCityFestival("PERFECT-WALL FESTIVAL");
  if(wave%5===0&&cityTier()>=2){startCityFestival("DISTRICT RANK FESTIVAL");triggerCityConvoy("RANK CONVOY")}

  if(perfectStreak>=5)unlockAchievement("perfect5","FIVE PERFECT WALLS");
  if(wave>=10)unlockAchievement("wave10","TEN WAVES HELD");
  if(wave>=20)unlockAchievement("wave20","TWENTY WAVES HELD");

  if(wave===30&&!campaignCleared){
    campaignCleared=true;scrap+=500;unlockAchievement("wave30","THIRTY WAVES HELD");
    showWaveBanner("30 WAVES HELD","ENDLESS DEFENSE UNLOCKED · +500 SALVAGE");
  }else if(wave%5!==0){
    showWaveBanner("STREET HELD","NEXT: "+planForWave(wave+1).name);
  }

  wave++;plan=planForWave(wave);weather=weatherForWave(wave);objective=objectiveForWave(wave);
  combo=0;comboT=0;comboRewardTier=0;
  saveGame();buzz([18,45,25]);
  if(orderNeeded())showBattleOrder();
}
function breachLane(lane){
  perfectWave=false;blocks--;
  laneWalls[lane]=laneWallMax[lane]*.64;
  for(let i=rats.length-1;i>=0;i--)if(rats[i].lane===lane)rats.splice(i,1);
  for(let i=traps.length-1;i>=0;i--)if(traps[i].lane===lane)traps.splice(i,1);
  for(let i=burnZones.length-1;i>=0;i--)if(burnZones[i].lane===lane)burnZones.splice(i,1);
  for(let i=slowZones.length-1;i>=0;i--)if(slowZones[i].lane===lane)slowZones.splice(i,1);
  if(marked&&marked.lane===lane)marked=null;
  combo=0;comboT=0;comboRewardTier=0;shake=.9;gameAudio?.event("breach");
  if(blocks<=0){
    note("THE LAST BLOCK HAS FALLEN");paused=true;setTimeout(()=>{openResetDialog();$("confirmResetBtn").focus()},1200);
  }else{
    showWaveBanner(laneNames[lane]+" LANE BREACHED","THE DEFENDERS FALL BACK ONE BLOCK");
    note(laneNames[lane]+" BREACH — FALL BACK");
  }
  buzz([70,55,110]);
}
function initWorkers(){workers.length=0;for(let i=0;i<8;i++)workers.push({x:Math.random()*Math.max(1,TW),speed:12+Math.random()*16,dir:Math.random()<.5?-1:1})}
initWorkers();

function update(dt){
  time+=dt;
  if(comboT>0){comboT-=dt;if(comboT<=0){combo=0;comboRewardTier=0}}
  if(marketLevel>0&&started&&!paused){
    marketTick+=dt;
    if(marketTick>=8){marketTick-=8;scrap+=marketLevel;addFx(CW*.52,CH*.18,"coin",marketLevel)}
  }
  if(!started||paused)return;

  saveClock+=dt;cityUIClock+=dt;cityBuildClock+=dt;
  if(saveClock>=4){saveClock=0;saveGame()}
  if(cityUIClock>=.7){cityUIClock=0;updateTownAffordability();updateCityHUD()}
  if(cityAutoBuild&&phase==="prep"&&cityBuildClock>=4.8){
    cityBuildClock=0;
    const u=chooseCheapestCityUpgrade();
    if(u&&scrap-u.cost()>=35)buyCheapestCityUpgrade();
  }

  clinicClock+=dt;bakeryClock+=dt;waterClock+=dt;archiveClock+=dt;convoyClock+=dt;

  if(clinicLevel>0&&clinicClock>=Math.max(6,12-clinicLevel*.6)){
    clinicClock=0;
    let lane=0;
    for(let i=1;i<3;i++)if(laneWalls[i]/laneWallMax[i]<laneWalls[lane]/laneWallMax[lane])lane=i;
    const heal=2+clinicLevel*2;
    laneWalls[lane]=Math.min(laneWallMax[lane],laneWalls[lane]+heal);
    addTownServiceFx("clinic","+"+heal+" WALL");
  }

  if(bakeryLevel>0&&bakeryClock>=Math.max(8,17-bakeryLevel*.7)){
    bakeryClock=0;
    const food=1+bakeryLevel+Math.floor(gardensLevel*.5);
    scrap+=food;
    addTownServiceFx("bakery","+"+food+" SALVAGE");
  }

  if(waterLevel>0&&waterClock>=Math.max(7,16-waterLevel*.65)){
    waterClock=0;
    if(burnZones.length){
      for(const z of burnZones)z.t-=1.4+waterLevel*.65;
      addTownServiceFx("waterworks","FIRE CREWS");
    }else{
      let lane=0;
      for(let i=1;i<3;i++)if(laneWalls[i]<laneWalls[lane])lane=i;
      laneWalls[lane]=Math.min(laneWallMax[lane],laneWalls[lane]+waterLevel);
      addTownServiceFx("waterworks","WATER CREWS");
    }
  }

  if(archiveLevel>0&&archiveClock>=Math.max(10,24-archiveLevel)){
    archiveClock=0;
    if(objective&&phase==="wave"&&!objective.done&&objective.kind!=="walls"){
      objective.progress+=archiveLevel>=3?1:.5;
      if(objective.progress>=objective.goal){objective.done=true;note("ARCHIVE COMPLETES THE OBJECTIVE RECORD")}
      addTownServiceFx("archive","OBJECTIVE RECORDS");
    }
  }

  if((quarterLevel>0||marketLevel>=2)&&convoyClock>=Math.max(18,34-quarterLevel*2-marketLevel)){
    convoyClock=0;triggerCityConvoy();
  }

  for(const c of cityConvoys){
    c.t+=dt;c.x+=dt*(27+quarterLevel*3);
    if(!c.delivered&&c.x>=TW*.72){
      c.delivered=true;scrap+=c.reward;
      for(let lane=0;lane<3;lane++)laneWalls[lane]=Math.min(laneWallMax[lane],laneWalls[lane]+2+quarterLevel);
      addTownServiceFx("market","CONVOY +"+c.reward);
      note("CITY CONVOY +"+c.reward+" SALVAGE");
    }
    if(c.x>TW+45)c.dead=true;
  }


  rocketCd=Math.max(0,rocketCd-dt);persianCd=Math.max(0,persianCd-dt);
  cannonCd=Math.max(0,cannonCd-dt);supplyCd=Math.max(0,supplyCd-dt);
  repairCd=Math.max(0,repairCd-dt);volleyCd=Math.max(0,volleyCd-dt);
  rallyCd=Math.max(0,rallyCd-dt);rallyTime=Math.max(0,rallyTime-dt);bellsCd=Math.max(0,bellsCd-dt);bellsTime=Math.max(0,bellsTime-dt);
  mortarClock-=dt;repeaterClock-=dt;slingClock-=dt;bottleClock-=dt;

  for(let lane=0;lane<3;lane++)if(laneWalls[lane]<=0)breachLane(lane);

  if(phase==="prep"){
    phaseTime-=dt;
    if(phaseTime<=0)beginWave();
  }else{
    spawnClock-=dt;
    if(spawned<quota&&spawnClock<=0){
      const formationLane=Math.floor(Math.random()*3);
      const groupSize=plan.boss&&spawned<(plan.bossCount||1)?1:Math.min(
        quota-spawned,
        1+(Math.random()<.78?1:0)+(wave>1&&Math.random()<.48?1:0)
      );
      for(let i=0;i<groupSize;i++){
        const sameLane=Math.random()<.72?formationLane:null;
        if(spawnRat(null,sameLane))spawned++;
      }
      spawnClock=Math.max(.58,plan.gap*.82-wave*.004)*(.92+Math.random()*.38);
    }
    if(killed>=quota&&rats.length===0)endWave();
  }

  for(const s of airstrikes){
    s.t+=dt;
    const maxDrops=s.maxDrops||7;while(s.dropped<maxDrops&&s.t>.58+s.dropped*.31){
      const p=.18+s.dropped*.105,x=wallX()+90+p*(CW-wallX()-170),lane=s.dropped%3;
      airbombs.push({x,y:CH*.19,targetY:laneY(lane,x)-3,lane,vy:55,t:0});s.dropped++;
    }
  }
  for(const b of airbombs){
    b.t+=dt;b.vy+=340*dt;b.y+=b.vy*dt;
    if(b.y>=b.targetY){
      b.dead=true;
      for(const r of rats){
        const lanePenalty=Math.abs(r.lane-b.lane)*24;
        if(!r.dead&&Math.abs(r.x-b.x)<92-lanePenalty)hit(r,Math.max(28,105-lanePenalty)*(1+explosiveBonus));
      }
      burnZones.push({x:b.x,lane:b.lane,t:2.9,radius:58});
      addFx(b.x,b.targetY-4,"blast",22);shake=Math.max(shake,.72);buzz(22);
    }
  }

  for(const b of streetBlasts){
    b.t+=dt;b.x=wallX()+18+(CW-wallX()-75)*Math.min(1,b.t/b.dur);
    for(const r of rats){
      if(r.dead||r.submerged||r.lane!==b.lane||b.hit[r.id])continue;
      if(Math.abs(r.x-b.x)<32){b.hit[r.id]=1;hit(r,r.type==="ironback"?82:105);addFx(r.x,r.y-14,"impact",8)}
    }
    if(b.t>=b.dur)b.dead=true;
  }

  for(const s of supplies){
    s.t+=dt;
    if(!s.landed){
      s.vy+=235*dt;s.y+=s.vy*dt;
      if(s.y>=s.targetY){
        s.y=s.targetY;s.landed=true;s.landT=1.8;
        const amount=70+marketLevel*8+quarterLevel*6;
        scrap+=amount;
        for(let lane=0;lane<3;lane++)laneWalls[lane]=Math.min(laneWallMax[lane],laneWalls[lane]+12+quarterLevel*2);
        addFx(s.x,s.y,"dust",13);note("SUPPLIES: +"+amount+" SALVAGE");buzz([18,18,42]);saveGame();
      }
    }else if((s.landT-=dt)<=0)s.dead=true;
  }

  for(const t of traps){
    if(t.used||t.type!=="boltpost")continue;
    t.cooldown-=dt;
    if(t.cooldown<=0){
      let target=null,best=1e9;
      for(const r of rats){
        if(r.dead||r.submerged||r.lane!==t.lane)continue;
        const d=Math.abs(r.x-t.x);
        if(d<155&&d<best){best=d;target=r}
      }
      if(target){
        shots.push({
          sx:t.x,sy:t.y-34,x:t.x,y:t.y-34,tx:target.x,ty:target.y-15,r:target,
          dmg:8+armoryLevel*1.4,t:0,dur:.18,kind:"bolt",arc:3,crit:false
        });
        addFx(t.x,t.y-35,"muzzle",1);
        t.cooldown=Math.max(.58,1.08-armoryLevel*.045);
      }else t.cooldown=.2;
    }
  }

  fireClock-=dt;
  if(fireClock<=0){
    const t=currentTarget();
    if(t){const boost=bellsTime>0?1.7:rallyTime>0?1.45:1;fireAt(t,boost,0,"shell");fireClock=fireRate/boost}
  }

  for(let i=1;i<crew;i++)if(Math.random()<dt*(.82+i*.14)){
    const desired=(i-1)%3;
    const live=engageableRats().filter(r=>r.lane===desired);
    const priority=marked&&!marked.dead&&!marked.submerged&&marked.x<=engagementX()?[marked]:[];
    const all=engageableRats(),pool=priority.length?priority:(live.length?live:all);
    if(pool.length)fireAt(pool[Math.floor(Math.random()*Math.min(5,pool.length))],.45,i,"bullet");
  }

  if(phase==="wave"&&mortarClock<=0){
    const t=densestTarget();
    if(t){fireAt(t,.92,0,"mortar");mortarClock=Math.max(2.5,3.6-foundryLevel*.16)}
    else mortarClock=.35;
  }
  if(phase==="wave"&&repeaterClock<=0){
    const t=farthestTarget();
    if(t){
      fireAt(t,.22,3,"burst");fireAt(t,.22,4,"burst");fireAt(t,.22,5,"burst");
      repeaterClock=Math.max(1.35,2.25-volunteersLevel*.12);
    }else repeaterClock=.25;
  }
  if(phase==="wave"&&armoryLevel>=2&&slingClock<=0){
    const t=farthestTarget();
    if(t){fireAt(t,.38,0,"stone");slingClock=Math.max(1.5,2.35-armoryLevel*.14)}
    else slingClock=.3;
  }
  if(phase==="wave"&&armoryLevel>=3&&bottleClock<=0){
    const t=densestTarget();
    if(t){fireAt(t,.15,0,"bottle");bottleClock=Math.max(6.2,8.8-armoryLevel*.25)}
    else bottleClock=.5;
  }

  const WX=wallX();
  for(const r of rats){
    r.anim+=dt*(2+r.speed*.035);r.y=laneY(r.lane,r.x);
    r.jump=Math.max(0,r.jump-dt);r.buffed=Math.max(0,r.buffed-dt);r.snared=Math.max(0,r.snared-dt);
    if(!r.entered&&r.x<CW-2){r.entered=true;addFx(CW-5,r.y-4,"dust",4)}
    if(r.dead){r.deathT+=dt;continue}

    if(r.submerged&&r.x<=engagementX()+(r.type==="tunnelking"?75:22)){
      r.submerged=false;r.surfaceFx=true;r.jump=r.type==="tunnelking"?.55:.32;
      addFx(r.x,r.y-8,"dust",r.type==="tunnelking"?24:12);
      if(r.type==="tunnelking"){shake=.7;showWaveBanner("TUNNEL KING SURFACES","THE CENTER OF THE YARD ERUPTS")}
    }
    const onWire=traps.some(t=>!t.used&&t.type==="wire"&&t.lane===r.lane&&Math.abs(r.x-t.x)<45);
    const inMint=traps.some(t=>!t.used&&t.type==="mint"&&t.lane===r.lane&&Math.abs(r.x-t.x)<56);
    r.decoy=null;

    r.hit=Math.max(0,r.hit-dt);
    let mult=r.buffed>0?1.13:1;
    if(weather.kind==="rain")mult*=.90;
    if(bellsTime>0&&r.x<=engagementX())mult*=.62;
    if(inMint)mult*=.78;
    if(r.snared>0)mult=0;

    if(r.type==="screecher"&&!r.submerged){
      r.shriek-=dt;
      if(r.shriek<=0){
        r.shriek=4.4;
        for(const q of rats)if(!q.dead&&q.lane===r.lane&&Math.abs(q.x-r.x)<145)q.buffed=Math.max(q.buffed,2.8);
        addFx(r.x,r.y-26,"sonic",12);
      }
    }


    if(r.type==="torchrat"&&!r.submerged){
      let fireTarget=null,bestFire=1e9;
      for(const t of traps){
        if(t.used||t.lane!==r.lane)continue;
        const d=Math.abs(r.x-t.x);
        if(d<52&&d<bestFire){bestFire=d;fireTarget=t}
      }
      if(fireTarget){
        r.torch+=dt;
        if((fireTarget.type==="oil"||fireTarget.type==="olive")&&r.torch>.28){
          fireTarget.used=true;r.torch=0;
          burnZones.push({x:fireTarget.x,lane:fireTarget.lane,t:fireTarget.type==="olive"?6.2:5.5,radius:fireTarget.type==="olive"?96:88});
          addFx(fireTarget.x,fireTarget.y-18,"blast",16);note("TORCH RAT IGNITED OIL");
        }else{
          fireTarget.hp-=dt*13;
          if(Math.random()<dt*6)addFx(fireTarget.x,fireTarget.y-12,"fire",1);
          if(fireTarget.hp<=0){fireTarget.used=true;addFx(fireTarget.x,fireTarget.y-8,"fire",10)}
        }
      }else r.torch=0;
    }

    let sapperBusy=false;
    if(r.type==="sapper"&&!r.submerged){
      let target=null,best=1e9;
      for(const t of traps){
        if(t.used||t.lane!==r.lane)continue;
        const d=r.x-t.x;
        if(d>=-8&&d<88&&Math.abs(d)<best){best=Math.abs(d);target=t}
      }
      if(target&&Math.abs(r.x-target.x)<48){
        sapperBusy=true;mult=0;r.sabotage+=dt;
        target.hp-=dt*(22+wave*.25);
        if(Math.random()<dt*7)addFx(target.x,target.y-12,"spark",1);
        if(target.hp<=0){
          target.used=true;r.sabotage=0;
          addFx(target.x,target.y-8,"dust",12);
          note("SAPPER DESTROYED "+target.type.toUpperCase());
        }
      }else r.sabotage=0;
    }

    if(!r.submerged&&!sapperBusy)for(const t of traps){
      if(t.used||t.lane!==r.lane||Math.abs(r.x-t.x)>(t.type==="fruitcart"?52:t.type==="mint"?56:44))continue;
      t.armed=Math.max(0,t.armed-dt);
      if(t.armed>0)continue;

      if(t.type==="wire"){
        if(r.type==="hound"&&!r.leaped){r.leaped=true;r.jump=.55;r.x-=68;addFx(r.x,r.y-18,"dust",7);continue}
        mult*=r.type==="ironback"?.47:.24;
        t.hp-=dt*(r.type==="brute"||r.type==="queen"||r.type==="ironback"?2.5:1);
        if(Math.random()<dt*5)addFx(r.x,r.y-4,"spark",1);
        if(t.hp<=0){t.used=true;addFx(t.x,t.y,"dust",8)}
      }else if(t.type==="spikes"){
        hit(r,(onWire?29:19)*dt);mult*=.54;t.hp-=dt*(r.type==="brute"||r.type==="queen"||r.type==="ironback"?1.8:1);
        if(t.hp<=0)t.used=true;
      }else if(t.type==="caltrops"){
        mult*=r.type==="ironback"?.88:.72;hit(r,(r.type==="ironback"?3.5:7.5)*dt);
        t.hp-=dt*(r.type==="brute"||r.type==="queen"||r.type==="ironback"?1.6:1);
        if(t.hp<=0){t.used=true;addFx(t.x,t.y,"spark",5)}
      }else if(t.type==="snare"){
        if(!t.holding){
          t.holding=r;r.snared=r.type==="queen"?.8:r.type==="ironback"?1.05:r.type==="brute"?1.35:2.5;
          addFx(r.x,r.y-6,"spark",5);
        }
        if(t.holding===r&&r.snared>0)mult=0;
        if(t.holding===r&&r.snared<=0){t.used=true;t.holding=null}
      }else if(t.type==="decoy"){
        r.decoy=t;mult=0;t.hp-=Math.max(4,r.dmg)*dt*.72;
        if(Math.random()<dt*4)addFx(t.x,t.y-12,"dust",1);
        if(t.hp<=0){t.used=true;r.decoy=null;addFx(t.x,t.y-10,"dust",10)}
      }else if(t.type==="sandbags"){
        mult=0;
        t.hp-=Math.max(5,r.dmg)*dt*(r.type==="brute"||r.type==="queen"||r.type==="tunnelking"?1.35:1);
        if(Math.random()<dt*3)addFx(t.x,t.y-12,"dust",1);
        if(t.hp<=0){t.used=true;addFx(t.x,t.y-10,"dust",13)}
      }else if(t.type==="flamebarrel"){
        t.used=true;
        const base=72*(1+explosiveBonus);
        for(const q of rats)if(!q.dead&&Math.abs(q.lane-t.lane)<=1&&Math.abs(q.x-t.x)<86-Math.abs(q.lane-t.lane)*22)hit(q,base);
        burnZones.push({x:t.x,lane:t.lane,t:4.7,radius:75});
        addFx(t.x,t.y-18,"blast",20);shake=Math.max(shake,.55);buzz([18,20,40]);
      }else if(t.type==="mint"){
        hit(r,5.5*dt);
        mult*=.6;
        t.hp-=dt*(r.type==="brute"||r.type==="queen"||r.type==="ironback"?1.3:0.5);
        if(Math.random()<dt*4)addFx(t.x,t.y-10,"poison",1);
        if(t.hp<=0){t.used=true;slowZones.push({kind:"mint",x:t.x,lane:t.lane,t:3.5,radius:68});addFx(t.x,t.y-10,"poison",9)}
      }else if(t.type==="olive"){
        t.used=true;
        slowZones.push({kind:"olive",x:t.x,lane:t.lane,t:5.8,radius:88});
        addFx(t.x,t.y-8,"spark",8);note("OLIVE JAR SPILLED");
      }else if(t.type==="citrus"){
        t.used=true;
        for(const q of rats)if(!q.dead&&Math.abs(q.lane-t.lane)<=1&&Math.abs(q.x-t.x)<72-Math.abs(q.lane-t.lane)*18)hit(q,Math.max(18,58+explosiveBonus*18-Math.abs(q.lane-t.lane)*8));
        slowZones.push({kind:"fruit",x:t.x,lane:t.lane,t:3.8,radius:62});
        addFx(t.x,t.y-10,"blast",12);buzz([14,14,28]);
      }else if(t.type==="fruitcart"){
        r.decoy=t;mult=0;t.hp-=Math.max(4,r.dmg)*dt*(r.type==="brute"||r.type==="queen"?1.1:.8);
        if(Math.random()<dt*5)addFx(t.x,t.y-12,"dust",1);
        if(t.hp<=0){t.used=true;slowZones.push({kind:"fruit",x:t.x,lane:t.lane,t:4.8,radius:74});r.decoy=null;addFx(t.x,t.y-10,"dust",12)}
      }else if(t.type==="pitfall"){
        t.used=true;
        if(r.type==="queen"||r.type==="tunnelking"||r.type==="brute"||r.type==="ironback"){hit(r,115);r.snared=Math.max(r.snared,1.5)}
        else hit(r,999);
        addFx(t.x,t.y-4,"dust",15);
      }else if(t.type==="tripbell"){
        t.used=true;
        rats.forEach(q=>q.marked=false);r.marked=true;marked=r;r.snared=Math.max(r.snared,1.2);
        engageableRats().filter(q=>q.lane===r.lane).slice(0,5).forEach((q,i)=>setTimeout(()=>fireAt(q,.75,1,"volley"),i*35));
        note(laneNames[r.lane]+" ALARM WIRE");
        buzz([12,12,28]);
      }else if(t.type==="mine"){
        t.used=true;
        const ignited=burnZones.some(z=>Math.abs(z.lane-t.lane)<=1&&Math.abs(z.x-t.x)<115);
        const radius=ignited?142:100,base=(ignited?120:82)*(1+explosiveBonus);
        for(const q of rats){
          const lanePenalty=Math.abs(q.lane-t.lane)*24;
          if(!q.dead&&Math.abs(q.x-t.x)<radius-lanePenalty)hit(q,Math.max(25,base-lanePenalty*.8));
        }
        if(ignited){
          for(let lane=0;lane<3;lane++)burnZones.push({x:t.x,lane,t:3.7,radius:lane===t.lane?92:58});
          note("INFERNO MINE");
        }
        addFx(t.x,t.y-8,"blast",ignited?25:18);shake=ignited?.95:.72;buzz([18,20,50]);
      }else if(t.type==="oil"){
        t.used=true;burnZones.push({x:t.x,lane:t.lane,t:5.3,radius:82});
        if(t.lane>0)burnZones.push({x:t.x,lane:t.lane-1,t:3.4,radius:47});
        if(t.lane<2)burnZones.push({x:t.x,lane:t.lane+1,t:3.4,radius:47});
        addFx(t.x,t.y-42,"fire",18);shake=.28;buzz([20,20,32]);
      }
    }

    for(const z of burnZones)if(z.lane===r.lane&&Math.abs(r.x-z.x)<z.radius){r.burn=Math.max(r.burn,.25);hit(r,10.5*dt*(weather.kind==="rain"?.52:1))}
    for(const z of slowZones)if(z.lane===r.lane&&Math.abs(r.x-z.x)<z.radius){mult*=z.kind==="olive"?.46:z.kind==="mint"?.6:.7;if(z.kind==="mint")hit(r,3.2*dt);if(z.kind==="fruit")hit(r,1.5*dt)}
    if(r.burn>0)r.burn-=dt;

    if(r.type==="shaman"&&r.x>WX+150){
      r.cast-=dt;
      if(r.cast<=0){
        r.cast=4.1;
        for(const q of rats)if(!q.dead&&q.lane===r.lane&&Math.abs(q.x-r.x)<125){
          q.hp=Math.min(q.max,q.hp+15);q.buffed=Math.max(q.buffed,2.4);
        }
        addFx(r.x,r.y-34,"poison",12);
      }
    }
    if((r.type==="queen"||r.type==="tunnelking")&&r.x>WX+145){
      r.summon-=dt;
      if(r.summon<=0){
        r.summon=r.type==="tunnelking"?2.9:3.6;
        const lane=Math.max(0,Math.min(2,r.lane+(Math.random()<.5?-1:1)));
        spawnRat(r.type==="tunnelking"?"burrower":Math.random()<.45?"plague":"scab",lane,true);
        addFx(r.x+25,r.y-20,r.type==="tunnelking"?"dust":"poison",13);
      }
    }

    if(r.x>WX+30){r.state="walk";r.x-=r.speed*mult*dt}
    else{
      r.state="attack";r.attack-=dt;
      if(r.attack<=0){
        let d=r.dmg*(.078+wave*.002);
        if(r.type==="bomber"){
          d*=3.2;
          for(const q of rats)if(q!==r&&!q.dead&&q.lane===r.lane&&Math.abs(q.x-r.x)<75)hit(q,42);
          hit(r,999);addFx(r.x,r.y-12,"blast",18);shake=.8;
        }
        if(r.type==="queen"||r.type==="tunnelking"){
          laneWalls[r.lane]-=d;
          for(let lane=0;lane<3;lane++)if(lane!==r.lane)laneWalls[lane]-=d*(r.type==="tunnelking"?.42:.32);
        }else laneWalls[r.lane]-=d;
        r.attack=.38;shake=Math.min(1,shake+.07);addFx(WX+8,laneY(r.lane,WX)-18,"dust",2);
      }
    }
  }

  for(const s of shots){
    s.t+=dt;const p=Math.min(1,s.t/s.dur),arc=4*p*(1-p);
    s.x=s.sx+(s.tx-s.sx)*p;s.y=s.sy+(s.ty-s.sy)*p-s.arc*arc;
    if((s.kind==="rocket"||s.kind==="mortar")&&Math.random()<dt*34)addFx(s.x,s.y,"smoke",1);
    if(s.t>=s.dur){
      if(s.r&&!s.r.dead)hit(s.r,s.dmg);
      if(s.kind==="stone"&&s.r&&!s.r.dead){s.r.x+=18;addFx(s.r.x,s.r.y-8,"dust",5)}
      if(s.kind==="bottle"){
        const lane=s.r?s.r.lane:1,x=s.r?s.r.x:s.tx;
        burnZones.push({x,lane,t:4.1,radius:62});
      }
      const splash=s.kind==="rocket"?88:s.kind==="mortar"?72:(s.kind==="shell"&&foundryLevel>=3?48:0);
      if(splash>0&&s.r){
        const factor=s.kind==="rocket"?.38:s.kind==="mortar"?.5:.2;
        for(const q of rats)if(q!==s.r&&!q.dead&&q.lane===s.r.lane&&Math.abs(q.x-s.tx)<splash)hit(q,s.dmg*factor);
      }
      s.dead=true;
      addFx(s.tx,s.ty,(s.kind==="rocket"||s.kind==="mortar"||s.kind==="bottle")?"blast":"impact",(s.kind==="rocket"||s.kind==="mortar")?16:4);
      if(s.crit)addFx(s.tx,s.ty,"crit",7);
      if(s.kind==="rocket")shake=.78;
      if(s.kind==="mortar")shake=Math.max(shake,.34);
    }
  }

  for(const t of traps){t.anim+=dt*8;t.armed=Math.max(0,t.armed-dt)}
  for(const z of burnZones)z.t-=dt*(1+waterLevel*.18);
  for(const z of slowZones)z.t-=dt*(z.kind==="mint"?1.18:1);
  for(const f of fx){f.t+=dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=250*dt}
  for(const d of decals)d.t-=dt;
  const desiredWorkers=Math.min(28,8+Math.floor(cityProsperity()*.65)+volunteersLevel);
  while(workers.length<desiredWorkers)workers.push({x:Math.random()*Math.max(1,TW),speed:10+Math.random()*20,dir:Math.random()<.5?-1:1});
  while(workers.length>desiredWorkers)workers.pop();
  for(const w of workers){w.x+=w.speed*w.dir*dt;if(w.x<10){w.x=10;w.dir=1}if(w.x>TW-10){w.x=TW-10;w.dir=-1}}
  townGrowthT=Math.max(0,townGrowthT-dt);
  for(const s of townSparkles){s.t-=dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=18*dt}
  for(let i=townSparkles.length-1;i>=0;i--)if(townSparkles[i].t<=0)townSparkles.splice(i,1);
  const wantedBirds=Math.min(16,Math.max(2,cityTier()*2));
  while(cityBirds.length<wantedBirds)cityBirds.push({x:Math.random()*TW,y:18+Math.random()*Math.max(20,TH*.45),speed:8+Math.random()*18,phase:Math.random()*6});
  while(cityBirds.length>wantedBirds)cityBirds.pop();
  for(const b of cityBirds){b.x+=b.speed*dt;if(b.x>TW+12)b.x=-12;b.phase+=dt*4}
  townSelectT=Math.max(0,townSelectT-dt);
  if(townSelectT<=0&&townSelectedKind){
    townSelectedKind="";
    document.querySelectorAll(".townBtn").forEach(b=>b.classList.remove("citySelected"));
  }
  festivalT=Math.max(0,festivalT-dt);
  for(const f of townServiceFx){f.t-=dt;f.y-=dt*7}
  for(let i=townServiceFx.length-1;i>=0;i--)if(townServiceFx[i].t<=0)townServiceFx.splice(i,1);
  for(let i=cityConvoys.length-1;i>=0;i--)if(cityConvoys[i].dead)cityConvoys.splice(i,1);

  for(let i=rats.length-1;i>=0;i--)if(rats[i].dead&&rats[i].deathT>(rats[i].type==="queen"?1.15:.7))rats.splice(i,1);
  for(let i=shots.length-1;i>=0;i--)if(shots[i].dead)shots.splice(i,1);
  for(let i=fx.length-1;i>=0;i--)if(fx[i].t>fx[i].life)fx.splice(i,1);
  for(let i=traps.length-1;i>=0;i--)if(traps[i].used)traps.splice(i,1);
  for(let i=burnZones.length-1;i>=0;i--)if(burnZones[i].t<=0)burnZones.splice(i,1);
  for(let i=slowZones.length-1;i>=0;i--)if(slowZones[i].t<=0)slowZones.splice(i,1);
  for(let i=decals.length-1;i>=0;i--)if(decals[i].t<=0)decals.splice(i,1);
  for(let i=airstrikes.length-1;i>=0;i--)if(airstrikes[i].t>airstrikes[i].dur)airstrikes.splice(i,1);
  for(let i=airbombs.length-1;i>=0;i--)if(airbombs[i].dead)airbombs.splice(i,1);
  for(let i=streetBlasts.length-1;i>=0;i--)if(streetBlasts[i].dead)streetBlasts.splice(i,1);
  for(let i=supplies.length-1;i>=0;i--)if(supplies[i].dead)supplies.splice(i,1);
  for(let i=sewerHoles.length-1;i>=0;i--)if(sewerHoles[i].dead)sewerHoles.splice(i,1);

  if(marked&&marked.dead)marked=null;shake=Math.max(0,shake-dt*2.8);hud();
}

function drawFlag(ctx,x,y,w,h,phase=0){
  const flutter=Math.sin(time*4+phase)*h*.05;ctx.save();ctx.translate(x,y);
  ctx.strokeStyle="#24180e";ctx.lineWidth=Math.max(2,w*.04);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,h*1.35);ctx.stroke();
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(w,h*.08+flutter);ctx.lineTo(w,h*.35+flutter);ctx.lineTo(0,h*.28);ctx.closePath();ctx.fillStyle="#111";ctx.fill();
  ctx.beginPath();ctx.moveTo(0,h*.28);ctx.lineTo(w,h*.35+flutter);ctx.lineTo(w,h*.66+flutter);ctx.lineTo(0,h*.58);ctx.closePath();ctx.fillStyle="#f1ead5";ctx.fill();
  ctx.beginPath();ctx.moveTo(0,h*.58);ctx.lineTo(w,h*.66+flutter);ctx.lineTo(w,h+flutter);ctx.lineTo(0,h*.9);ctx.closePath();ctx.fillStyle="#2d713b";ctx.fill();
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(w*.42,h*.46);ctx.lineTo(0,h*.9);ctx.closePath();ctx.fillStyle="#b62e2c";ctx.fill();ctx.restore();
}
function makePattern(ctx,a,b){
  const c=document.createElement("canvas");c.width=48;c.height=48;const g=c.getContext("2d");
  g.fillStyle=a;g.fillRect(0,0,48,48);g.fillStyle=b;
  for(let y=0;y<48;y+=16)for(let x=0;x<48;x+=16)g.fillRect(x+((y/16)%2)*2,y,14,14);
  g.fillStyle="#74502e";let seed=17;
  for(let i=0;i<24;i++){seed=(seed*9301+49297)%233280;const x=seed/233280*48;seed=(seed*9301+49297)%233280;const y=seed/233280*48;g.fillRect(x,y,2,1)}
  return ctx.createPattern(c,"repeat");
}
const dirtPat=makePattern(cg,"#a57540","#8d6136"),wallPat=makePattern(cg,"#705038","#5b3d2a");

function drawHouse(ctx,x,y,w,h){
  ctx.fillStyle="#caa36e";ctx.fillRect(x,y,w,h);ctx.fillStyle="#6d362b";
  for(let i=0;i<3;i++){ctx.fillRect(x+8+i*(w-16)/3,y+h*.42,12,18);ctx.fillStyle="#e6bf5d";ctx.fillRect(x+10+i*(w-16)/3,y+h*.45,8,8);ctx.fillStyle="#6d362b"}
  ctx.fillStyle="#7c6040";ctx.fillRect(x,y-8,w,8);
}
function drawDefender(ctx,x,y,type,phase=0,scale=1){
  const bob=Math.sin(time*8+phase)*1.2;ctx.save();ctx.translate(x,y+bob);ctx.scale(scale,scale);
  ctx.fillStyle="#d6b487";ctx.beginPath();ctx.arc(0,-22,6,0,7);ctx.fill();
  ctx.fillStyle=type==="repair"?"#6a5a3f":"#4d5d49";ctx.fillRect(-6,-16,12,18);
  ctx.fillStyle="#3f2a1f";ctx.fillRect(-5,2,4,10);ctx.fillRect(1,2,4,10);
  if(type==="rifle"){ctx.strokeStyle="#3a2818";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(3,-11);ctx.lineTo(18,-8);ctx.stroke()}
  if(type==="launcher"){ctx.strokeStyle="#42513d";ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(5,-10);ctx.lineTo(20,-14);ctx.stroke()}
  if(type==="repair"){ctx.strokeStyle="#9c722c";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(4,-8);ctx.lineTo(13,0);ctx.stroke()}
  if(type==="rally"){ctx.strokeStyle="#a52f24";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(5,-14);ctx.lineTo(16,-22);ctx.stroke()}
  ctx.fillStyle="#b92f2b";ctx.fillRect(-7,-7,14,3);ctx.restore();
}

function drawTargetTriangle(ctx,r){
  if(!r||r.dead||r.submerged)return;
  const s=r.scale;
  const queen=r.type==="queen"||r.type==="tunnelking";
  const bh=(r.type==="tunnelking"?39:queen?35:r.type==="brute"?25:r.type==="carrier"?27:r.type==="hound"?16:19)*s;
  const bob=Math.sin(time*7.5)*4;
  const x=r.x, y=r.y-bh*2.85+bob;
  ctx.save();
  ctx.translate(x,y);
  ctx.fillStyle="#d63a2c";
  ctx.strokeStyle="#5a1711";
  ctx.lineWidth=2;
  ctx.beginPath();
  ctx.moveTo(0,16);
  ctx.lineTo(-12,0);
  ctx.lineTo(12,0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawRat(ctx,r){
  const jumpLift=r.jump>0?Math.sin((.55-r.jump)/.55*Math.PI)*34:0;
  const step=Math.sin(r.anim*8),hop=Math.abs(Math.sin(r.anim*6))*2+jumpLift,s=r.scale,x=r.x,y=r.y-hop;
  let body="#5b5145",dark="#3e372f",eye="#d63a2c";
  if(r.type==="plague"){body="#5d6041";dark="#454633";eye="#cdd14c"}
  if(r.type==="bomber"){body="#4f463a";dark="#332c25"}
  if(r.type==="shaman"){body="#4f4f42";dark="#364230";eye="#b8db57"}
  if(r.type==="brute"){body="#716454";dark="#4b4238"}
  if(r.type==="ironback"){body="#5d5549";dark="#302f2d";eye="#e45535"}
  if(r.type==="burrower"){body="#6c5845";dark="#3a3028";eye="#ed5b35"}
  if(r.type==="screecher"){body="#65554a";dark="#392f2a";eye="#f09b3d"}
  if(r.type==="packrat"){body="#6c6252";dark="#40382f";eye="#e6c34b"}
  if(r.type==="shieldrat"){body="#655d51";dark="#35332f";eye="#dd553d"}
  if(r.type==="splitter"){body="#6c584c";dark="#3e302b";eye="#d9b348"}
  if(r.type==="sapper"){body="#62584a";dark="#343029";eye="#ef783f"}
  if(r.type==="torchrat"){body="#68513f";dark="#362b24";eye="#ff7b34"}
  if(r.type==="carrier"){body="#776655";dark="#44392f";eye="#d9b34b"}
  if(r.type==="claimrat"){body="#66584b";dark="#302923";eye="#ff643c"}
  if(r.type==="tunnelking"){body="#725b48";dark="#352b24";eye="#ff492e"}
  if(r.type==="queen"){body="#766553";dark="#493d35";eye="#ff3b2d"}
  const queen=r.type==="queen"||r.type==="tunnelking";
  const bw=(r.type==="tunnelking"?70:queen?62:r.type==="brute"?44:r.type==="carrier"?47:r.type==="hound"?34:r.type==="shaman"?34:32)*s;
  const bh=(r.type==="tunnelking"?39:queen?35:r.type==="brute"?25:r.type==="carrier"?27:r.type==="hound"?16:19)*s;
  const hx=(queen?28:r.type==="hound"?18:r.type==="brute"?20:16)*s;
  const foul = Math.min(1,.2+wave*.015+(r.type==="plague"||r.type==="carrier"||r.type==="queen"||r.type==="tunnelking"?.35:0)+(r.type==="brute"||r.type==="hound"?.12:0));
  ctx.save();
  if(r.submerged){
    ctx.translate(x,r.y);
    ctx.fillStyle="#705037";ctx.beginPath();ctx.ellipse(0,0,25*s,7*s,0,0,7);ctx.fill();
    ctx.fillStyle="#8d653e";ctx.beginPath();ctx.ellipse(-7*s,-3*s,12*s,4*s,0,0,7);ctx.fill();
    ctx.strokeStyle="#493421";ctx.lineWidth=2;
    for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(i*7*s,-2);ctx.lineTo((i*7+3)*s,-9-Math.abs(i)*2);ctx.stroke()}
    ctx.restore();return;
  }

  if(r.buffed>0){
    ctx.strokeStyle="rgba(126,190,65,.55)";
    ctx.lineWidth=3;
    ctx.beginPath();
    ctx.ellipse(x,y-bh*.4,bw*1.08,bh*1.35,0,0,7);
    ctx.stroke();
  }

  ctx.translate(x,y);
  if(r.dead){ctx.globalAlpha=Math.max(0,1-r.deathT*(queen?.55:.8));ctx.rotate(queen?.45:.9)}
  ctx.strokeStyle="#a87b73";ctx.lineWidth=Math.max(2,3*s);
  ctx.beginPath();ctx.moveTo(bw*.48,-bh*.08);ctx.lineTo(bw*.82,-bh*.62);ctx.lineTo(bw*1.12,-bh*.25);ctx.lineTo(bw*1.42,-bh*.15);ctx.stroke();
  if(queen){
    ctx.fillStyle="#6a594a";ctx.beginPath();ctx.ellipse(bw*.35,-bh*.25,bw*.72,bh*1.05,0,0,7);ctx.fill();
    ctx.fillStyle="#8a744d";for(const p of [[18,-28],[35,-21],[29,-8],[8,-13]]){ctx.beginPath();ctx.arc(p[0]*s,p[1]*s,6*s,0,7);ctx.fill()}
  }
  ctx.fillStyle=body;ctx.beginPath();
  ctx.moveTo(-bw*.76,-bh*.18);
  ctx.lineTo(-bw*.58,-bh*.72);
  ctx.lineTo(-bw*.34,-bh*.97);
  ctx.lineTo(-bw*.16,-bh*.78);
  ctx.lineTo(bw*.03,-bh*1.06);
  ctx.lineTo(bw*.24,-bh*.82);
  ctx.lineTo(bw*.48,-bh*.96);
  ctx.lineTo(bw*.82,-bh*.62);
  ctx.lineTo(bw,-bh*.18);
  ctx.lineTo(bw*.82,bh*.38);
  ctx.lineTo(bw*.46,bh*.54);
  ctx.lineTo(bw*.13,bh*.42);
  ctx.lineTo(-bw*.2,bh*.58);
  ctx.lineTo(-bw*.56,bh*.35);
  ctx.closePath();ctx.fill();

  ctx.fillStyle=dark;ctx.beginPath();
  ctx.moveTo(-hx+8*s,-bh*1.18);
  ctx.lineTo(-hx-2*s,-bh*1.5);
  ctx.lineTo(-hx-8*s,-bh*1.16);
  ctx.lineTo(-hx-19*s,-bh*.94);
  ctx.lineTo(-hx-27*s,-bh*.62);
  ctx.lineTo(-hx-17*s,-bh*.38);
  ctx.lineTo(-hx+5*s,-bh*.4);
  ctx.lineTo(-hx+12*s,-bh*.78);
  ctx.closePath();ctx.fill();

  ctx.fillStyle="#b89488";
  ctx.beginPath();ctx.moveTo((-hx-8*s),-bh*1.22);ctx.lineTo((-hx-4*s),-bh*1.72);ctx.lineTo((-hx+1*s),-bh*1.22);ctx.fill();
  ctx.beginPath();ctx.moveTo((-hx+1*s),-bh*1.23);ctx.lineTo((-hx+7*s),-bh*1.78);ctx.lineTo((-hx+11*s),-bh*1.17);ctx.fill();

  ctx.fillStyle="#d0b092";ctx.beginPath();
  ctx.moveTo(-hx-15*s,-bh*.77);ctx.lineTo(-hx-31*s,-bh*.58);ctx.lineTo(-hx-17*s,-bh*.41);ctx.lineTo(-hx-6*s,-bh*.52);ctx.closePath();ctx.fill();
  ctx.fillStyle=eye;ctx.beginPath();ctx.arc(-hx-7*s,-bh*.92,(queen?2.8:2.1)*s,0,7);ctx.fill();

  ctx.fillStyle="#efe8d5";
  ctx.beginPath();ctx.moveTo(-hx-22*s,-bh*.53);ctx.lineTo(-hx-17*s,-bh*.5);ctx.lineTo(-hx-20*s,-bh*.29);ctx.fill();
  ctx.beginPath();ctx.moveTo(-hx-16*s,-bh*.5);ctx.lineTo(-hx-11*s,-bh*.48);ctx.lineTo(-hx-14*s,-bh*.27);ctx.fill();
  ctx.strokeStyle=dark;ctx.lineWidth=Math.max(2,3*s);const a=step*3*s,b=-step*3*s;
  for(const lx of [-bw*.45,-bw*.05,bw*.2,bw*.45]){
    ctx.beginPath();ctx.moveTo(lx,-bh*.05);ctx.lineTo(lx+(lx<0?a:b),bh*.75);ctx.lineTo(lx+(lx<0?a:b)-3*s,bh*.86);ctx.stroke();
  }
  ctx.strokeStyle="#2d2823";ctx.lineWidth=Math.max(1,1.4*s);
  for(let i=-3;i<=3;i++){
    const rx=i*7*s;ctx.beginPath();ctx.moveTo(rx,-bh*.54);ctx.lineTo(rx+6*s,-bh*.12);ctx.stroke();
  }
  ctx.fillStyle=dark;
  for(let i=-4;i<=4;i++){
    const fx=i*8*s;ctx.beginPath();ctx.moveTo(fx,-bh*.93);ctx.lineTo(fx+4*s,-bh*1.28-(i%2)*2*s);ctx.lineTo(fx+8*s,-bh*.84);ctx.fill();
  }

  // foul invader overlays: sores, wounds, drool, mange
  ctx.fillStyle="rgba(43,29,22,.5)";
  for(const p of [[-bw*.2,-bh*.65,5],[bw*.12,-bh*.4,4],[-bw*.02,-bh*.05,3]]){
    ctx.beginPath();ctx.arc(p[0],p[1],p[2]*s,0,7);ctx.fill();
  }
  ctx.fillStyle=r.type==="plague"||r.type==="carrier"||queen?"#87a73a":"#8f5d49";
  const sores = queen?[[10,-20,6],[-4,-10,5],[23,-5,5]]:r.type==="plague"||r.type==="carrier"?[[-2,-12,4],[8,-9,4],[4,-16,4],[-11,-7,3]]:[[6,-10,3],[-5,-7,2]];
  for(const p of sores){ctx.beginPath();ctx.arc(p[0]*s,p[1]*s,p[2]*s,0,7);ctx.fill()}
  ctx.fillStyle=queen||r.type==="hound"||r.type==="brute"||r.type==="tunnelking"?"#8c3327":"#6a2b23";
  for(const p of [[-4,-6,3],[12,-8,2.5]]){ctx.beginPath();ctx.arc(p[0]*s,p[1]*s,p[2]*s,0,7);ctx.fill()}
  ctx.strokeStyle=r.type==="plague"||queen?"#8ebd49":"#8d5740";ctx.lineWidth=2*s;
  ctx.beginPath();ctx.moveTo((-hx-15)*s,(-bh*.6/s));ctx.quadraticCurveTo((-hx-10)*s,(-bh*.45/s)+6*s,(-hx-9)*s,(-bh*.25/s)+10*s);ctx.stroke();

  if(r.type==="plague"){ctx.fillStyle="#87a73a";for(const p of [[-2,-12],[8,-9],[4,-16],[-11,-7]]){ctx.beginPath();ctx.arc(p[0]*s,p[1]*s,3*s,0,7);ctx.fill()}}
  if(r.type==="bomber"){ctx.fillStyle="#5b452c";ctx.fillRect(-2*s,-bh*1.2,18*s,12*s);ctx.strokeStyle="#a36d2e";ctx.lineWidth=2*s;ctx.strokeRect(-2*s,-bh*1.2,18*s,12*s)}
  if(r.type==="shaman"){ctx.strokeStyle="#7bc048";ctx.lineWidth=3*s;ctx.beginPath();ctx.moveTo(5*s,-bh*1.1);ctx.lineTo(13*s,-bh*2.1);ctx.stroke();ctx.fillStyle="#9ce44f";ctx.beginPath();ctx.arc(13*s,-bh*2.2,4*s,0,7);ctx.fill()}
  if(r.type==="brute"){ctx.fillStyle="#8e8a4b";for(const p of [[-2,-16],[12,-13],[6,-5]]){ctx.beginPath();ctx.arc(p[0]*s,p[1]*s,4*s,0,7);ctx.fill()}}
  if(r.type==="torchrat"){
    ctx.strokeStyle="#8b6334";ctx.lineWidth=3*s;
    ctx.beginPath();ctx.moveTo(18*s,-12*s);ctx.lineTo(33*s,-31*s);ctx.stroke();
    ctx.fillStyle="#ff8e28";ctx.beginPath();ctx.arc(34*s,-34*s,6*s+Math.sin(time*9)*2*s,0,7);ctx.fill();
    ctx.fillStyle="#ffd065";ctx.beginPath();ctx.arc(34*s,-35*s,2.5*s,0,7);ctx.fill();
  }
  if(r.type==="claimrat"){
    ctx.fillStyle="#7b5a39";ctx.fillRect(10*s,-26*s,22*s,15*s);
    ctx.strokeStyle="#2c2119";ctx.lineWidth=2*s;ctx.strokeRect(10*s,-26*s,22*s,15*s);
    ctx.fillStyle="#d5c39a";ctx.fillRect(14*s,-23*s,14*s,8*s);
    ctx.strokeStyle="#a9362e";ctx.lineWidth=2*s;ctx.beginPath();ctx.moveTo(15*s,-22*s);ctx.lineTo(27*s,-16*s);ctx.moveTo(27*s,-22*s);ctx.lineTo(15*s,-16*s);ctx.stroke();
    ctx.strokeStyle="#84613a";ctx.lineWidth=3*s;ctx.beginPath();ctx.moveTo(31*s,-11*s);ctx.lineTo(38*s,5*s);ctx.stroke();
  }
  if(r.type==="carrier"){
    ctx.fillStyle="#795a36";ctx.beginPath();ctx.ellipse(22*s,-20*s,20*s,18*s,-.15,0,7);ctx.fill();
    ctx.strokeStyle="#3b2b1d";ctx.lineWidth=3*s;ctx.beginPath();ctx.moveTo(6*s,-29*s);ctx.lineTo(39*s,-9*s);ctx.stroke();
    ctx.fillStyle="#b59750";for(let i=0;i<3;i++){ctx.beginPath();ctx.arc((15+i*9)*s,(-21+i%2*5)*s,4*s,0,7);ctx.fill()}
  }
  if(r.type==="tunnelking"){
    ctx.fillStyle="#8b6a45";
    for(let i=-3;i<=3;i++){ctx.beginPath();ctx.moveTo(i*12*s-7*s,-bh*.85);ctx.lineTo((i*12+4)*s,-bh*1.5);ctx.lineTo((i*12+10)*s,-bh*.78);ctx.closePath();ctx.fill()}
    ctx.strokeStyle="#c49c4f";ctx.lineWidth=3*s;
    ctx.beginPath();ctx.moveTo(-10*s,-bh*1.65);ctx.lineTo(0,-bh*2.2);ctx.lineTo(9*s,-bh*1.65);ctx.stroke();
  }
  if(r.type==="sapper"){
    ctx.fillStyle="#71512f";ctx.fillRect(8*s,-24*s,19*s,16*s);
    ctx.strokeStyle="#302318";ctx.lineWidth=2*s;ctx.strokeRect(8*s,-24*s,19*s,16*s);
    ctx.fillStyle="#b1452e";ctx.fillRect(13*s,-20*s,8*s,5*s);
    ctx.strokeStyle="#a99055";ctx.lineWidth=3*s;
    ctx.beginPath();ctx.moveTo(23*s,-8*s);ctx.lineTo(34*s,-24*s);ctx.stroke();
    ctx.fillStyle="#85887d";ctx.fillRect(30*s,-28*s,9*s,6*s);
  }
  if(r.type==="shieldrat"){
    ctx.fillStyle="#68716d";
    ctx.beginPath();ctx.ellipse(-20*s,-bh*.52,12*s,22*s,-.18,0,7);ctx.fill();
    ctx.strokeStyle="#343a38";ctx.lineWidth=3*s;
    ctx.beginPath();ctx.moveTo(-25*s,-bh*1.1);ctx.lineTo(-18*s,bh*.45);ctx.stroke();
    ctx.fillStyle="#a8582f";ctx.fillRect(-24*s,-bh*.68,6*s,6*s);
  }
  if(r.type==="splitter"){
    ctx.strokeStyle="#b59c53";ctx.lineWidth=2*s;
    for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(i*9*s,-bh*.9);ctx.lineTo((i*9+3)*s,-bh*1.35);ctx.stroke()}
    ctx.fillStyle="#8a4f3d";ctx.beginPath();ctx.arc(11*s,-12*s,5*s,0,7);ctx.arc(-3*s,-9*s,4*s,0,7);ctx.fill();
  }
  if(r.type==="packrat"){
    ctx.fillStyle="#8a6d3f";ctx.beginPath();ctx.ellipse(21*s,-16*s,13*s,16*s,-.2,0,7);ctx.fill();
    ctx.strokeStyle="#40301e";ctx.lineWidth=2*s;ctx.beginPath();ctx.moveTo(12*s,-22*s);ctx.lineTo(28*s,-8*s);ctx.stroke();
    ctx.fillStyle="#d1a845";ctx.beginPath();ctx.arc(23*s,-17*s,3*s,0,7);ctx.fill();
  }
  if(r.type==="screecher"){
    ctx.fillStyle="#241812";ctx.beginPath();ctx.ellipse(-hx-16*s,-bh*.55,6*s,7*s,0,0,7);ctx.fill();
    ctx.strokeStyle="rgba(232,153,66,.55)";ctx.lineWidth=2;
    for(let i=1;i<=2;i++){ctx.beginPath();ctx.arc(-hx-20*s,-bh*.6,8*i*s,-.7,.7);ctx.stroke()}
  }
  if(r.type==="burrower"){
    ctx.fillStyle="#9a6e42";for(const p of [[4,-13],[14,-9],[-7,-10]]){ctx.beginPath();ctx.arc(p[0]*s,p[1]*s,3*s,0,7);ctx.fill()}
  }
  if(r.type==="ironback"){
    ctx.fillStyle="#6d7370";
    for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(i*10*s-7*s,-bh*1.12);ctx.lineTo(i*10*s+5*s,-bh*1.45);ctx.lineTo(i*10*s+11*s,-bh*.72);ctx.lineTo(i*10*s-4*s,-bh*.62);ctx.closePath();ctx.fill()}
    ctx.strokeStyle="#3b403d";ctx.lineWidth=2*s;ctx.beginPath();ctx.moveTo(-18*s,-bh*.9);ctx.lineTo(23*s,-bh*.9);ctx.stroke();
    ctx.fillStyle="#ad5e2b";ctx.fillRect(-10*s,-bh*1.18,5*s,5*s);ctx.fillRect(13*s,-bh*.95,5*s,5*s);
  }
  if(queen){
    ctx.strokeStyle="#c6a34b";ctx.lineWidth=3*s;
    ctx.beginPath();ctx.moveTo(-8*s,-bh*1.7);ctx.lineTo(-3*s,-bh*2.35);ctx.lineTo(3*s,-bh*1.75);ctx.lineTo(10*s,-bh*2.4);ctx.lineTo(15*s,-bh*1.65);ctx.stroke();
    ctx.fillStyle="#8c3327";ctx.beginPath();ctx.arc(18*s,-12*s,5*s,0,7);ctx.arc(33*s,-18*s,6*s,0,7);ctx.fill();
  }
  if(r.burn>0){ctx.fillStyle="#ff9728";ctx.beginPath();ctx.arc(0,-bh*1.9,7+Math.random()*3,0,7);ctx.fill()}
  ctx.globalAlpha=1;
  const barW=queen?bw*1.7:bw*1.5;
  ctx.fillStyle="#17120d";ctx.fillRect(-barW*.5,-bh*2.45,barW,queen?7:5);
  ctx.fillStyle=queen?"#d04a31":"#a22d23";ctx.fillRect(-barW*.48,-bh*2.4,barW*.96*Math.max(0,r.hp/r.max),queen?5:3);
  if(r.armorMax>0){
    ctx.fillStyle="#181b1a";ctx.fillRect(-barW*.5,-bh*2.67,barW,4);
    ctx.fillStyle="#89938e";ctx.fillRect(-barW*.48,-bh*2.63,barW*.96*Math.max(0,r.armor/r.armorMax),2);
  }
  if(queen){ctx.fillStyle="#f0d28b";ctx.font="bold 9px system-ui";ctx.textAlign="center";ctx.fillText(r.type==="tunnelking"?"TUNNEL KING":"NEST QUEEN",0,-bh*2.65)}
  ctx.restore();
}
function drawTrap(ctx,t,ghost=false){
  ctx.save();ctx.translate(t.x,t.y);if(ghost)ctx.globalAlpha=.58;
  const pulse=Math.sin(time*5+t.anim)*.5+.5;
  ctx.fillStyle="rgba(0,0,0,.16)";ctx.beginPath();ctx.ellipse(0,7,26,8,0,0,7);ctx.fill();

  if(t.type==="wire"){
    ctx.fillStyle="#6f5738";ctx.fillRect(-26,-8,5,30);ctx.fillRect(21,-8,5,30);
    ctx.strokeStyle="#37281b";ctx.lineWidth=2;ctx.strokeRect(-26,-8,5,30);ctx.strokeRect(21,-8,5,30);
    ctx.strokeStyle="#9ba09c";ctx.lineWidth=2.1;
    for(const y of [-2,8]){
      ctx.beginPath();
      for(let x=-19;x<=19;x+=4){
        const yy=y+Math.sin((x+t.anim*6)*0.45)*3.2;
        if(x===-19)ctx.moveTo(x,yy); else ctx.lineTo(x,yy);
      }
      ctx.stroke();
    }
    ctx.strokeStyle="#cfd4d0";ctx.lineWidth=1.2;
    for(let x=-15;x<=15;x+=7){
      ctx.beginPath();ctx.arc(x,-2,3.3,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.arc(x+2,8,3.3,0,Math.PI*2);ctx.stroke();
    }
    ctx.fillStyle="#e0c774";
    for(let x=-14;x<=14;x+=9){
      ctx.beginPath();ctx.moveTo(x,-6);ctx.lineTo(x+4,-2);ctx.lineTo(x,2);ctx.lineTo(x-4,-2);ctx.fill();
      ctx.beginPath();ctx.moveTo(x,4);ctx.lineTo(x+4,8);ctx.lineTo(x,12);ctx.lineTo(x-4,8);ctx.fill();
    }
  }else if(t.type==="mine"){
    ctx.fillStyle="#43493f";ctx.beginPath();ctx.ellipse(0,3,18,8,0,0,7);ctx.fill();
    ctx.fillStyle="#78816f";ctx.fillRect(-8,-7,16,8);
    ctx.fillStyle="#be4a37";ctx.fillRect(-4,-5,8,4);
    ctx.strokeStyle="#d1ad54";ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-2,4+pulse*2,0,7);ctx.stroke();
    ctx.fillStyle="#262a24";ctx.fillRect(-12,9,24,3);
  }else if(t.type==="oil"){
    ctx.strokeStyle="#6b5232";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-34);ctx.lineTo(0,-18);ctx.stroke();
    ctx.fillStyle="#8b623c";ctx.beginPath();ctx.moveTo(-12,-18);ctx.quadraticCurveTo(-16,-6,-8,6);ctx.lineTo(8,6);ctx.quadraticCurveTo(16,-6,12,-18);ctx.closePath();ctx.fill();
    ctx.strokeStyle="#322116";ctx.lineWidth=2.5;ctx.stroke();
    ctx.fillStyle="#6c4528";ctx.fillRect(-4,-23,8,5);
    ctx.fillStyle="#2f342c";ctx.beginPath();ctx.ellipse(0,11,24,6,0,0,7);ctx.fill();
    ctx.fillStyle="rgba(79,92,67,.24)";ctx.beginPath();ctx.ellipse(4,10,13,4,0,0,7);ctx.fill();
  }else if(t.type==="spikes"){
    ctx.fillStyle="#5b4026";ctx.fillRect(-30,7,60,4);
    for(let i=-3;i<=3;i++){
      ctx.beginPath();ctx.moveTo(i*8-4,9);ctx.lineTo(i*8,-19-(i%2)*4);ctx.lineTo(i*8+4,9);ctx.fill();
      ctx.fillStyle="#7b5d39";ctx.fillRect(i*8-1,8,2,5);ctx.fillStyle="#5b4026";
    }
  }else if(t.type==="caltrops"){
    ctx.strokeStyle="#c0ac84";ctx.lineWidth=2;
    for(let i=-2;i<=2;i++){
      ctx.beginPath();ctx.moveTo(i*10-5,-6);ctx.lineTo(i*10+5,6);ctx.moveTo(i*10+5,-6);ctx.lineTo(i*10-5,6);ctx.stroke();
      ctx.beginPath();ctx.moveTo(i*10,-9);ctx.lineTo(i*10,9);ctx.stroke();
    }
  }else if(t.type==="snare"){
    ctx.strokeStyle="#8b734a";ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-2,15,0,7);ctx.stroke();
    for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(Math.cos(a)*15,Math.sin(a)*15-2);ctx.stroke()}
    ctx.strokeStyle="#cbb271";ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-18,6+pulse*1.2,0,7);ctx.stroke();
    ctx.fillStyle="#6f5736";ctx.fillRect(-14,8,28,4);
    ctx.fillStyle="#8d744b";ctx.fillRect(-10,4,2,8);ctx.fillRect(8,4,2,8);
  }else if(t.type==="decoy"){
    ctx.fillStyle="#8c6842";ctx.beginPath();ctx.moveTo(-20,2);ctx.lineTo(-17,-25);ctx.lineTo(17,-25);ctx.lineTo(20,2);ctx.closePath();ctx.fill();
    ctx.strokeStyle="#4b3421";ctx.lineWidth=3;ctx.stroke();
    ctx.strokeStyle="#b49058";ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,-25,15,Math.PI,0);ctx.stroke();
    ctx.fillStyle="#9e2f24";ctx.fillRect(-11,-19,22,5);
    ctx.fillStyle="#d8bd76";ctx.beginPath();ctx.arc(-7,-9,4,0,7);ctx.arc(4,-11,3,0,7);ctx.arc(10,-6,4,0,7);ctx.fill();
  }else if(t.type==="boltpost"){
    ctx.fillStyle="#6d5437";ctx.fillRect(-7,-40,14,46);ctx.fillRect(-18,6,36,5);
    ctx.strokeStyle="#ffe98f";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,-37);ctx.lineTo(-14,-20);ctx.lineTo(7,-13);ctx.lineTo(-10,2);ctx.lineTo(14,10);ctx.stroke();
    ctx.fillStyle="rgba(255,240,160,.3)";ctx.beginPath();ctx.arc(5,-20,10+pulse*5,0,7);ctx.fill();
  }else if(t.type==="sandbags"){
    ctx.fillStyle="#7b6748";
    for(let row=0;row<2;row++)for(let i=-2;i<=2;i++){
      const x=i*11+(row?5:0),y=-3-row*10;
      ctx.beginPath();ctx.ellipse(x,y,8,5,0,0,7);ctx.fill();ctx.strokeStyle="#453824";ctx.lineWidth=1;ctx.stroke();
    }
    ctx.fillStyle="#685536";ctx.fillRect(-28,8,56,4);
  }else if(t.type==="flamebarrel"){
    ctx.fillStyle="#5d3923";ctx.beginPath();ctx.ellipse(0,-10,15,20,0,0,7);ctx.fill();
    ctx.strokeStyle="#25211d";ctx.lineWidth=3;ctx.stroke();
    ctx.strokeStyle="#9b6d36";ctx.beginPath();ctx.moveTo(-14,-16);ctx.lineTo(14,-16);ctx.moveTo(-14,-4);ctx.lineTo(14,-4);ctx.stroke();
    ctx.fillStyle="#d63d2b";ctx.fillRect(-5,-15,10,10);
    ctx.fillStyle="#ff9a2d";ctx.beginPath();ctx.arc(4,-30,5+pulse*2.5,0,7);ctx.fill();
  }else if(t.type==="pitfall"){
    ctx.fillStyle="#302116";ctx.beginPath();ctx.ellipse(0,6,31,11,0,0,7);ctx.fill();
    ctx.strokeStyle="#795334";ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,6,31,11,0,0,7);ctx.stroke();
    ctx.strokeStyle="#9a7a4d";ctx.lineWidth=2;
    for(let i=-3;i<=3;i++){ctx.beginPath();ctx.moveTo(i*8-4,1);ctx.lineTo(i*8+3,11);ctx.stroke()}
  }else if(t.type==="tripbell"){
    ctx.strokeStyle="#8c724b";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-33,-6);ctx.lineTo(33,-6);ctx.stroke();
    ctx.fillStyle="#c49a45";ctx.beginPath();ctx.arc(0,-12,8,0,7);ctx.fill();
    ctx.fillStyle="#3b2b1d";ctx.fillRect(-2,-7,4,11);
    ctx.fillStyle="#67462c";ctx.fillRect(-35,-12,4,16);ctx.fillRect(31,-12,4,16);
  }else if(t.type==="mint"){
    ctx.fillStyle="#7c5b38";ctx.fillRect(-12,2,24,6);
    for(let i=-2;i<=2;i++){
      ctx.strokeStyle=i%2?"#75b36b":"#4e8d57";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(i*5,2);ctx.quadraticCurveTo(i*5-4,-10-Math.abs(i),i*5-1,-18);ctx.stroke();
      ctx.beginPath();ctx.moveTo(i*5,2);ctx.quadraticCurveTo(i*5+5,-7,i*5+2,-16);ctx.stroke();
    }
    ctx.fillStyle="rgba(133,226,155,.16)";ctx.beginPath();ctx.arc(0,-7,22+pulse*4,0,7);ctx.fill();
  }else if(t.type==="olive"){
    ctx.fillStyle="#755032";ctx.beginPath();ctx.ellipse(0,-3,13,16,0,0,7);ctx.fill();
    ctx.strokeStyle="#2c1e12";ctx.lineWidth=3;ctx.stroke();
    ctx.fillStyle="#8ca453";ctx.beginPath();ctx.ellipse(-4,-8,4,6,.4,0,7);ctx.ellipse(5,-10,4,6,-.4,0,7);ctx.fill();
    ctx.fillStyle="#324034";ctx.beginPath();ctx.ellipse(0,7,24,6,0,0,7);ctx.fill();
  }else if(t.type==="citrus"){
    ctx.fillStyle="#8a673f";ctx.fillRect(-17,-6,34,16);
    ctx.strokeStyle="#4b3421";ctx.lineWidth=2;ctx.strokeRect(-17,-6,34,16);
    ctx.fillStyle="#ec9332";ctx.beginPath();ctx.arc(-8,1,5,0,7);ctx.arc(2,-1,5,0,7);ctx.arc(11,2,5,0,7);ctx.fill();
    ctx.fillStyle="#b63d36";ctx.beginPath();ctx.arc(-2,5,3,0,7);ctx.arc(8,6,3,0,7);ctx.fill();
  }else if(t.type==="fruitcart"){
    ctx.fillStyle="#7b5935";ctx.fillRect(-22,-11,44,16);ctx.fillStyle="#8e6a3f";ctx.fillRect(-18,-20,36,10);
    ctx.strokeStyle="#48331f";ctx.lineWidth=2;ctx.strokeRect(-22,-11,44,16);ctx.strokeRect(-18,-20,36,10);
    ctx.fillStyle="#34281f";ctx.beginPath();ctx.arc(-14,7,5,0,7);ctx.arc(14,7,5,0,7);ctx.fill();
    ctx.fillStyle="#ec9332";ctx.beginPath();ctx.arc(-10,-12,4,0,7);ctx.arc(-2,-14,4,0,7);ctx.arc(8,-12,4,0,7);ctx.fill();
    ctx.fillStyle="#c33e39";ctx.beginPath();ctx.arc(-5,-7,3,0,7);ctx.arc(4,-6,3,0,7);ctx.arc(12,-7,3,0,7);ctx.fill();
    ctx.fillStyle="#6faa67";ctx.fillRect(-16,-24,32,4);
  }
  if(t.hp&&t.type!=="mine"&&t.type!=="oil"&&t.type!=="pitfall"&&t.type!=="tripbell"&&t.type!=="olive"&&t.type!=="citrus"){
    const hpMax=t.type==="wire"?7:t.type==="spikes"?10:t.type==="caltrops"?13:t.type==="decoy"?55:t.type==="boltpost"?36:
      t.type==="sandbags"?92:t.type==="flamebarrel"?22:t.type==="snare"?6:t.type==="mint"?16:t.type==="fruitcart"?76:1;
    const hp=Math.max(0,Math.min(1,t.hp/hpMax));
    ctx.fillStyle="#21170f";ctx.fillRect(-22,13,44,4);
    ctx.fillStyle=hp>.5?"#c79e4b":"#d36a45";ctx.fillRect(-21,14,42*hp,2);
  }
  ctx.restore();
}
function drawBurnZone(ctx,z){
  const y=laneY(z.lane,z.x);ctx.save();ctx.translate(z.x,y);ctx.globalAlpha=Math.min(1,z.t);
  ctx.fillStyle="rgba(62,28,12,.5)";ctx.beginPath();ctx.ellipse(0,1,z.radius*.68,9,0,0,7);ctx.fill();
  for(let i=-3;i<=3;i++){const x=i*17+Math.sin(time*5+i)*4;ctx.fillStyle=i%2?"#ff7d18":"#ffad2b";ctx.beginPath();ctx.moveTo(x,0);ctx.quadraticCurveTo(x-7,-20-Math.sin(time*8+i)*7,x,-31);ctx.quadraticCurveTo(x+7,-17,x+6,0);ctx.fill()}
  ctx.restore();
}

function drawSlowZone(ctx,z){
  const y=laneY(z.lane,z.x);ctx.save();ctx.translate(z.x,y);ctx.globalAlpha=Math.min(.9,z.t/2);
  if(z.kind==="olive"){
    ctx.fillStyle="rgba(52,65,47,.58)";ctx.beginPath();ctx.ellipse(0,9,z.radius*.62,7,0,0,7);ctx.fill();
    ctx.fillStyle="rgba(124,141,88,.22)";ctx.beginPath();ctx.ellipse(0,5,z.radius*.72,11,0,0,7);ctx.fill();
  }else if(z.kind==="mint"){
    ctx.fillStyle="rgba(88,168,105,.18)";ctx.beginPath();ctx.arc(0,-3,24+Math.sin(time*5)*3,0,7);ctx.fill();
    ctx.fillStyle="rgba(125,217,143,.22)";ctx.beginPath();ctx.arc(-10,-5,10,0,7);ctx.arc(10,-3,11,0,7);ctx.fill();
  }else{
    ctx.fillStyle="rgba(196,143,67,.18)";ctx.beginPath();ctx.ellipse(0,6,z.radius*.58,8,0,0,7);ctx.fill();
    ctx.fillStyle="#ec9332";for(let i=-2;i<=2;i++){ctx.beginPath();ctx.arc(i*10,2+(i%2),2.6,0,7);ctx.fill()}
    ctx.fillStyle="#c33e39";for(let i=-1;i<=1;i++){ctx.beginPath();ctx.arc(i*12+5,6,2,0,7);ctx.fill()}
  }
  ctx.restore();
}
function drawBarricadeSection(ctx,lane,ratio){
  const x=wallX(),y=laneY(lane,x),scale=laneScale[lane];
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  ctx.fillStyle=wallPat||"#6a4b2e";ctx.fillRect(-7,-67,31,68);ctx.strokeStyle="#24180f";ctx.lineWidth=4;
  for(let yy=-61;yy<0;yy+=18){ctx.beginPath();ctx.moveTo(-10,yy);ctx.lineTo(28,yy+7);ctx.stroke()}
  ctx.fillStyle="#2d2920";ctx.fillRect(20,-62,13,63);
  ctx.fillStyle="#705137";ctx.beginPath();ctx.moveTo(-22,0);ctx.lineTo(30,0);ctx.lineTo(24,-13);ctx.lineTo(-16,-10);ctx.fill();
  for(let i=0;i<4;i++){ctx.fillStyle=ratio>(i/4)?"#d9a544":"#553025";ctx.fillRect(-4+i*8,-77,5,8)}
  ctx.restore();
}
function drawRigging(ctx){
  const WX=wallX(),end=CW-86;
  ctx.strokeStyle="rgba(55,39,25,.48)";ctx.lineWidth=2;
  for(let i=1;i<=4;i++){
    const x=WX+(end-WX)*i/5,y=laneY(0,x)-82;
    ctx.fillStyle="#67492e";ctx.fillRect(x-3,y,6,84);
    ctx.beginPath();ctx.moveTo(x,y+4);ctx.lineTo(x+28,y-6);ctx.stroke();
    ctx.fillStyle="#d8a84a";ctx.beginPath();ctx.arc(x+28,y-4,4,0,7);ctx.fill();
  }
  ctx.beginPath();ctx.moveTo(WX+38,laneY(0,WX)-73);ctx.quadraticCurveTo(CW*.56,CH*.39,end,laneY(0,end)-76);ctx.stroke();
}

function drawStrikePlane(ctx,s){
  const p=Math.min(1,s.t/s.dur),x=-95+p*(CW+190),y=CH*.19+Math.sin(p*Math.PI)*10;
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle="#29342e";ctx.strokeStyle="#101713";ctx.lineWidth=2;
  ctx.beginPath();
  ctx.moveTo(-32,0);ctx.lineTo(-8,-5);ctx.lineTo(8,-22);ctx.lineTo(16,-21);
  ctx.lineTo(11,-5);ctx.lineTo(36,0);ctx.lineTo(11,5);ctx.lineTo(16,21);
  ctx.lineTo(8,22);ctx.lineTo(-8,5);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle="#b79a48";ctx.fillRect(-9,-2,20,4);
  ctx.restore();
}
function drawAirBomb(ctx,b){
  ctx.save();ctx.translate(b.x,b.y);
  ctx.fillStyle="#292e28";ctx.beginPath();ctx.ellipse(0,0,5,11,0,0,7);ctx.fill();
  ctx.fillStyle="#7b8b61";ctx.fillRect(-4,-9,8,4);
  ctx.fillStyle="#d49f38";ctx.beginPath();ctx.arc(0,8,2.5,0,7);ctx.fill();
  ctx.restore();
}


function drawStreetBlast(ctx,b){
  const y=laneY(b.lane,b.x);
  ctx.save();ctx.translate(b.x,y-13);
  ctx.strokeStyle="rgba(255,228,143,.75)";ctx.lineWidth=8;
  ctx.beginPath();ctx.moveTo(-30,4);ctx.lineTo(0,0);ctx.stroke();
  ctx.fillStyle="#30342e";ctx.beginPath();ctx.arc(0,0,9,0,7);ctx.fill();
  ctx.fillStyle="#d4a13c";ctx.beginPath();ctx.arc(5,-3,3,0,7);ctx.fill();
  ctx.restore();
}
function drawSupply(ctx,s){
  ctx.save();ctx.translate(s.x,s.y);
  if(!s.landed){
    ctx.strokeStyle="#e8ded0";ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(0,-23,21,Math.PI,0);ctx.stroke();
    ctx.beginPath();ctx.moveTo(-20,-23);ctx.lineTo(-12,-2);ctx.moveTo(20,-23);ctx.lineTo(12,-2);ctx.stroke();
  }
  ctx.fillStyle="#6f5734";ctx.fillRect(-15,-7,30,20);
  ctx.strokeStyle="#2d2217";ctx.lineWidth=3;ctx.strokeRect(-15,-7,30,20);
  ctx.fillStyle="#b83329";ctx.fillRect(-4,-7,8,20);
  ctx.fillStyle="#d5b45c";ctx.fillRect(-15,0,30,5);
  ctx.restore();
}


function drawWeather(ctx){
  if(phase!=="wave")return;
  if(weather.kind==="rain"){
    ctx.save();ctx.strokeStyle="rgba(205,229,235,.34)";ctx.lineWidth=1;
    for(let i=0;i<36;i++){
      const x=(i*61+time*180)%(CW+60)-30,y=(i*37+time*260)%(CH+60)-30;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-7,y+17);ctx.stroke();
    }
    ctx.restore();
  }else if(weather.kind==="dust"){
    ctx.save();ctx.fillStyle="rgba(176,124,65,.18)";ctx.fillRect(-10,-10,CW+20,CH+20);
    ctx.fillStyle="rgba(222,177,104,.16)";
    for(let i=0;i<18;i++){const x=(i*73+time*45)%(CW+80)-40,y=55+(i*41)%Math.max(60,CH-80);ctx.beginPath();ctx.arc(x,y,8+(i%4)*4,0,7);ctx.fill()}
    ctx.restore();
  }else if(weather.kind==="blackout"){
    ctx.save();ctx.fillStyle="rgba(5,8,12,.38)";ctx.fillRect(-10,-10,CW+20,CH+20);
    ctx.restore();
  }
}

function drawCombat(){
  const sx=(Math.random()-.5)*shake*10,sy=(Math.random()-.5)*shake*6;cg.save();cg.translate(sx,sy);
  const sky=cg.createLinearGradient(0,0,0,CH);sky.addColorStop(0,"#506f71");sky.addColorStop(.46,"#aab98e");sky.addColorStop(.47,"#b98d51");sky.addColorStop(1,"#754d2b");cg.fillStyle=sky;cg.fillRect(-10,-10,CW+20,CH+20);
  cg.fillStyle="rgba(236,228,204,.5)";
  for(let i=0;i<5;i++){const x=(i*210+time*9)%(CW+120)-60,y=68+(i%2)*40;cg.beginPath();cg.arc(x,y,24,0,7);cg.arc(x+25,y+4,18,0,7);cg.arc(x-20,y+5,16,0,7);cg.fill()}
  cg.globalAlpha=.24;cg.fillStyle="#46564d";
  for(let x=0;x<CW;x+=44){const h=18+(x*17)%36;cg.fillRect(x,CH*.50-h,34,h)}
  cg.globalAlpha=1;

  // Full-depth siege yard.
  cg.fillStyle=dirtPat||"#a6733e";cg.beginPath();cg.moveTo(0,CH);
  for(let x=0;x<=CW;x+=8)cg.lineTo(x,laneY(0,x)-28);cg.lineTo(CW,CH);cg.fill();
  for(let lane=0;lane<3;lane++){
    const y0=laneY(lane,0),y1=laneY(lane,CW);
    cg.fillStyle=lane===1?"rgba(232,193,119,.08)":"rgba(49,29,16,.08)";
    cg.beginPath();cg.moveTo(0,y0-30);for(let x=0;x<=CW;x+=12)cg.lineTo(x,laneY(lane,x)-30);for(let x=CW;x>=0;x-=12)cg.lineTo(x,laneY(lane,x)+28);cg.closePath();cg.fill();
    cg.strokeStyle="rgba(83,55,31,.36)";cg.lineWidth=2;cg.beginPath();for(let x=0;x<=CW;x+=12)cg.lineTo(x,laneY(lane,x)+18);cg.stroke();
  }

  drawRigging(cg);
  const WX=wallX(),EX=engagementX();

  // The defenders wait until formations visibly cross this line.
  cg.save();
  cg.setLineDash([7,7]);
  cg.strokeStyle="rgba(151,48,35,.62)";
  cg.lineWidth=2;
  cg.beginPath();
  cg.moveTo(EX,laneY(0,EX)-58);
  cg.lineTo(EX,laneY(2,EX)+34);
  cg.stroke();
  cg.setLineDash([]);
  cg.fillStyle="rgba(44,18,14,.78)";
  cg.fillRect(EX-30,laneY(0,EX)-77,60,16);
  cg.fillStyle="#ffc1aa";
  cg.font="bold 9px system-ui";
  cg.textAlign="center";
  cg.fillText("OPEN FIRE",EX,laneY(0,EX)-66);
  cg.restore();
  cg.fillStyle="#cdab78";cg.fillRect(0,CH*.39,WX-18,CH*.54);drawHouse(cg,0,CH*.47,WX-26,CH*.40);
  drawFlag(cg,12,CH*.33,58,36,.2);drawFlag(cg,WX-45,CH*.44,44,27,1.2);
  cg.fillStyle="#ead6b0";cg.font="bold 11px system-ui";cg.textAlign="left";cg.fillText("PALESTINIAN DEFENSE",6,CH*.385);

  for(let lane=0;lane<3;lane++){
    drawBarricadeSection(cg,lane,laneWalls[lane]/laneWallMax[lane]);
    const y=laneY(lane,WX);
    drawDefender(cg,WX-50,y-36,lane===1?"launcher":"rifle",lane*.6,laneScale[lane]);
    if(crew>lane+1)drawDefender(cg,WX-72,y-28,"rifle",lane+1,laneScale[lane]*.92);
  }
  if(repairCd>2.8)drawDefender(cg,WX-22,laneY(2,WX)-32,"repair",0,1.03);
  if(rallyTime>0)drawDefender(cg,WX-18,laneY(0,WX)-41,"rally",0,.86);
  drawFlag(cg,WX+8,laneY(0,WX)-124,58,35,2.1);

  // Passive arsenal: high-arc mortar and rooftop repeater.
  cg.save();
  cg.translate(WX-17,laneY(0,WX)-87);
  cg.fillStyle="#353b30";cg.beginPath();cg.ellipse(0,0,14,7,0,0,7);cg.fill();
  cg.strokeStyle="#465345";cg.lineWidth=7;cg.beginPath();cg.moveTo(0,-3);cg.lineTo(16,-22);cg.stroke();
  cg.fillStyle="#c7a24c";cg.font="bold 8px system-ui";cg.textAlign="center";cg.fillText("MORTAR",4,13);
  cg.restore();

  cg.save();
  cg.translate(WX-75,CH*.445);
  cg.fillStyle="#5d4028";cg.fillRect(-14,-7,28,8);
  cg.strokeStyle="#303a2e";cg.lineWidth=4;cg.beginPath();cg.moveTo(-2,-8);cg.lineTo(20,-11);cg.stroke();
  cg.fillStyle="#c7a24c";cg.font="bold 8px system-ui";cg.textAlign="center";cg.fillText("REPEATER",1,12);
  cg.restore();

  for(let lane=0;lane<3;lane++){
    const y=laneY(lane,WX+52),ratio=laneWalls[lane]/laneWallMax[lane];
    cg.fillStyle="rgba(24,18,13,.74)";cg.fillRect(WX+34,y-15,66,21);
    cg.fillStyle="#decba6";cg.font="9px system-ui";cg.textAlign="left";cg.fillText(laneNames[lane],WX+38,y-5);
    cg.fillStyle="#3a251a";cg.fillRect(WX+38,y-1,56,5);cg.fillStyle=ratio>.55?"#d5a442":ratio>.25?"#c86d2c":"#a52f24";cg.fillRect(WX+39,y,54*Math.max(0,ratio),3);
  }
  for(let i=1;i<=4;i++){
    const x=WX+(CW-WX)*i/5;
    cg.fillStyle="rgba(0,0,0,.24)";cg.fillRect(x-18,laneY(2,x)+17,36,14);cg.fillStyle="#decba6";cg.font="10px system-ui";cg.textAlign="center";cg.fillText(i*40+"m",x,laneY(2,x)+28);
  }

  for(let lane=0;lane<3;lane++){
    const incoming=rats.filter(r=>!r.dead&&r.lane===lane&&r.x>CW).length;
    if(incoming){
      const y=laneY(lane,CW-8);
      cg.fillStyle="rgba(151,42,31,.88)";
      for(let i=0;i<Math.min(3,incoming);i++){
        cg.beginPath();cg.moveTo(CW-7-i*8,y);cg.lineTo(CW-15-i*8,y-7);cg.lineTo(CW-15-i*8,y+7);cg.closePath();cg.fill();
      }
    }
  }

  for(const d of decals){cg.globalAlpha=Math.min(.68,d.t/2);cg.fillStyle=d.kind==="bile"?"#6b8d2f":"#6a201a";cg.beginPath();cg.ellipse(d.x,d.y,14*laneScale[d.lane],5*laneScale[d.lane],0,0,7);cg.fill()}cg.globalAlpha=1;
  for(const h of sewerHoles){
    const y=laneY(h.lane,h.x);
    cg.fillStyle="#3a271b";cg.beginPath();cg.ellipse(h.x,y,28,9,0,0,7);cg.fill();
    cg.strokeStyle="#87613d";cg.lineWidth=4;cg.beginPath();cg.ellipse(h.x,y,28,9,0,0,7);cg.stroke();
    cg.strokeStyle="rgba(45,28,17,.45)";cg.lineWidth=2;
    for(let i=-2;i<=2;i++){cg.beginPath();cg.moveTo(h.x+i*8,y-6);cg.lineTo(h.x+i*8+5,y+5);cg.stroke()}
  }
  for(const z of slowZones)drawSlowZone(cg,z);
  for(const z of burnZones)drawBurnZone(cg,z);

  // Draw back to front for depth.
  for(let lane=0;lane<3;lane++){
    for(const t of traps)if(t.lane===lane)drawTrap(cg,t);
    for(const r of rats)if(r.lane===lane)drawRat(cg,r);
  }
  const autoTarget=currentTarget();
  if(autoTarget)drawTargetTriangle(cg,autoTarget);

  if(phase==="prep"&&tool!=="mark"&&cursor.inside&&cursor.x>WX+60&&cursor.x<CW-72){
    const lane=laneAt(cursor.y),ghost={type:tool,lane,x:cursor.x,y:trapY(tool,lane,cursor.x)};
    drawTrap(cg,ghost,true);
    cg.fillStyle="rgba(255,238,166,.8)";cg.font="bold 10px system-ui";cg.textAlign="center";cg.fillText(laneNames[lane]+" LANE",cursor.x,ghost.y-78);
  }

  for(const s of airstrikes)drawStrikePlane(cg,s);
  for(const b of airbombs)drawAirBomb(cg,b);
  for(const b of streetBlasts)drawStreetBlast(cg,b);
  for(const s of supplies)drawSupply(cg,s);

  for(const s of shots){
    if(s.kind==="rocket"){
      cg.strokeStyle="rgba(225,222,202,.48)";cg.lineWidth=5;cg.beginPath();cg.moveTo(s.x-24,s.y+8);cg.lineTo(s.x,s.y);cg.stroke();
      cg.fillStyle="#40533c";cg.beginPath();cg.ellipse(s.x,s.y,11,4,0,0,7);cg.fill();
    }else if(s.kind==="mortar"){
      cg.strokeStyle="rgba(111,107,98,.42)";cg.lineWidth=4;cg.beginPath();cg.moveTo(s.x-13,s.y+8);cg.lineTo(s.x,s.y);cg.stroke();
      cg.fillStyle="#2d3028";cg.beginPath();cg.arc(s.x,s.y,6,0,7);cg.fill();
      cg.fillStyle="#d7a846";cg.fillRect(s.x-2,s.y-6,4,3);
    }else if(s.kind==="bolt"){
      cg.strokeStyle="#dbca8f";cg.lineWidth=2;cg.beginPath();cg.moveTo(s.x-8,s.y);cg.lineTo(s.x+3,s.y);cg.stroke();
      cg.fillStyle="#5d4027";cg.fillRect(s.x-3,s.y-1,6,2);
    }else if(s.kind==="stone"){
      cg.fillStyle="#6e6251";cg.beginPath();cg.arc(s.x,s.y,5,0,7);cg.fill();
    }else if(s.kind==="bottle"){
      cg.fillStyle="#4c6b38";cg.fillRect(s.x-3,s.y-7,6,11);cg.fillStyle="#e09a32";cg.beginPath();cg.arc(s.x,s.y-8,3,0,7);cg.fill();
    }else if(s.kind==="burst"){
      cg.strokeStyle="#ffeaa0";cg.lineWidth=1.5;cg.beginPath();cg.moveTo(s.x-12,s.y);cg.lineTo(s.x,s.y);cg.stroke();
      cg.fillStyle="#e4d2a5";cg.fillRect(s.x-2,s.y-1,4,2);
    }else if(s.kind==="volley"){
      cg.strokeStyle="#ffd56e";cg.lineWidth=2;cg.beginPath();cg.moveTo(s.x-7,s.y+2);cg.lineTo(s.x,s.y);cg.stroke();
      cg.fillStyle="#3f3020";cg.fillRect(s.x-2,s.y-3,4,7);
    }else{
      cg.strokeStyle="#ffe47a";cg.lineWidth=2.3;cg.beginPath();cg.moveTo(s.x-9,s.y+2);cg.lineTo(s.x,s.y);cg.stroke();
      cg.fillStyle="#34402d";cg.fillRect(s.x-4,s.y-2,8,4);
    }
  }

  for(const f of fx){
    const a=1-f.t/f.life;cg.globalAlpha=a;
    if(f.type==="blast"){cg.fillStyle="#ff8b20";cg.beginPath();cg.arc(f.x,f.y,4+(1-a)*17,0,7);cg.fill();cg.fillStyle="#ffd079";cg.beginPath();cg.arc(f.x,f.y,2+(1-a)*7,0,7);cg.fill()}
    else if(f.type==="fire"){cg.fillStyle="#ff8a1d";cg.beginPath();cg.arc(f.x,f.y,3+(1-a)*8,0,7);cg.fill()}
    else if(f.type==="poison"){cg.fillStyle="#88b53d";cg.beginPath();cg.arc(f.x,f.y,3+(1-a)*7,0,7);cg.fill()}
    else if(f.type==="blood"){cg.fillStyle="#82211b";cg.beginPath();cg.arc(f.x,f.y,2+(1-a)*5,0,7);cg.fill()}
    else if(f.type==="bile"){cg.fillStyle="#84a132";cg.beginPath();cg.arc(f.x,f.y,2+(1-a)*5,0,7);cg.fill()}
    else if(f.type==="muzzle"){cg.fillStyle="#fff094";cg.beginPath();cg.arc(f.x,f.y,2+(1-a)*5,0,7);cg.fill()}
    else if(f.type==="smoke"){cg.fillStyle="#777369";cg.beginPath();cg.arc(f.x,f.y,3+(1-a)*5,0,7);cg.fill()}
    else if(f.type==="spark"){cg.fillStyle="#ffd55e";cg.fillRect(f.x,f.y,2,2)}
    else if(f.type==="coin"){cg.fillStyle="#ffd45e";cg.beginPath();cg.arc(f.x,f.y,2+(1-a)*3,0,7);cg.fill()}
    else if(f.type==="sonic"){cg.strokeStyle="rgba(242,154,70,"+a+")";cg.lineWidth=2;cg.beginPath();cg.arc(f.x,f.y,3+(1-a)*20,0,7);cg.stroke()}
    else if(f.type==="crit"){cg.fillStyle="#fff3a0";cg.font="bold 10px system-ui";cg.textAlign="center";cg.fillText("CRIT",f.x,f.y)}
    else{cg.fillStyle="#7e5b36";cg.beginPath();cg.arc(f.x,f.y,2+(1-a)*4,0,7);cg.fill()}
  }
  if(plan&&plan.night&&phase==="wave"){
    cg.fillStyle="rgba(9,17,29,.38)";cg.fillRect(-10,-10,CW+20,CH+20);
    cg.globalCompositeOperation="lighter";
    for(let i=0;i<4;i++){const x=wallX()+120+i*(CW-wallX()-170)/4,y=laneY(0,x)-78;const glow=cg.createRadialGradient(x,y,2,x,y,48);glow.addColorStop(0,"rgba(255,211,99,.25)");glow.addColorStop(1,"rgba(255,211,99,0)");cg.fillStyle=glow;cg.beginPath();cg.arc(x,y,48,0,7);cg.fill()}
    cg.globalCompositeOperation="source-over";
  }
  drawWeather(cg);
  cg.globalAlpha=1;cg.restore();
}

function drawTatreezBanner(ctx,x,y,w,h){
  ctx.save();ctx.fillStyle="#201712";ctx.fillRect(x,y,w,h);ctx.strokeStyle="#8c2920";ctx.lineWidth=3;
  for(let i=10;i<w-10;i+=16){ctx.beginPath();ctx.moveTo(x+i,y+5);ctx.lineTo(x+i+8,y+h/2);ctx.lineTo(x+i,y+h-5);ctx.stroke()}
  ctx.strokeStyle="#516f3d";for(let i=2;i<w-18;i+=16){ctx.beginPath();ctx.moveTo(x+i,y+h/2);ctx.lineTo(x+i+8,y+5);ctx.lineTo(x+i+16,y+h/2);ctx.stroke()}ctx.restore();
}

function getTownLevel(kind){
  return kind==="foundry"?foundryLevel:
    kind==="carpenter"?carpenterLevel:
    kind==="volunteer"?volunteersLevel:
    kind==="market"?marketLevel:
    kind==="armory"?armoryLevel:
    kind==="quarter"?quarterLevel:
    kind==="clinic"?clinicLevel:
    kind==="bakery"?bakeryLevel:
    kind==="lookout"?lookoutLevel:kind==="gardens"?gardensLevel:kind==="waterworks"?waterLevel:kind==="archive"?archiveLevel:0;
}
function drawTileBand(ctx,x,y,w,h,c1,c2){
  ctx.fillStyle=c1;ctx.fillRect(x,y,w,h);
  ctx.fillStyle=c2;
  const step=Math.max(6,w/6);
  for(let i=0;i<w;i+=step){
    ctx.fillRect(x+i+1,y+1,Math.max(2,step*.45),h-2);
    if(i+step*.55<w)ctx.fillRect(x+i+step*.55,y+h*.45,Math.max(2,step*.25),Math.max(2,h*.28));
  }
}
function drawArchWindow(ctx,x,y,w,h,lit="#e6c979",frame="#4b3221"){
  ctx.fillStyle=frame;ctx.beginPath();
  ctx.moveTo(x,y+h);ctx.lineTo(x,y+h*.45);
  ctx.quadraticCurveTo(x+w*.5,y-h*.18,x+w,y+h*.45);
  ctx.lineTo(x+w,y+h);ctx.closePath();ctx.fill();
  ctx.fillStyle=lit;ctx.beginPath();
  ctx.moveTo(x+2,y+h-2);ctx.lineTo(x+2,y+h*.48);
  ctx.quadraticCurveTo(x+w*.5,y+1,x+w-2,y+h*.48);
  ctx.lineTo(x+w-2,y+h-2);ctx.closePath();ctx.fill();
}
function drawDome(ctx,cx,baseY,r,body,shine){
  ctx.fillStyle=body;
  ctx.beginPath();
  ctx.moveTo(cx-r,baseY);
  ctx.quadraticCurveTo(cx-r*.95,baseY-r*.95,cx,baseY-r*1.35);
  ctx.quadraticCurveTo(cx+r*.95,baseY-r*.95,cx+r,baseY);
  ctx.closePath();ctx.fill();
  ctx.fillStyle=shine;ctx.globalAlpha=.22;
  ctx.beginPath();ctx.ellipse(cx-r*.23,baseY-r*.6,r*.34,r*.54,-.35,0,7);ctx.fill();
  ctx.globalAlpha=1;
  ctx.fillStyle="#d6bb82";ctx.fillRect(cx-2,baseY-r*1.42,4,6);
}
function drawMinaret(ctx,x,baseY,w,h,body,roof,trim){
  const y=baseY-h;
  ctx.fillStyle=body;ctx.fillRect(x,y,w,h);
  drawTileBand(ctx,x+1,y+h*.3,w-2,6,trim,"#f2ddb0");
  ctx.fillStyle=roof;ctx.beginPath();
  ctx.moveTo(x-2,y+3);ctx.lineTo(x+w/2,y-10);ctx.lineTo(x+w+2,y+3);ctx.fill();
  ctx.fillStyle="#d9c287";ctx.fillRect(x+w*.35,y-14,w*.3,7);
  for(let i=0;i<3;i++)drawArchWindow(ctx,x+2,y+8+i*(h*.22),w-4,10,"#ead7a0","#5a3d28");
}






function drawTownWeather(ctx,ground,tier){
  const night=phase==="wave"&&(plan&&plan.night||weather.kind==="blackout");
  if(night){
    ctx.fillStyle="rgba(5,10,20,.30)";ctx.fillRect(0,0,TW,TH);
    ctx.fillStyle="rgba(240,225,176,.78)";ctx.beginPath();ctx.arc(TW*.82,21,8+tier*.35,0,7);ctx.fill();
    ctx.fillStyle="rgba(32,38,48,.9)";ctx.beginPath();ctx.arc(TW*.86,18,9+tier*.35,0,7);ctx.fill();
    ctx.fillStyle="rgba(255,221,120,.35)";
    const lamps=Math.min(34,8+tier*3+marketLevel*2);
    for(let i=0;i<lamps;i++){
      const x=(i+1)*TW/(lamps+1),y=ground-22-(i%4)*4;
      ctx.beginPath();ctx.arc(x,y,4,0,7);ctx.fill();
    }
  }
  if(phase!=="wave")return;
  if(weather.kind==="rain"){
    ctx.strokeStyle="rgba(204,229,236,.34)";ctx.lineWidth=1;
    for(let i=0;i<34;i++){
      const x=(i*67+time*150)%(TW+40)-20,y=(i*31+time*225)%(TH+35)-20;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-5,y+13);ctx.stroke();
    }
    ctx.fillStyle="rgba(85,146,162,.16)";ctx.fillRect(0,ground-4,TW,9);
  }else if(weather.kind==="dust"){
    ctx.fillStyle="rgba(178,126,69,.14)";ctx.fillRect(0,0,TW,TH);
    ctx.fillStyle="rgba(223,181,111,.14)";
    for(let i=0;i<16;i++){
      const x=(i*79+time*36)%(TW+70)-35,y=24+(i*43)%Math.max(40,TH-40);
      ctx.beginPath();ctx.arc(x,y,8+(i%4)*4,0,7);ctx.fill();
    }
  }else if(weather.kind==="blackout"){
    ctx.fillStyle="rgba(4,7,12,.25)";ctx.fillRect(0,0,TW,TH);
  }
}

function drawCityConvoy(ctx,c,ground){
  const x=c.x,y=ground-3;
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle="#6e4b2d";ctx.fillRect(-18,-13,30,10);
  ctx.fillStyle="#947044";ctx.fillRect(-14,-21,22,9);
  ctx.strokeStyle="#3f2d20";ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(12,-10);ctx.lineTo(24,-16);ctx.stroke();
  ctx.fillStyle="#34281f";ctx.beginPath();ctx.arc(-11,0,5,0,7);ctx.arc(8,0,5,0,7);ctx.fill();
  ctx.fillStyle="#d5ae58";ctx.fillRect(-10,-18,5,5);ctx.fillStyle="#4f7c53";ctx.fillRect(-3,-18,5,5);ctx.fillStyle="#b5503e";ctx.fillRect(4,-18,5,5);
  // small draft animal silhouette
  ctx.fillStyle="#7f6547";ctx.beginPath();ctx.ellipse(29,-11,9,5,0,0,7);ctx.fill();
  ctx.fillRect(25,-8,2,8);ctx.fillRect(32,-8,2,8);ctx.fillRect(34,-17,4,7);
  ctx.restore();
}
function drawServiceEffects(ctx){
  ctx.font="bold 9px system-ui";ctx.textAlign="center";
  for(const f of townServiceFx){
    const a=Math.max(0,Math.min(1,f.t));
    ctx.globalAlpha=a;
    ctx.fillStyle="rgba(20,31,24,.78)";ctx.fillRect(f.x-34,f.y-10,68,14);
    ctx.fillStyle="#d9efbc";ctx.fillText(f.text,f.x,f.y);
  }
  ctx.globalAlpha=1;
}

function drawHarbor(ctx,y,tier){
  if(tier<2)return;
  const waterH=13+Math.min(7,tier);
  ctx.fillStyle="#396e82";ctx.fillRect(0,y,TW,waterH);
  ctx.fillStyle="rgba(143,209,216,.42)";
  for(let i=0;i<TW;i+=28)ctx.fillRect((i+time*7)%TW,y+3+(i%3),12,1);
  const boats=Math.min(6,1+Math.floor(tier/2));
  for(let i=0;i<boats;i++){
    const x=(i+1)*TW/(boats+1)+Math.sin(time*.35+i)*8;
    ctx.fillStyle="#71472d";ctx.beginPath();ctx.moveTo(x-13,y+3);ctx.lineTo(x+13,y+3);ctx.lineTo(x+8,y+9);ctx.lineTo(x-8,y+9);ctx.closePath();ctx.fill();
    ctx.strokeStyle="#4d3322";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y+3);ctx.lineTo(x,y-15);ctx.stroke();
    ctx.fillStyle=i%2?"#d5bb72":"#e7d6ad";ctx.beginPath();ctx.moveTo(x+1,y-14);ctx.lineTo(x+11,y-3);ctx.lineTo(x+1,y-3);ctx.fill();
  }
  if(tier>=4){
    const lx=TW-31,base=y;
    ctx.fillStyle="#c6b18e";ctx.fillRect(lx,base-34,12,34);
    drawTileBand(ctx,lx+1,base-21,10,5,"#3a7785","#d1ecec");
    ctx.fillStyle="#864d35";ctx.beginPath();ctx.moveTo(lx-2,base-34);ctx.lineTo(lx+6,base-45);ctx.lineTo(lx+14,base-34);ctx.fill();
    ctx.fillStyle="#ffd56e";ctx.beginPath();ctx.arc(lx+6,base-40,3,0,7);ctx.fill();
  }
}
function drawFestival(ctx,ground,tier){
  if(festivalT<=0)return;
  const a=Math.min(1,festivalT);
  ctx.globalAlpha=a;
  // bunting strings
  ctx.strokeStyle="#d9c084";ctx.lineWidth=1;
  for(let row=0;row<2;row++){
    const y=22+row*19;
    ctx.beginPath();ctx.moveTo(0,y);ctx.quadraticCurveTo(TW*.5,y+13,TW,y);ctx.stroke();
    for(let i=0;i<18;i++){
      const x=i*TW/17,fy=y+4*Math.sin(i/17*Math.PI);
      ctx.fillStyle=i%3===0?"#b7443c":i%3===1?"#e0b34f":"#4b8a72";
      ctx.beginPath();ctx.moveTo(x,fy);ctx.lineTo(x+7,fy);ctx.lineTo(x+3.5,fy+8);ctx.fill();
    }
  }
  // crowd
  const crowd=Math.min(46,16+tier*4);
  for(let i=0;i<crowd;i++){
    const x=(i*37)%TW,y=ground-3-(i%4)*2;
    ctx.fillStyle=i%4===0?"#c1905b":i%4===1?"#5e7650":i%4===2?"#86483e":"#496d78";
    ctx.fillRect(x,y-5,3,6);ctx.fillStyle="#d6bb91";ctx.fillRect(x,y-8,3,3);
  }
  // small fireworks at higher tiers
  if(tier>=5){
    for(let f=0;f<3;f++){
      const cx=(f+1)*TW/4,cy=20+(f%2)*16,r=7+Math.abs(Math.sin(time*3+f))*12;
      ctx.strokeStyle=f%2?"#76c8c0":"#e4bb55";ctx.lineWidth=1.5;
      for(let i=0;i<8;i++){const ang=i*Math.PI/4;ctx.beginPath();ctx.moveTo(cx+Math.cos(ang)*r*.35,cy+Math.sin(ang)*r*.35);ctx.lineTo(cx+Math.cos(ang)*r,cy+Math.sin(ang)*r);ctx.stroke()}
    }
  }
  ctx.globalAlpha=1;
}

function drawBalcony(ctx,x,y,w,p){
  ctx.fillStyle="#6a4b31";ctx.fillRect(x,y,w,3);
  ctx.strokeStyle="#3f3024";ctx.lineWidth=1;
  for(let i=2;i<w;i+=5){ctx.beginPath();ctx.moveTo(x+i,y);ctx.lineTo(x+i,y+7);ctx.stroke()}
}
function drawRooftopGarden(ctx,x,y,w,level){
  if(level<2)return;
  ctx.fillStyle="#6a5638";ctx.fillRect(x,y,w,4);
  const count=Math.min(6,level+1);
  for(let i=0;i<count;i++){
    ctx.fillStyle=i%2?"#4e7d49":"#618d4f";
    ctx.beginPath();ctx.arc(x+5+i*(w-10)/Math.max(1,count-1),y-2-(i%2)*2,4+(i%3),0,7);ctx.fill();
  }
}
function drawBridge(ctx,x,y,w,level){
  if(level<=0)return;
  ctx.fillStyle="#a88b60";ctx.beginPath();
  ctx.moveTo(x,y);ctx.lineTo(x,y-8);
  ctx.quadraticCurveTo(x+w*.5,y-21-level*2,x+w,y-8);
  ctx.lineTo(x+w,y);ctx.closePath();ctx.fill();
  drawTileBand(ctx,x+4,y-9,w-8,4,"#3d7c88","#d0ecee");
}
function drawBazaarAwnings(ctx,x,y,w,count){
  for(let i=0;i<count;i++){
    const ax=x+i*w/count,aw=w/count-2;
    ctx.fillStyle=i%2?"#a94b3f":"#d4b05a";
    ctx.beginPath();ctx.moveTo(ax,y);ctx.lineTo(ax+aw,y);ctx.lineTo(ax+aw-3,y+8);ctx.lineTo(ax+3,y+8);ctx.closePath();ctx.fill();
    ctx.fillStyle="#7d5b35";ctx.fillRect(ax+2,y+8,aw-4,6);
    ctx.fillStyle="#ec9332";ctx.beginPath();ctx.arc(ax+6,y+11,2,0,7);ctx.arc(ax+12,y+12,2,0,7);ctx.fill();
    ctx.fillStyle="#c84943";ctx.beginPath();ctx.arc(ax+aw-8,y+12,2,0,7);ctx.arc(ax+aw-13,y+11,2,0,7);ctx.fill();
    ctx.fillStyle="#5ea05b";ctx.fillRect(ax+aw*.45,y+9,6,4);
  }
}

function drawCypress(ctx,x,baseY,h){
  ctx.fillStyle="#3e6948";ctx.beginPath();
  ctx.moveTo(x,baseY-h);ctx.quadraticCurveTo(x-h*.18,baseY-h*.35,x-h*.08,baseY);
  ctx.lineTo(x+h*.08,baseY);ctx.quadraticCurveTo(x+h*.18,baseY-h*.35,x,baseY-h);ctx.fill();
  ctx.fillStyle="#614326";ctx.fillRect(x-1,baseY-5,2,7);
}
function drawWindcatcher(ctx,x,baseY,w,h,p){
  const y=baseY-h;ctx.fillStyle=p.body2;ctx.fillRect(x,y,w,h);
  drawTileBand(ctx,x+1,y+h*.42,w-2,5,p.tile1,p.tile2);
  ctx.fillStyle="#432f23";
  for(let i=0;i<3;i++)ctx.fillRect(x+2+i*(w-4)/3,y+4,Math.max(2,w*.18),h*.28);
  ctx.fillStyle=p.roof;ctx.fillRect(x-2,y-4,w+4,5);
}
function drawGardenCourt(ctx,x,baseY,w,level){
  if(level<=0)return;
  ctx.fillStyle="#836a43";ctx.fillRect(x,baseY-8,w,8);
  ctx.fillStyle="#4d8f83";ctx.fillRect(x+4,baseY-7,w-8,3);
  const beds=Math.max(3,Math.min(6,Math.floor(w/26)));
  for(let i=0;i<beds;i++){
    const bx=x+4+i*(w-8)/beds,bw=(w-12)/beds;
    ctx.fillStyle="#715431";ctx.fillRect(bx,baseY-17,bw,8);
    // strawberries
    ctx.fillStyle="#c84943";for(let j=0;j<3;j++){ctx.beginPath();ctx.arc(bx+6+j*7,baseY-11-(j%2),2.1,0,7);ctx.fill()}
    // oranges
    ctx.fillStyle="#e39a2f";for(let j=0;j<2;j++){ctx.beginPath();ctx.arc(bx+bw-10+j*6,baseY-12+(j%2),2.4,0,7);ctx.fill()}
    // watermelons
    if(bw>18){
      ctx.fillStyle="#4f8a45";ctx.beginPath();ctx.arc(bx+bw*.5,baseY-11,3.4,0,7);ctx.fill();
      ctx.fillStyle="#c64b42";ctx.beginPath();ctx.moveTo(bx+bw*.5-3,baseY-8);ctx.lineTo(bx+bw*.5+3,baseY-8);ctx.lineTo(bx+bw*.5,baseY-4);ctx.closePath();ctx.fill();
      ctx.fillStyle="#f3d9cb";ctx.fillRect(bx+bw*.5-1,baseY-7,2,1);
    }
    // mint line
    ctx.strokeStyle="#63a35c";ctx.lineWidth=1.5;for(let j=0;j<3;j++){ctx.beginPath();ctx.moveTo(bx+4+j*8,baseY-9);ctx.lineTo(bx+6+j*8,baseY-16);ctx.stroke()}
  }
  const trees=Math.min(7,2+level);
  for(let i=0;i<trees;i++)drawCypress(ctx,x+8+i*(w-16)/Math.max(1,trees-1),baseY-18,12+level*2+(i%2)*4);
  // olive trees
  if(level>=2){
    for(let i=0;i<Math.min(3,1+Math.floor(level/2));i++){
      const tx=x+w*(.18+i*.28);ctx.fillStyle="#5a7d4d";ctx.beginPath();ctx.arc(tx,baseY-24,8,0,7);ctx.fill();
      ctx.fillStyle="#7f9b58";ctx.beginPath();ctx.arc(tx-4,baseY-26,5,0,7);ctx.arc(tx+4,baseY-23,5,0,7);ctx.fill();
      ctx.fillStyle="#614326";ctx.fillRect(tx-1,baseY-18,2,7);
    }
    ctx.fillStyle="#4f9fb4";ctx.beginPath();ctx.ellipse(x+w*.5,baseY-10,11+level*2,4,0,0,7);ctx.fill();
    ctx.strokeStyle="rgba(185,235,240,.7)";ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+w*.5,baseY-12);ctx.quadraticCurveTo(x+w*.5-3,baseY-23,x+w*.5-7,baseY-24);ctx.stroke();
  }
}
function drawGrandComplex(ctx,cx,ground,tier,prosperity){
  if(tier<2)return;
  const scale=Math.min(1.28,.72+tier*.075);
  ctx.save();ctx.translate(cx,ground);ctx.scale(scale,scale);
  const w=86+tier*7,h=45+tier*5,x=-w/2,y=-h;
  ctx.fillStyle="#c9ae85";ctx.fillRect(x,y,w,h);
  ctx.fillStyle="#dfc49c";ctx.fillRect(x+6,y+5,w-12,9);
  drawTileBand(ctx,x+3,y+17,w-6,7,"#38798a","#c8edf0");

  const iw=34+Math.min(18,tier*2),ih=40+tier*4,ix=-iw/2;
  ctx.fillStyle="#4b3021";ctx.beginPath();ctx.moveTo(ix,0);ctx.lineTo(ix,-ih*.5);ctx.quadraticCurveTo(0,-ih-9,iw/2,-ih*.5);ctx.lineTo(iw/2,0);ctx.closePath();ctx.fill();
  ctx.fillStyle="#3d8da0";ctx.beginPath();ctx.moveTo(ix+4,-2);ctx.lineTo(ix+4,-ih*.48);ctx.quadraticCurveTo(0,-ih-1,iw/2-4,-ih*.48);ctx.lineTo(iw/2-4,-2);ctx.closePath();ctx.fill();
  ctx.fillStyle="#b99962";ctx.fillRect(-8,-25,16,25);

  drawDome(ctx,0,y+5,15+tier*1.8,"#32889a","#9de0e6");
  if(tier>=4){
    drawDome(ctx,-w*.29,y+10,9+tier*.7,"#567fa8","#c4dff2");
    drawDome(ctx,w*.29,y+10,9+tier*.7,"#567fa8","#c4dff2");
  }
  if(tier>=5){
    drawMinaret(ctx,x-10,0,10,h+30,"#d7bf98","#835339","#38798a");
    drawMinaret(ctx,x+w,0,10,h+30,"#d7bf98","#835339","#38798a");
  }
  if(tier>=7){
    drawWindcatcher(ctx,x+w*.15,y+10,14,33,{body2:"#d7bf98",roof:"#815139",tile1:"#397b89",tile2:"#c6e8e9"});
    drawWindcatcher(ctx,x+w*.70,y+10,14,33,{body2:"#d7bf98",roof:"#815139",tile1:"#397b89",tile2:"#c6e8e9"});
  }
  ctx.fillStyle="#d9bd78";ctx.fillRect(-2,y-25,4,24);
  ctx.fillStyle="#c54538";ctx.beginPath();ctx.moveTo(0,y-25);ctx.lineTo(17,y-20);ctx.lineTo(0,y-14);ctx.fill();
  ctx.restore();
}
function drawAqueduct(ctx,y,level){
  if(level<=0)return;
  ctx.fillStyle="#9c815a";ctx.fillRect(0,y,TW,5);
  const count=Math.max(8,Math.floor(TW/54));
  for(let i=0;i<count;i++){
    const x=i*TW/count+4,w=TW/count-8;
    ctx.fillStyle="#92754f";ctx.beginPath();
    ctx.moveTo(x,y+25);ctx.lineTo(x,y+10);
    ctx.quadraticCurveTo(x+w*.5,y-3,x+w,y+10);
    ctx.lineTo(x+w,y+25);ctx.closePath();ctx.fill();
  }
  ctx.fillStyle="rgba(83,174,190,.62)";ctx.fillRect(0,y-3,TW,3+Math.min(4,level));
}

function drawBuilding(ctx,x,baseY,w,h,kind,level=0){
  const lv=Math.max(0,Math.min(6,level|0));
  const palettes={
    foundry:{body:"#b9976a",body2:"#caa77b",roof:"#87533a",tile1:"#356a73",tile2:"#c6e6de",accent:"#d6c280"},
    carpenter:{body:"#c8ab82",body2:"#d7bc97",roof:"#8f5a39",tile1:"#6a7b4f",tile2:"#dce8b8",accent:"#d6bf7a"},
    volunteer:{body:"#c9ad86",body2:"#dfc29a",roof:"#7f4f38",tile1:"#7d3f44",tile2:"#f0d7c6",accent:"#e0c67d"},
    market:{body:"#ccae80",body2:"#e0c090",roof:"#935635",tile1:"#4d7f7d",tile2:"#d4ece8",accent:"#e2c46a"},
    armory:{body:"#b49b79",body2:"#c7af89",roof:"#6f4a39",tile1:"#5a6f77",tile2:"#d5e2e8",accent:"#d3b86d"},
    quarter:{body:"#c3a57c",body2:"#d7b893",roof:"#81563a",tile1:"#5d6a8a",tile2:"#d8ddf5",accent:"#dfc27a"},
    clinic:{body:"#d7c4a4",body2:"#e8d7bc",roof:"#7f4334",tile1:"#4f7d7c",tile2:"#d6f0ef",accent:"#e6d28e"},
    bakery:{body:"#d0ad7c",body2:"#e4c296",roof:"#965538",tile1:"#8b7040",tile2:"#f1e1b6",accent:"#e6c56d"},
    lookout:{body:"#c8af8a",body2:"#dfc69f",roof:"#855838",tile1:"#446d8c",tile2:"#d8e7f7",accent:"#dfc882"},
    gardens:{body:"#c7b48e",body2:"#dcc9a6",roof:"#78543c",tile1:"#4f875e",tile2:"#d6edd3",accent:"#d9c77c"},
    waterworks:{body:"#bda889",body2:"#d3bea0",roof:"#735244",tile1:"#397f9a",tile2:"#d2eff4",accent:"#d9c781"},
    archive:{body:"#c5ad8b",body2:"#d9c09c",roof:"#714b39",tile1:"#66578e",tile2:"#e5dcf2",accent:"#e1c77f"}
  };
  const p=palettes[kind]||palettes.market;
  const coreH=h+lv*7;
  const mainW=w+Math.min(14,lv*2);
  const leftWing=lv>=2?mainW*.28:0,rightWing=lv>=2?mainW*.28:0;
  const y=baseY-coreH;
  const centerX=x+w*.5;

  // foundation platform
  ctx.fillStyle="#6a4a2b";ctx.fillRect(x-6-leftWing,y+coreH-4,mainW+12+leftWing+rightWing,6);
  ctx.fillStyle="#8f7346";ctx.fillRect(x-9-leftWing,y+coreH+1,mainW+18+leftWing+rightWing,4);

  // rear mass
  ctx.fillStyle=p.body2;
  if(lv>=2){
    ctx.fillRect(x-leftWing,y+14,leftWing,coreH-14);
    ctx.fillRect(x+mainW,y+14,rightWing,coreH-14);
  }
  ctx.fillStyle=p.body;ctx.fillRect(x,y,mainW,coreH);
  ctx.fillStyle="#d7c29f";ctx.fillRect(x+5,y+5,mainW-10,Math.max(6,coreH*.08));

  // central iwan
  const iwanW=Math.max(16,mainW*.34),iwanH=Math.max(18,coreH*.42+lv*2),iwanX=x+mainW*.5-iwanW*.5;
  ctx.fillStyle="#523524";ctx.beginPath();
  ctx.moveTo(iwanX,y+coreH);ctx.lineTo(iwanX,y+coreH-iwanH*.48);
  ctx.quadraticCurveTo(iwanX+iwanW*.5,y+coreH-iwanH-6,iwanX+iwanW,y+coreH-iwanH*.48);
  ctx.lineTo(iwanX+iwanW,y+coreH);ctx.closePath();ctx.fill();
  ctx.fillStyle="#b38755";ctx.beginPath();
  ctx.moveTo(iwanX+3,y+coreH);ctx.lineTo(iwanX+3,y+coreH-iwanH*.44);
  ctx.quadraticCurveTo(iwanX+iwanW*.5,y+coreH-iwanH+1,iwanX+iwanW-3,y+coreH-iwanH*.44);
  ctx.lineTo(iwanX+iwanW-3,y+coreH);ctx.closePath();ctx.fill();

  // door
  ctx.fillStyle="#613a22";ctx.fillRect(iwanX+iwanW*.34,y+coreH-24,Math.max(8,iwanW*.32),24);
  ctx.fillStyle="#d9c287";ctx.fillRect(iwanX+iwanW*.49-1,y+coreH-20,2,16);

  // roof and parapet
  ctx.fillStyle=p.roof;ctx.beginPath();
  ctx.moveTo(x-4-leftWing,y+2);ctx.lineTo(x+mainW*.5,y-14-lv*2);ctx.lineTo(x+mainW+4+rightWing,y+2);ctx.fill();
  ctx.fillStyle="#9f8a63";
  for(let px=x-3-leftWing;px<x+mainW+3+rightWing;px+=8)ctx.fillRect(px,y-1,4,4);

  // tile bands
  drawTileBand(ctx,x+2,y+Math.max(11,coreH*.18),mainW-4,7,p.tile1,p.tile2);
  if(lv>=3)drawTileBand(ctx,x+2,y+Math.max(26,coreH*.48),mainW-4,6,p.tile1,p.tile2);
  if(lv>=2&&leftWing){
    drawTileBand(ctx,x-leftWing+2,y+20,leftWing-4,6,p.tile1,p.tile2);
    drawTileBand(ctx,x+mainW+2,y+20,rightWing-4,6,p.tile1,p.tile2);
  }

  // windows / arches
  const winRows=1+(lv>=1)+(lv>=4);
  const winCols=lv>=2?3:2;
  for(let ry=0;ry<winRows;ry++){
    const wy=y+18+ry*16;
    for(let cx=0;cx<winCols;cx++){
      const wx=x+8+cx*((mainW-20)/Math.max(1,winCols-1));
      drawArchWindow(ctx,wx,wy,10,12,"#e8d695","#513522");
    }
  }
  if(lv>=2&&leftWing){
    for(let ry=0;ry<2;ry++){
      drawArchWindow(ctx,x-leftWing+6,y+24+ry*16,10,12,"#e8d695","#513522");
      drawArchWindow(ctx,x+mainW+6,y+24+ry*16,10,12,"#e8d695","#513522");
    }
  }

  // arcades
  if(lv>=1){
    ctx.fillStyle="#c49b69";
    const arcadeY=y+coreH-10, count=Math.max(3,Math.floor(mainW/13));
    for(let i=0;i<count;i++){
      const ax=x+5+i*((mainW-12)/count);
      ctx.beginPath();
      ctx.moveTo(ax,arcadeY+10);ctx.lineTo(ax,arcadeY+3);
      ctx.quadraticCurveTo(ax+4,arcadeY-3,ax+8,arcadeY+3);
      ctx.lineTo(ax+8,arcadeY+10);ctx.closePath();ctx.fill();
    }
  }

  // dome / courtyard features
  if(lv>=2){
    drawDome(ctx,x+mainW*.5,y+8,10+lv*1.8,"#4aa0ad","#8fd6dc");
  }
  if(lv>=4){
    drawDome(ctx,x+mainW*.22,y+16,7+lv*.8,"#6a8fb7","#bad6ee");
    drawDome(ctx,x+mainW*.78,y+16,7+lv*.8,"#6a8fb7","#bad6ee");
  }

  // minarets / towers
  if(lv>=3){
    drawMinaret(ctx,x-leftWing-6,baseY,10,coreH+14,p.body2,p.roof,p.tile1);
    drawMinaret(ctx,x+mainW+rightWing-4,baseY,10,coreH+14,p.body2,p.roof,p.tile1);
  }
  if(kind==="lookout"||lv>=5){
    drawMinaret(ctx,x+mainW*.5-6,baseY,12,coreH+26,p.body2,p.roof,p.tile1);
  }

  // markets, awnings, gardens, special silhouettes
  if(kind==="market"||kind==="bakery"){
    const awnY=y+coreH-28;
    ctx.fillStyle=kind==="market"?"#b7443b":"#9c6136";
    for(let i=0;i<3;i++){
      const ax=x+6+i*(mainW-20)/2;
      ctx.beginPath();ctx.moveTo(ax,awnY);ctx.lineTo(ax+12,awnY);ctx.lineTo(ax+9,awnY+10);ctx.lineTo(ax+3,awnY+10);ctx.closePath();ctx.fill();
    }
  }
  if(kind==="clinic"){
    ctx.fillStyle="#f0e6d6";ctx.fillRect(x+mainW*.5-4,y+22,8,18);ctx.fillRect(x+mainW*.5-9,y+27,18,8);
    if(clinicLevel>0){ctx.fillStyle="rgba(220,245,222,.35)";ctx.beginPath();ctx.arc(centerX,y+30,10+Math.sin(time*2)*2,0,7);ctx.fill()}
  }
  if(kind==="armory"){
    ctx.strokeStyle="#3b342d";ctx.lineWidth=2;
    for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(x+8+i*10,y+12);ctx.lineTo(x+14+i*10,y+2);ctx.stroke()}
  }
  if(kind==="foundry"){
    ctx.fillStyle="#4f4132";ctx.fillRect(x+mainW*.75,y-20,7,20);
    ctx.fillStyle="rgba(210,210,210,.24)";
    ctx.beginPath();ctx.arc(x+mainW*.78,y-26,8+Math.sin(time*1.5)*1.5,0,7);ctx.fill();
  }
  if(kind==="gardens"){
    drawGardenCourt(ctx,x-4,baseY+2,mainW+8,lv);
  }
  if(kind==="waterworks"){
    ctx.fillStyle="#4f9fb4";ctx.fillRect(x+4,baseY-8,mainW-8,4);
    for(let i=0;i<Math.min(7,waterLevel+1+(weather.kind==="rain"?2:0));i++){ctx.fillStyle="rgba(140,219,230,.55)";ctx.fillRect(x+5+(i*11+time*(weather.kind==="rain"?16:9))%Math.max(12,mainW-10),baseY-8,6,1)};
    if(lv>=2){ctx.strokeStyle="rgba(175,230,237,.8)";ctx.lineWidth=2;ctx.beginPath();ctx.arc(centerX,baseY-17,8+lv,Math.PI,0);ctx.stroke()}
  }
  if(kind==="archive"){
    ctx.fillStyle="#6a4d87";
    for(let i=0;i<Math.min(5,1+lv);i++)ctx.fillRect(x+6+i*7,y+coreH-17,5,13);
  }

  if(lv>=2)drawBalcony(ctx,x+4,y+coreH*.55,mainW-8,p);
  if(lv>=3)drawRooftopGarden(ctx,x+6,y-2,mainW-12,lv);
  if(lv>=5&&kind!=="lookout")drawWindcatcher(ctx,x+mainW*.5-7,y+4,14,31,p);

  // greenery and banners
  if(lv>=1){
    ctx.fillStyle="#507640";
    ctx.beginPath();ctx.ellipse(x-4,y+coreH-2,7,5,0,0,7);ctx.fill();
    ctx.beginPath();ctx.ellipse(x+mainW+4,y+coreH-2,7,5,0,0,7);ctx.fill();
  }
  if(lv>=4){
    ctx.fillStyle=p.accent;ctx.fillRect(x+mainW*.48-1,y-18,2,18);
    ctx.fillStyle="#1d1d1d";ctx.fillRect(x+mainW*.48-1,y-18,2,18);
    ctx.fillStyle="#c4473a";ctx.beginPath();ctx.moveTo(x+mainW*.49,y-18);ctx.lineTo(x+mainW*.49+10,y-14);ctx.lineTo(x+mainW*.49,y-10);ctx.fill();
  }

  // name plate
  ctx.fillStyle="rgba(34,24,16,.72)";ctx.fillRect(x+mainW*.5-16,baseY+5,32,8);
  ctx.fillStyle=p.accent;ctx.fillRect(x+mainW*.5-14,baseY+7,28*Math.min(1,(lv+1)/6),4);
}
function drawWorker(ctx,x,y,dir){
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle="#d6ba8b";ctx.beginPath();ctx.arc(0,-6,2.5,0,7);ctx.fill();
  ctx.fillStyle="#433021";ctx.fillRect(-2,-4,4,7);ctx.fillRect(-2+dir,-1,2,5);ctx.fillRect(0-dir,-1,2,5);
  if(phase==="wave"&&weather.kind==="rain"){
    ctx.strokeStyle="#443428";ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(0,-18);ctx.stroke();
    ctx.fillStyle=dir>0?"#6c4d3c":"#46676e";ctx.beginPath();ctx.arc(0,-18,8,Math.PI,0);ctx.fill();
  }
  ctx.restore();
}
function drawTown(){
  const prosperity=cityProsperity(),tier=cityTier();
  const sky=tg.createLinearGradient(0,0,0,TH);
  const townNight=phase==="wave"&&(plan&&plan.night||weather.kind==="blackout");
  sky.addColorStop(0,townNight?"#1b2839":tier>=7?"#775851":"#6a5041");
  sky.addColorStop(.52,townNight?"#18202d":tier>=5?"#332825":"#2a201c");
  sky.addColorStop(1,"#17120f");
  tg.fillStyle=sky;tg.fillRect(0,0,TW,TH);

  // stars and evening lamps appear as the city rises
  if(tier>=5){
    tg.fillStyle="rgba(255,235,167,.7)";
    for(let i=0;i<24;i++)tg.fillRect((i*83)%TW,8+(i*29)%Math.max(18,TH*.35),1+(i%3===0),1+(i%4===0));
  }

  const ground=TH*.84;
  const rearGround=ground-34;
  townBuildingHitboxes.length=0;
  drawHarbor(tg,rearGround-17,tier);

  // layered skyline, increasingly ornate
  tg.fillStyle="rgba(43,32,27,.72)";
  for(let i=0;i<15;i++){
    const bx=i*(TW/14)-18,bw=24+(i%4)*8,bh=20+(i%5)*8+tier*3;
    tg.fillRect(bx,rearGround-bh-18,bw,bh);
    if(i%3===0)drawDome(tg,bx+bw*.5,rearGround-bh-13,6+(i%4),tier>=4?"#345d70":"#4d4b48","#9ccbd3");
    if(i%5===1)tg.fillRect(bx+bw*.4,rearGround-bh-37,7,rearGround-(rearGround-bh-37));
  }

  // monumental central complex, behind the working neighborhoods
  drawGrandComplex(tg,TW*.5,rearGround+4,tier,prosperity);

  // aqueduct / water line becomes a major civic silhouette
  if(tier>=4||waterLevel>0)drawAqueduct(tg,rearGround-8,Math.max(waterLevel,tier-3));

  // ground, plazas, canals
  tg.fillStyle="#866a43";tg.fillRect(0,ground,TW,TH-ground);
  tg.fillStyle="#6d5638";tg.fillRect(0,ground+12,TW,5);
  tg.fillStyle="#b18d5b";tg.fillRect(0,ground-9,TW,9);
  for(let i=0;i<TW;i+=18){
    tg.fillStyle=i%36===0?"#c9a878":"#a98556";
    tg.fillRect(i,ground-9,16,9);
  }
  if(waterLevel>0){
    tg.fillStyle="#4c9db4";tg.fillRect(0,ground+2,TW,5);
    tg.fillStyle="rgba(196,236,239,.55)";
    for(let i=0;i<TW;i+=24)tg.fillRect(i+(time*8)%24,ground+3,9,1);
    drawBridge(tg,TW*.18,ground+3,TW*.14,waterLevel);
    drawBridge(tg,TW*.68,ground+3,TW*.14,waterLevel);
  }

  // city walls and main gate grow by carpenter / prosperity
  const wallH=7+Math.min(10,carpenterLevel+tier);
  tg.fillStyle="#9b7d53";tg.fillRect(5,ground-wallH,TW-10,wallH);
  for(let i=9;i<TW-9;i+=13)tg.fillRect(i,ground-wallH-5,6,5);
  const gateW=24+tier*3,gateX=TW*.5-gateW*.5;
  tg.fillStyle="#66452c";tg.beginPath();
  tg.moveTo(gateX,ground);tg.lineTo(gateX,ground-wallH-8);
  tg.quadraticCurveTo(TW*.5,ground-wallH-26-tier,TW*.5+gateW*.5,ground-wallH-8);
  tg.lineTo(TW*.5+gateW*.5,ground);tg.closePath();tg.fill();
  drawTileBand(tg,gateX+2,ground-wallH-5,gateW-4,5,"#347987","#c7edef");

  // two real rows of growing buildings
  const rearKinds=["market","quarter","clinic","gardens","waterworks","archive"];
  const frontKinds=["foundry","carpenter","volunteer","armory","bakery","lookout"];
  const rearSpacing=TW/(rearKinds.length+1);
  const frontSpacing=TW/(frontKinds.length+1);
  const rearW=Math.max(38,Math.min(70,rearSpacing*.64));
  const frontW=Math.max(42,Math.min(78,frontSpacing*.68));

  for(let i=0;i<rearKinds.length;i++){
    const kind=rearKinds[i],level=getTownLevel(kind);
    const w=rearW+Math.min(14,level*2),h=40+Math.min(32,level*7);
    const x=(i+1)*rearSpacing-w*.5;
    drawBuilding(tg,x,rearGround,w,h,kind,level);
    townBuildingHitboxes.push({kind,x:x-8,y:Math.max(0,rearGround-h-65),w:w+16,h:h+70});
    if(kind===townSelectedKind){
      tg.strokeStyle="#9ffff0";tg.lineWidth=3;tg.strokeRect(x-6,Math.max(1,rearGround-h-55),w+12,h+58);
    }
  }
  for(let i=0;i<frontKinds.length;i++){
    const kind=frontKinds[i],level=getTownLevel(kind);
    const w=frontW+Math.min(16,level*2),h=(kind==="lookout"?58:44)+Math.min(38,level*7);
    const x=(i+1)*frontSpacing-w*.5;
    drawBuilding(tg,x,ground,w,h,kind,level);
    townBuildingHitboxes.push({kind,x:x-8,y:Math.max(0,ground-h-65),w:w+16,h:h+70});
    if(kind===townSelectedKind){
      tg.strokeStyle="#9ffff0";tg.lineWidth=3;tg.strokeRect(x-6,Math.max(1,ground-h-55),w+12,h+58);
    }
  }

  // long Persian-style garden axis and fountains
  if(gardensLevel>0||tier>=3){
    const level=Math.max(gardensLevel,tier-2);
    drawGardenCourt(tg,TW*.08,ground+1,TW*.28,level);
    drawGardenCourt(tg,TW*.64,ground+1,TW*.28,level);
    tg.fillStyle="#4d9caf";tg.fillRect(TW*.37,ground-6,TW*.26,4);
    for(let i=0;i<3+Math.min(4,level);i++){
      const x=TW*.4+i*(TW*.2)/(2+Math.min(4,level));
      tg.fillStyle="#71bdc6";tg.beginPath();tg.arc(x,ground-8,3,0,7);tg.fill();
    }
  }

  // caravanserai arcade at higher tiers
  if(tier>=5){
    tg.fillStyle="#b99a70";
    const arcadeY=rearGround-1;
    for(let i=0;i<12;i++){
      const ax=8+i*(TW-24)/12,aw=(TW-30)/12;
      tg.beginPath();tg.moveTo(ax,arcadeY+16);tg.lineTo(ax,arcadeY+7);
      tg.quadraticCurveTo(ax+aw*.5,arcadeY-3,ax+aw,arcadeY+7);
      tg.lineTo(ax+aw,arcadeY+16);tg.closePath();tg.fill();
    }
  }

  // continuous bazaar awnings and street stalls
  if(marketLevel>0||tier>=2){
    drawBazaarAwnings(tg,TW*.08,ground-26,TW*.24,Math.min(8,3+marketLevel));
    drawBazaarAwnings(tg,TW*.68,ground-26,TW*.24,Math.min(8,3+marketLevel));
  }

  // banners, lanterns, population
  drawFlag(tg,16,34,48,29,.1);
  drawFlag(tg,TW*.55,38,48,29,1.4);
  drawFlag(tg,gateX-20,ground-wallH-17,18,12,.45);
  drawFlag(tg,gateX+gateW+6,ground-wallH-15,16,11,1.15);
  drawFlag(tg,TW*.09,ground-42,15,10,.9);
  drawFlag(tg,TW*.87,ground-41,15,10,1.8);
  drawTatreezBanner(tg,TW*.28,25,Math.min(170,TW*.25),24);
  tg.strokeStyle="#d8c28e";tg.lineWidth=1;
  tg.beginPath();tg.moveTo(TW*.18,40);tg.quadraticCurveTo(TW*.33,54,TW*.48,42);tg.stroke();
  for(let i=0;i<8;i++){
    const fx=TW*.18+i*(TW*.30/7), fy=42+Math.sin(i*.6)*2;
    tg.fillStyle=i%3===0?"#111":i%3===1?"#f0ebdc":"#2d713b";
    tg.beginPath();tg.moveTo(fx,fy);tg.lineTo(fx+6,fy+2);tg.lineTo(fx,fy+5);tg.fill();
    if(i%4===0){tg.fillStyle="#b62e2c";tg.beginPath();tg.moveTo(fx,fy);tg.lineTo(fx+2.5,fy+2.5);tg.lineTo(fx,fy+5);tg.fill()}
  }

  const lanternCount=Math.min(42,4+marketLevel*3+tier*3);
  for(let i=0;i<lanternCount;i++){
    const x=12+i*(TW-24)/Math.max(1,lanternCount-1),y=ground-18-(i%3)*3;
    tg.fillStyle="#d69e35";tg.fillRect(x,y,3,5);
    tg.fillStyle="rgba(255,207,83,.20)";tg.beginPath();tg.arc(x+1.5,y+2,6,0,7);tg.fill();
  }
  if(tier>=7||townNight){
    tg.globalCompositeOperation="lighter";
    for(let i=0;i<8;i++){
      const x=(i+1)*TW/9,y=rearGround-38-(i%3)*6;
      const glow=tg.createRadialGradient(x,y,1,x,y,18);glow.addColorStop(0,"rgba(255,210,95,.28)");glow.addColorStop(1,"rgba(255,210,95,0)");
      tg.fillStyle=glow;tg.beginPath();tg.arc(x,y,18,0,7);tg.fill();
    }
    tg.globalCompositeOperation="source-over";
  }

  for(const w of workers)drawWorker(tg,w.x,ground-2,w.dir);

  for(const c of cityConvoys)drawCityConvoy(tg,c,ground);

  // tiny carts and market movement
  const cartCount=Math.min(5,Math.floor((marketLevel+quarterLevel+cityTier())/2));
  for(let i=0;i<cartCount;i++){
    const x=(time*(8+i*2)+i*137)%Math.max(1,TW+50)-25,y=ground-4-(i%2)*5;
    tg.fillStyle="#76502e";tg.fillRect(x,y-6,18,7);
    tg.fillStyle="#30241b";tg.beginPath();tg.arc(x+4,y+2,3,0,7);tg.arc(x+15,y+2,3,0,7);tg.fill();
    tg.fillStyle="#d0a54d";tg.fillRect(x+3,y-10,12,4);
    tg.fillStyle="#4d8b48";tg.beginPath();tg.arc(x+6,y-7,2.5,0,7);tg.arc(x+12,y-7,2.5,0,7);tg.fill();
    tg.fillStyle="#c94f44";tg.beginPath();tg.moveTo(x+7,y-6);tg.lineTo(x+11,y-6);tg.lineTo(x+9,y-3);tg.closePath();tg.fill();
  }

  for(const b of cityBirds){
    tg.strokeStyle="rgba(225,216,198,.58)";tg.lineWidth=1.4;
    const wing=Math.sin(b.phase)*3;
    tg.beginPath();tg.moveTo(b.x-5,b.y+wing);tg.quadraticCurveTo(b.x,b.y-3,b.x+5,b.y+wing);tg.stroke();
  }

  drawFestival(tg,ground,tier);
  drawServiceEffects(tg);

  // building names and level plates
  const allKinds=[...rearKinds,...frontKinds];
  tg.font="bold 7px system-ui";tg.textAlign="center";
  for(let i=0;i<allKinds.length;i++){
    const kind=allKinds[i],rear=i<rearKinds.length,index=rear?i:i-rearKinds.length;
    const spacing=rear?rearSpacing:frontSpacing,base=rear?rearGround:ground;
    const x=(index+1)*spacing;
    tg.fillStyle="rgba(24,17,12,.76)";tg.fillRect(x-23,base-4,46,9);
    tg.fillStyle="#ecd797";tg.fillText(kind.toUpperCase()+" "+getTownLevel(kind),x,base+3);
  }

  // construction scaffold and celebration over the upgraded district
  if(townGrowthT>0&&townGrowthKind){
    const rearIndex=rearKinds.indexOf(townGrowthKind),frontIndex=frontKinds.indexOf(townGrowthKind);
    const isRear=rearIndex>=0,index=isRear?rearIndex:frontIndex;
    const spacing=isRear?rearSpacing:frontSpacing,base=isRear?rearGround:ground;
    const cx=(index+1)*spacing,alpha=Math.min(1,townGrowthT);
    tg.globalAlpha=alpha;
    tg.strokeStyle="#e8cf8b";tg.lineWidth=2;
    for(let i=-2;i<=2;i++){tg.beginPath();tg.moveTo(cx+i*11,base);tg.lineTo(cx+i*11,base-70);tg.stroke()}
    for(let j=0;j<5;j++){tg.beginPath();tg.moveTo(cx-28,base-j*15);tg.lineTo(cx+28,base-j*15);tg.stroke()}
    tg.fillStyle="rgba(92,205,184,.22)";tg.beginPath();tg.arc(cx,base-36,34+(2.5-townGrowthT)*18,0,7);tg.fill();
    tg.globalAlpha=1;
  }

  for(const s of townSparkles){
    const a=Math.max(0,Math.min(1,s.t));
    tg.globalAlpha=a;tg.fillStyle=s.t>.8?"#d9fbef":"#e4bd5d";
    tg.fillRect(s.x,s.y,2+(s.t>.8),2+(s.t>.8));
  }
  tg.globalAlpha=1;

  if(cityAutoBuild){
    tg.fillStyle="rgba(38,79,50,.8)";tg.fillRect(8,TH-17,92,13);
    tg.fillStyle="#d7f2c8";tg.font="bold 8px system-ui";tg.textAlign="center";
    const next=chooseCheapestCityUpgrade();
    tg.fillText(next?"AUTO: "+next.kind.toUpperCase():"AUTO: SAVING",54,TH-7);
  }

  drawTownWeather(tg,ground,tier);

  // tier ribbon
  tg.fillStyle="rgba(22,17,12,.72)";tg.fillRect(TW*.5-72,TH-16,144,13);
  tg.fillStyle="#d9c27d";tg.font="bold 9px system-ui";tg.textAlign="center";
  tg.fillText(CITY_NAMES[tier]+" · PROSPERITY "+prosperity+" · LANDMARKS "+cityMilestoneTier+"/9",TW*.5,TH-6);
}
function loop(now){const dt=Math.min(.033,((now-last)||16.7)/1000);last=now;gameAudio?.update(dt);update(dt*gameSpeed);drawCombat();drawTown();requestAnimationFrame(loop)}
weather=weatherForWave(wave);objective=objectiveForWave(wave);updateCityHUD();window.__ROJ_AUDIO_STATUS=()=>({audioMode,ready:!!gameAudio,state:gameAudio?.ctx.state||"none",music:audioMode===0,sfx:audioMode<2,settings:{...audioSettings},musicGain:gameAudio?.musicGain()||0,sfxGain:gameAudio?.sfxGain()||0});document.addEventListener("visibilitychange",()=>{last=performance.now();if(document.hidden&&gameAudio)gameAudio.musicBus.gain.setTargetAtTime(.0001,gameAudio.ctx.currentTime,.03);else gameAudio?.resume()});document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("audioSettingsOverlay").classList.contains("show"))closeAudioSettings()});addEventListener("pagehide",saveGame);addEventListener("beforeunload",saveGame);hud();drawCombat();drawTown();requestAnimationFrame(loop);
})();
