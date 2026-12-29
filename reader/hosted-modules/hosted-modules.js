/* Optional local desks; the reader supplies validated, same-origin edition JSON. */
(() => {
'use strict';
const base = new URL('.', document.currentScript.src);
const names={'epiphyte-arcade':'Epiphyte Arcade','little-greenhouse':'Little Greenhouse','lucky-lane':'Lucky Lane','keyword-watch':'Keyword Watch','image-river':'Image River','source-health':'Source Health','source-studio':'Source Studio','reddit-desk':'Reddit Desk'};
let live=null;
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
const add=(p,t,s,c)=>{const x=el(t,s,c);p.append(x);return x;};
const btn=(p,s,fn)=>{const b=add(p,'button',s);b.type='button';b.addEventListener('click',fn);return b;};
const safe=(s,hosts)=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&Array.isArray(hosts)&&hosts.includes(u.host)?u.href:null;}catch{return null;}};
const store=(key,val)=>{try{if(val===undefined)return localStorage.getItem(key);localStorage.setItem(key,val);}catch{}};
const stamp=n=>Number.isFinite(n)&&n>0?new Date(n*1000).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'not reported';
const usable=d=>d.state==='ready'||d.state==='delayed';
function unmount(){const s=live;live=null;if(!s)return;s.cleanup.reverse().forEach(f=>{try{f();}catch{}});s.root.remove();}
async function editionRows(s,notify,{desks=s.ctx.manifest.desks.filter(usable),sourceIds=null,active=()=>s===live}={}){
 const seen=new Set(),rows=[],checks=new Map();let next=0,ok=0;
 const worker=async()=>{while(next<desks.length&&active()){const desk=desks[next++];
  try{const ed=await s.ctx.loadDesk(desk.id);if(!active())return;
   for(const [id,when] of Object.entries(ed.sources||{})){if(Number.isFinite(when))checks.set(id,Math.max(checks.get(id)||0,when));}
   for(const v of Object.values(ed.stories||{})){if(!Array.isArray(v))continue;const [id,title,raw,date,pic]=v,pub=s.ctx.publishers[id],url=pub&&safe(raw,pub.hosts);if(!url||seen.has(url)||typeof title!=='string'||(sourceIds&&!sourceIds.has(id)))continue;seen.add(url);rows.push({id,title,url,date:Number(date)||0,pub,photo:pic&&safe(pic,pub.images)});}ok++;
  }catch{}if(active())notify?.(ok,desks.length);
 }};
 await Promise.all([worker(),worker(),worker()]);return {rows:rows.sort((a,b)=>b.date-a.date),checks,ok,total:desks.length};
}
function story(p,r){const x=add(p,'article',null,'hm-story'),a=add(x,'a');a.href=r.url;a.rel='noopener noreferrer';a.target='_blank';add(a,'strong',r.title);add(x,'small',r.pub.name+' · '+stamp(r.date));}
function pager(p,rows,fn,empty){let index=0;const list=add(p,'div',null,'hm-results'),nav=add(p,'nav',null,'hm-pager');nav.setAttribute('aria-label','Result pages');
 const show=()=>{list.replaceChildren();nav.replaceChildren();if(!rows.length){add(list,'p',empty);return;}rows.slice(index,index+12).forEach(r=>fn(list,r));if(rows.length>12){btn(nav,'Previous',()=>{index-=12;show();}).disabled=!index;add(nav,'span',(index+1)+'–'+Math.min(rows.length,index+12)+' of '+rows.length);btn(nav,'Next',()=>{index+=12;show();}).disabled=index+12>=rows.length;}};show();}
async function newsroom(s,id){
 const {root,ctx}=s;const intros={'keyword-watch':'Follow words across the published editions. Your choices stay in this browser.','source-health':'What reached the hosted editions, and when. No publisher is contacted by this desk.','source-studio':'Browse the hosted source catalog. Editing sources and running import diagnostics are available in the desktop Source Studio.'};add(root,'p',intros[id],'hm-intro');
 if(id==='source-studio'){const rows=Object.values(ctx.publishers).filter(p=>p&&p.name).sort((a,b)=>a.name.localeCompare(b.name));const field=add(root,'input');field.type='search';field.placeholder='Find a publisher';field.setAttribute('aria-label','Find a publisher');const out=add(root,'div');const draw=()=>{out.replaceChildren();pager(out,rows.filter(p=>p.name.toLowerCase().includes(field.value.trim().toLowerCase())),(l,p)=>{const x=add(l,'article',null,'hm-story');const site=safe(p.site,p.hosts);const label=add(x,site?'a':'strong',p.name);if(site){label.href=site;label.target='_blank';label.rel='noopener noreferrer';}add(x,'small',[p.language,p.family].filter(Boolean).join(' · '));},'No matching publisher.');};field.oninput=draw;draw();return;}
 if(id==='source-health' && document.querySelector('meta[name="monsterra-version"]')){const a=add(root,'a','About this reader','hm-link');a.href='about.html';const text=add(root,'a','Text-only reader (no JavaScript)','hm-link');text.href='text/';add(root,'a','Light','hm-link').href='light/';add(root,'a','Offline','hm-link').href='offline/';}
 if(id==='source-health'){const ul=add(root,'div',null,'hm-health');for(const d of ctx.manifest.desks.filter(d=>d.state!=='module')){const x=add(ul,'div');const label=add(x,'a',d.label,'hm-link');label.href='#'+d.id;
    add(x,'small',(d.freshness || d.state)+' · '+stamp(d.checked));
    if(Number.isInteger(d.freshSourceCount))add(x,'small',d.freshSourceCount+' checked · '+d.carriedSourceCount+' carried · '+(d.missingSources||[]).length+' missing');
    if(d.contentChangeObservedAt)add(x,'small','Change observed '+stamp(d.contentChangeObservedAt));}}
 let query=null,out,status=add(root,'p','Reading the published desk index…','hm-status');status.role='status';
 if(id==='keyword-watch'){const form=add(root,'form'),field=add(form,'input');field.type='search';field.placeholder='e.g. strike, water, climate';field.maxLength=160;field.setAttribute('aria-label','Watch terms, separated by commas');field.value=store('monsterra.keywordWatch.term')||'Palestine';const b=add(form,'button','Watch');b.type='submit';query=field;form.onsubmit=e=>{e.preventDefault();store('monsterra.keywordWatch.term',field.value.slice(0,160));if(s.data)draw();};}
 out=add(root,'div');const data=await editionRows(s,(ok,total)=>{status.textContent='Reading available desks: '+ok+' of '+total;});if(s!==live)return;s.data=data;draw();
 function draw(){const {rows,checks,ok,total}=s.data;out.replaceChildren();let found;
 if(id==='source-health'){const counts=new Map();for(const r of rows)counts.set(r.id,(counts.get(r.id)||0)+1);const entries=Object.entries(ctx.publishers).sort((a,b)=>a[1].name.localeCompare(b[1].name));status.textContent=ok+' of '+total+' available desk editions read. Counts are unique published stories, not online/offline tests.';pager(out,entries,(p,[sid,pub])=>{const x=add(p,'article',null,'hm-story');add(x,'strong',pub.name);add(x,'small',(counts.get(sid)||0)+' stories · last collection '+stamp(checks.get(sid)));},'No source records.');return;}
 const terms=query.value.toLowerCase().split(/[,|]/).map(t=>t.trim()).filter(Boolean).slice(0,8);found=terms.length?rows.filter(r=>terms.some(t=>r.title.toLowerCase().includes(t))):[];
 status.textContent=found.length+' matching stories · '+ok+' of '+total+' available desks read';pager(out,found,story,ok?'No matching stories in the published editions.':'The desk editions could not be loaded.');}
}
// Image River has its own deliberately bounded renderer. No photo requests
// happen until this screen is entered and the active privacy policy permits it.
// A feed's image URL is a candidate, not evidence of a visible picture.
// Curated local photographs, stored as small same-origin WebP thumbnails.
// Source dates and credits are archival; these are NOT current news pictures.
const RIVER_ARCHIVE=Object.freeze([{"id":"warty-octopus","file":"warty-octopus.webp","channel":"Earth / Ocean","title":"Warty octopus","date":"2019 expedition","credit":"Image courtesy of NOAA Office of Ocean Exploration and Research, Windows to the Deep 2019","url":"https://oceanexplorer.noaa.gov/multimedia/okeanos-explorations-ex1903-dailyupdates-july1-media-octopus/"},{"id":"aurora-lake-michigan","file":"aurora-lake-michigan.webp","channel":"Space / Science","title":"Aurora above Lake Michigan","date":"October 24, 2024","credit":"NASA astronaut Don Pettit","url":"https://images.nasa.gov/details/iss072e097446"},{"id":"iss-green-chile","file":"iss-green-chile.webp","channel":"Archive / Wonder","title":"Hatch green chile plants in orbit","date":"September 30, 2021","credit":"NASA Johnson Space Center","url":"https://images.nasa.gov/details/iss065e434036"},{"id":"kelantan-river","file":"kelantan-river.webp","channel":"Earth / Ocean","title":"Kelantan River and South China Sea","date":"October 2, 2025","credit":"NASA Johnson Space Center","url":"https://images.nasa.gov/details/iss073e0818426"},{"id":"deep-coral","file":"deep-coral.webp","channel":"Earth / Ocean","title":"Deep-sea coral reef","date":"2019 expedition","credit":"Image courtesy of NOAA Ocean Exploration, 2019 Southeastern U.S. Deep-sea Exploration","url":"https://oceanexplorer.noaa.gov/multimedia/okeanos-explorations-ex2102-features-photolog-media-coral/"},{"id":"apollo8-lunar-surface","file":"apollo8-lunar-surface.webp","channel":"Space / Science","title":"Moon’s terrain from Apollo 8","date":"December 1968","credit":"NASA Johnson Space Center","url":"https://images.nasa.gov/details/as08-17-2744"},{"id":"glass-sponge","file":"glass-sponge.webp","channel":"Archive / Wonder","title":"Sponges, corals and crinoids","date":"2022 expedition","credit":"Image courtesy of NOAA Ocean Exploration, 2022 ROV and Mapping Shakedown","url":"https://oceanexplorer.noaa.gov/multimedia/okeanos-explorations-ex2201-gallery-media-biodiversity/"},{"id":"mono-lake","file":"mono-lake.webp","channel":"Earth / Ocean","title":"Mono Lake and Sierra Nevada","date":"April 1994","credit":"NASA Johnson Space Center","url":"https://images.nasa.gov/details/sts059-154-160"},{"id":"apollo17-lunar-rock","file":"apollo17-lunar-rock.webp","channel":"Archive / Wonder","title":"Apollo 17 lunar rock sample","date":"January 1973","credit":"NASA Image and Video Library","url":"https://images.nasa.gov/details/S73-15713"},{"id":"artemis-earthrise","file":"artemis-earthrise.webp","channel":"Space / Science","title":"Artemis II crescent Earthrise","date":"April 6, 2026","credit":"NASA Johnson Space Center","url":"https://images.nasa.gov/details/art002e009280b"},{"id":"coral-and-jelly","file":"coral-and-jelly.webp","channel":"Archive / Wonder","title":"Coral, jellyfish and brittle stars","date":"2025 expedition","credit":"NOAA Ocean Exploration, 2025 Beyond the Blue","url":"https://oceanexplorer.noaa.gov/multimedia/coral-and-jellyfish/"},{"id":"amazon-rio-negro","file":"amazon-rio-negro.webp","channel":"Earth / Ocean","title":"Rio Negro in Amazonia","date":"September 2, 2006","credit":"NASA Johnson Space Center","url":"https://images.nasa.gov/details/iss013e74843"},{"id":"iss-radishes","file":"iss-radishes.webp","channel":"Archive / Wonder","title":"Radishes growing in orbit","date":"December 20, 2020","credit":"NASA Johnson Space Center","url":"https://images.nasa.gov/details/iss064e013129"},{"id":"tambora-caldera","file":"tambora-caldera.webp","channel":"Earth / Ocean","title":"Tambora Caldera on Sumbawa","date":"September–October 1988","credit":"NASA Johnson Space Center","url":"https://images.nasa.gov/details/s26-38-056"}]);
function imageRiver(s){
 const {root,ctx}=s;
 const groups=(ctx.manifest.desks.find(d=>d.id==='image-river')?.lanes||[]).map(l=>({name:l.lane,ids:new Set((l.sources||[]).map(x=>typeof x==='string'?x:x.id))}));
 const wanted=new Set(groups.flatMap(g=>[...g.ids]));
 const archiveData={rows:RIVER_ARCHIVE.map(r=>({...r,archive:true,photo:new URL('../assets/river-archive/'+r.file,base).href,pub:{name:r.credit}}))};
 const selectedDesks=ctx.manifest.desks.filter(d=>usable(d)&&d.lanes?.some(l=>(l.sources||[]).some(x=>wanted.has(typeof x==='string'?x:x.id))));
 const enabled=()=>window.MonsterraPrivacy?.isStealth?.()===false&&document.body.dataset.imageAssist!=='off';
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
 add(root,'p','Dated photographs of nature and science, with original source links. Current news photos are a separate view.','hm-intro');
 const controls=add(root,'div',null,'hm-river-controls');
 const viewLabel=add(controls,'label','View '),view=add(viewLabel,'select');view.setAttribute('aria-label','Image River view');
 for(const [value,text] of [['archive','Curated visual archive'],['river','Current publisher photos'],['classic','Classic news photo grid']]){const o=add(view,'option',text);o.value=value;}
 const channelLabel=add(controls,'label','Channel '),channel=add(channelLabel,'select');channel.setAttribute('aria-label','Image River channel');
 const all=add(channel,'option','All curated channels');all.value='all';
 groups.forEach((g,i)=>{const o=add(channel,'option',g.name);o.value=String(i);});
 const prev=btn(controls,'Previous',()=>step(-1)),play=btn(controls,'Play river',()=>{playing=!playing;updatePlay();arm();}),next=btn(controls,'Next',()=>step(1));
 const status=add(root,'p','Reading the curated desk packets…','hm-status');status.role='status';
 const notice=add(root,'p','','hm-river-notice');notice.hidden=true;
 const counts=add(root,'p','','hm-river-counts');
 const frame=add(root,'div',null,'hm-river-stage');frame.setAttribute('aria-label','Image River photographs');
 let data=null,mode='archive',choice='all',rows=[],index=0,dataToken=0,drawToken=0,timer=null,playing=false,lastDirection=1,loading=false;
 const pending=new Set(),failed=new Set(),dataCache=new Map();
 const active=()=>s===live;
 function stopTimer(){if(timer!==null){clearTimeout(timer);timer=null;}}
 function updatePlay(){play.textContent=playing?'Pause river':'Play river';play.setAttribute('aria-pressed',String(playing));}
 function canDraw(){return active()&&enabled()&&!document.hidden;}
 function updateButtons(){const ok=canDraw()&&rows.length>0;prev.disabled=!ok||(mode==='classic'?index===0:rows.length<2);next.disabled=!ok||(mode==='classic'?index+12>=rows.length:rows.length<2);play.disabled=!ok||mode==='classic';channelLabel.hidden=mode==='classic';}
 function clearPhotos(){frame.querySelectorAll('img').forEach(i=>i.removeAttribute('src'));frame.replaceChildren();}
 function clearFrame({preserve=false}={}){drawToken++;stopTimer();for(const cancel of [...pending])cancel();if(!preserve)clearPhotos();loading=false;}
 function addImageCard(img,r,parent){if(!canDraw()){img.removeAttribute('src');return false;}const article=add(parent,'article',null,'hm-river-photo');const a=add(article,'a');a.href=r.url;a.rel='noopener noreferrer';a.target='_blank';img.alt=r.title;a.append(img);const caption=add(article,'div',null,'hm-river-caption');add(caption,'small',r.archive?'Curated visual archive · '+r.date+' · '+r.credit:r.pub.name+' · '+stamp(r.date));const title=add(caption,'a',r.title);title.href=r.url;title.rel='noopener noreferrer';title.target='_blank';return true;}
 // One request in focus view and at most one at a time in classic view.
 // Never insert a blank/broken image into the visible gallery.
 function decoded(r,token){
  return new Promise(resolve=>{
   if(!canDraw()||token!==drawToken||!r.photo||failed.has(r.photo)){resolve(null);return;}
   const img=el('img');img.referrerPolicy='no-referrer';img.decoding='async';let finished=false,timeout;
   function settle(ok){
    if(finished)return;finished=true;clearTimeout(timeout);pending.delete(cancel);img.onload=null;img.onerror=null;
    const valid=ok&&img.naturalWidth>0&&canDraw()&&token===drawToken;
    if(!valid)img.removeAttribute('src');resolve(valid?img:null);
   }
   function cancel(){settle(false);}
   function fail(){if(token===drawToken&&canDraw())failed.add(r.photo);settle(false);}
   pending.add(cancel);timeout=setTimeout(fail,6500);
   img.onload=()=>{if(typeof img.decode==='function')img.decode().then(()=>settle(true),fail);else settle(true);};
   img.onerror=fail;
   if(!canDraw()||token!==drawToken){cancel();return;}img.src=r.photo;
  });
 }
 function sourceBalanced(input){
  const buckets=new Map();
  for(const r of input){if(!r.photo)continue;const a=buckets.get(r.id)||[];a.push(r);buckets.set(r.id,a);}
  const queues=[...buckets.values()],seen=new Set(),out=[];let i=0;
  for(let remaining=true;remaining;i++){remaining=false;for(const q of queues){const r=q[i];if(r){remaining=true;if(!seen.has(r.photo)){seen.add(r.photo);out.push(r);}}}}
  return out;
 }
 function currentRows(){
  if(!data)return [];
  if(mode==='archive')return data.rows.filter(r=>choice==='all'||r.channel===groups[Number(choice)]?.name);
  const known=mode==='river'?(choice==='all'?wanted:groups[Number(choice)]?.ids||new Set()):null;
  const rs=data.rows.filter(r=>r.photo&&(!known||known.has(r.id)));
  if(mode==='river')return sourceBalanced(rs);const seen=new Set();return rs.filter(r=>{if(seen.has(r.photo))return false;seen.add(r.photo);return true;});
 }
 function describe(){
  if(mode==='archive'){counts.textContent='Archive photographs: '+groups.map(g=>g.name+': '+archiveData.rows.filter(r=>r.channel===g.name).length).join(' · ');return;}
  if(mode==='river'){
   counts.textContent=groups.map(g=>g.name+': '+(data?.rows.filter(r=>r.photo&&g.ids.has(r.id)).length||0)+' photo references').join(' · ');
  }else counts.textContent='Classic view combines current news desks, rather than the curated nature and science channels.';
 }
 function arm(){
  stopTimer();if(!playing||loading||!canDraw()||mode==='classic'||rows.length<2)return;
  timer=setTimeout(()=>{timer=null;if(canDraw()&&playing)step(1);},reduce.matches?12000:8500);
 }
 async function draw(preserve=false){
  preserve=preserve&&mode!=='classic'&&canDraw();const held=preserve&&!!frame.querySelector('img');
  clearFrame({preserve});const token=drawToken;
  frame.classList.toggle('hm-river-grid',mode==='classic');updateButtons();describe();
  if(!enabled()){playing=false;updatePlay();status.textContent='All Image River photos are disabled. Turn off Stealth and turn Images on to view the river.';return;}
  if(document.hidden){status.textContent='Image River is resting while this tab is hidden.';return;}
  if(!data){status.textContent='Reading published desk packets…';return;}
  if(!rows.length){if(mode==='river'){return useArchive('No current photo references in this channel. The dated visual archive is shown instead.');}status.textContent='No photographs are available in this selection.';return;}
  loading=true;updateButtons();
  if(mode==='classic'){
   const start=index,stop=Math.min(index+12,rows.length);let rendered=0;
   status.textContent='Checking photo references '+(start+1)+'–'+stop+' of '+rows.length+'…';
   for(let j=start;j<stop;j++){
    const img=await decoded(rows[j],token);
    if(!canDraw()||token!==drawToken){img?.removeAttribute('src');return;}
    if(img&&addImageCard(img,rows[j],frame)){rendered++;status.textContent=rendered+' decoded photos · references '+(start+1)+'–'+stop+' of '+rows.length;}
   }
   status.textContent=rendered+' decoded photos · references '+(start+1)+'–'+stop+' of '+rows.length+(rendered?'':' · none loaded; try Next.');
  }else{
   let rendered=false,tries=0;const max=Math.min(rows.length,5);
   while(tries<max){
    const at=index,r=rows[at];status.textContent='Checking photograph '+(at+1)+' of '+rows.length+'…';
    const img=await decoded(r,token);
    if(!canDraw()||token!==drawToken){img?.removeAttribute('src');return;}
    if(img){clearPhotos();if(addImageCard(img,r,frame)){
     status.textContent=r.archive?'Archived photograph '+(at+1)+' of '+rows.length+' · '+r.date:'Photograph '+(at+1)+' of '+rows.length+' candidate references · '+r.pub.name;rendered=true;break;
    }}
    tries++;index=(index+lastDirection+rows.length)%rows.length;
   }
   if(!rendered){if(mode==='river'){return useArchive('None of the current photo references checked could be decoded. The dated visual archive is shown instead.');}status.textContent='No new photo decoded in this bounded attempt.'+(held?' Still showing the last successful photograph.':'')+' Try Next, Previous, or another channel.';playing=false;updatePlay();}
  }
  loading=false;updateButtons();arm();
 }
 function step(delta){
  if(!rows.length||!canDraw())return;lastDirection=delta;
  index=mode==='classic'?Math.min(Math.max(0,index+12*delta),Math.floor((rows.length-1)/12)*12):(index+delta+rows.length)%rows.length;
  void draw(true);
 }
 function showSelection(){rows=currentRows();index=0;lastDirection=1;void draw();}
 function useArchive(reason){view.value='archive';void switchMode(reason);}
 async function switchMode(reason=''){
  notice.textContent=reason;notice.hidden=!reason;mode=view.value;choice=channel.value;data=null;rows=[];index=0;playing=false;updatePlay();clearFrame();describe();updateButtons();
  const token=++dataToken;
  if(mode==='archive'){data=archiveData;showSelection();return;}
  if(dataCache.has(mode)){data=dataCache.get(mode);showSelection();return;}
  const key=mode,opts=mode==='river'?{desks:selectedDesks,sourceIds:wanted}:{};
  status.textContent='Reading '+(mode==='river'?'curated desk packets':'all available desk packets')+'…';
  const result=await editionRows(s,(ok,total)=>{if(token===dataToken)status.textContent='Read '+ok+' of '+total+' desk packets…';},{...opts,active:()=>active()&&token===dataToken});
  if(!active()||token!==dataToken)return;
  dataCache.set(key,result);data=result;showSelection();
 }
 view.onchange=()=>{void switchMode();};
 channel.onchange=()=>{choice=channel.value;showSelection();};
 let previousAllowed=enabled();
 function privacyChanged(){const allowed=enabled();if(previousAllowed===allowed)return;previousAllowed=allowed;playing=false;updatePlay();void draw();}
 const observer=new MutationObserver(privacyChanged);observer.observe(document.body,{attributes:true,attributeFilter:['data-image-assist']});
 function visibilityChanged(){if(document.hidden){clearFrame();playing=false;updatePlay();updateButtons();status.textContent='Image River is resting while this tab is hidden.';}else void draw();}
 window.addEventListener('monsterra:stealth',privacyChanged);
 document.addEventListener('visibilitychange',visibilityChanged);
 s.cleanup.push(()=>{dataToken++;clearFrame();observer.disconnect();window.removeEventListener('monsterra:stealth',privacyChanged);document.removeEventListener('visibilitychange',visibilityChanged);});
 updatePlay();void switchMode();
}
function scoped(s){const tos=new Set(),ints=new Set(),rafs=new Set();const sc={matchMedia:q=>window.matchMedia(q),get localStorage(){return window.localStorage;},setTimeout:(fn,ms)=>{const h=setTimeout(()=>{tos.delete(h);if(s===live)fn();},ms);tos.add(h);return h;},clearTimeout:h=>{clearTimeout(h);tos.delete(h);},setInterval:(fn,ms)=>{const h=setInterval(()=>{if(s===live&&!document.hidden)fn();},ms);ints.add(h);return h;},clearInterval:h=>{clearInterval(h);ints.delete(h);},requestAnimationFrame:fn=>{const h=requestAnimationFrame(t=>{rafs.delete(h);if(s===live)fn(t);});rafs.add(h);return h;}};s.cleanup.push(()=>{tos.forEach(clearTimeout);ints.forEach(clearInterval);rafs.forEach(cancelAnimationFrame);tos.clear();ints.clear();rafs.clear();});return sc;}
async function game(s,id){const sc=scoped(s);let mod;sc.MONSTERRA={registerModule:m=>{mod=m;}};const {default:install}=await import(new URL(id+'.js',base));if(s!==live)return;install(sc);s.cleanup.push(()=>mod.destroy?.());const feeds=mod.createFeedSet().feeds;const grid=add(s.root,'div',null,'hm-games');const status=add(s.root,'p','','hm-status');status.role='status';const gameCtx={motionForLane:()=>null,applyLaneWarningState:()=>{},selectedSetId:()=>id,showWhisper:t=>{if(s===live)status.textContent=t;}};
 for(const f of feeds){const lane=add(grid,'section',null,'feed-lane hm-game');lane.setAttribute('aria-label',f.lane);lane.style.setProperty('--lane-accent',f.accent);add(lane,'div',null,'feed-track');mod.render(lane,f,gameCtx);}
 if(id==='lucky-lane'){luckyNews(s,grid).catch(()=>{});const key=e=>{if(!e.defaultPrevented&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&s===live&&s.root.contains(document.activeElement)&&!document.activeElement.closest('input,select,textarea'))mod.handleKey?.(e,gameCtx);};window.addEventListener('keydown',key);s.cleanup.push(()=>window.removeEventListener('keydown',key));}
}
async function luckyNews(s,grid){
 const lanes=s.ctx.manifest.desks.find(d=>d.id==='lucky-lane')?.lanes||[];
 const news=lanes.filter(l=>!l.moduleId&&l.sources?.length);
 if(!news.length)return;
 const panels=news.map((l,i)=>{const side=el('section',null,'hm-side');side.setAttribute('aria-label',l.lane);add(side,'h3',l.lane);add(side,'p','Loading published stories…');if(!i)grid.prepend(side);else grid.append(side);return side;});
 const data=await editionRows(s);if(s!==live)return;
 news.forEach((l,i)=>{const p=panels[i];p.querySelector('p')?.remove();const ids=new Set(l.sources.map(x=>typeof x==='string'?x:x.id));const rows=data.rows.filter(r=>ids.has(r.id)).slice(0,6);rows.forEach(r=>story(p,r));if(!rows.length)add(p,'p','No matching published stories in this lane.');});
}
function mount(id,container,ctx={}){unmount();if(!Object.hasOwn(names,id)||!container)return false;const root=add(container,'section',null,'hm-desk');root.dataset.module=id;const s=live={root,ctx,cleanup:[]};add(root,'h2',names[id]);let task;
 if(id==='little-greenhouse'){add(root,'p','Plant seeds, water the windowsill, and keep a garden journal. Garden progress is saved only in this browser.');const a=add(root,'a','Enter Little Greenhouse','hm-link');a.href=new URL('little-greenhouse/index.html',base).href;}
 else if(id==='reddit-desk'){add(root,'p','The original Reddit Desk reads live communities in desktop Monsterra. This hosted edition does not connect your browser to Reddit or a public feed proxy.');}
 else if(id==='lucky-lane'||id==='epiphyte-arcade'){if(id==='lucky-lane')add(root,'p','A local toy cabinet. The seeds are free play counters, with no money, purchases, or prizes.');task=game(s,id);}
 else if(id==='image-river')imageRiver(s);
 else task=newsroom(s,id);if(task)task.catch(()=>{if(s===live)add(root,'p','This desk could not be opened. Switch desks and try again.');});return true;}
window.MonsterraModules=Object.freeze({handles:id=>Object.hasOwn(names,id),mount,unmount});
})();