/* Reader Studio: local-only preferences, lazy edition-matched metadata. */
'use strict';
const fieldReader=(()=>{
 const get=s=>document.getElementById(s), root=document.documentElement, KEY='monsterra.reader-studio.1';
 const palettes=[
   ['fern','Fern Press','Field paper, fern ink and a single vermilion rule.','F1'],
   ['night','Tidepool','Moonlit navy with periwinkle type and sea-glass marks.','N2'],
   ['dark','Coal Print','Black paper, white type, acid-lime registration.','D3'],
   ['rainbow','Full Rainbow','Six Pride colors across the whole reader, with contrasting ink on each story.','R4'],
   ['original','Original Canopy','The original burgundy-to-teal canopy, kept intact.','O5']
 ];
 let prefs={};try{prefs=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
 if(!prefs||typeof prefs!=='object'||Array.isArray(prefs))prefs={};
 const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch{}};
 const seasonal=(date=new Date())=>date.getMonth()===5?'rainbow':'fern';
 // Gregorian Easter, local calendar date, Monday through Easter Sunday inclusive.
 function easterSeason(date=new Date()){
  const y=date.getFullYear(),a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),n=h+l-7*m+114;
  const day=Date.UTC(y,date.getMonth(),date.getDate()), end=Date.UTC(y,Math.floor(n/31)-1,n%31+1);
  return day<=end&&day>=end-6*86400000;
 }
 function apply(){
  root.dataset.readerSkin=palettes.some(x=>x[0]===prefs.skin)?prefs.skin:seasonal();
  root.dataset.paper=['plain','soft','stripe'].includes(prefs.paper)?prefs.paper:'soft';
  root.dataset.readerDensity=prefs.density==='brief'?'brief':'editions';
  root.dataset.readerLayout=['watch','wide','photos'].includes(prefs.layout)?prefs.layout:'read';
  root.dataset.readerView=root.dataset.readerLayout==='watch'?'watch':root.dataset.readerLayout==='photos'&&document.body?.dataset.stealth!=='on'?'photos':(root.dataset.readerLayout==='wide'&&root.dataset.readerView==='wide'?'wide':'read');
  root.dataset.easter=easterSeason()?'on':'off';
 }
 apply();
 function recheck(){const before=root.dataset.readerSkin,eggs=root.dataset.easter;apply();if(before!==root.dataset.readerSkin)window.dispatchEvent(new Event('resize'));if(eggs!==root.dataset.easter&&typeof startEmojiGarden==='function')startEmojiGarden()}
 function scheduleCalendar(){const now=new Date(),next=new Date(now);next.setHours(24,0,2,0);setTimeout(()=>{recheck();scheduleCalendar()},Math.max(1000,next-now))}
 scheduleCalendar();document.addEventListener('visibilitychange',()=>{if(!document.hidden)recheck()});
 const el=(t,s,c)=>{const n=document.createElement(t);if(s!==undefined)n.textContent=s;if(c)n.className=c;return n}, button=(text,fn,cl)=>{const b=el('button',text,cl);b.type='button';b.onclick=fn;return b};
 const instant=t=>new Date(t*1000).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
 const pathok=(v,p)=>{try{return approvedUrl(v,p.hosts,1810)}catch{return false}};
 const ext=(text,url)=>{const a=el('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a};
 const pCopy=txt=>el('p',txt,'field-description');
 const empty=txt=>el('p',txt,'field-empty');
 let fromIndex=false,fromRoom=false;let panelSeq=0, prevPaused=false, dataset=null, metadata={}, token='', gen=0,coveragePromise=null, currentSignal=null;
 const objs=new WeakMap(); const themeLabel=()=>palettes.find(x=>x[0]===root.dataset.readerSkin)[1];
 function panel(k,t){
  const d=get('fieldDialog');++panelSeq;if(get('settings')?.open){fromRoom=true;get('settings').close()}const entry=get('fieldEntry'); if(entry?.open){fromIndex=true;entry.open=false;}
  if(!d.open){prevPaused=Boolean(state.paused);if(!prevPaused)setPaused(true,{announce:false});d.showModal()}
  get('fieldEyebrow').textContent=k;get('fieldTitle').textContent=t;const box=get('fieldBody');box.replaceChildren();box.scrollTop=0;
  return box
 }
 function studio(){const target=panel('Appearance / field tests','Choose your edition');
  target.append(pCopy('Five treatments for the same news. A skin you choose stays on this device until you switch back to the calendar.'));
  const auto=button('Use seasonal default · Full Rainbow in June, Fern Press otherwise',()=>{delete prefs.skin;apply();keep();window.dispatchEvent(new Event('resize'));studio();get('fieldSeason').focus()});auto.id='fieldSeason';auto.setAttribute('aria-pressed',String(!palettes.some(x=>x[0]===prefs.skin)));target.append(auto);
  const tray=el('div',undefined,'field-palettes');target.append(tray);
  for(const [id,name,description,code] of palettes){const b=button('',()=>{prefs.skin=id;apply();keep();window.dispatchEvent(new Event('resize'));studio();get('fieldBody').querySelector('[data-swatch][aria-pressed="true"]')?.focus()});b.dataset.swatch=id;b.setAttribute('aria-pressed',String(root.dataset.readerSkin===id));b.append(el('b',code,'field-code'),el('strong',name),el('small',description));tray.append(b)}
  const personal=el('a','Personal / Original 1.4 · full original interface','field-personal');personal.href='classic/';target.append(personal);
  const shades=el('div',undefined,'field-choices');
  target.append(el('h3','Paper tone'),shades);
  for(const [v,label] of [['plain','Plain'],['soft','Publisher ink'],['stripe','Alternating']]){
   const b=button(label,()=>{prefs.paper=v;apply();keep();for(const choice of shades.children)choice.setAttribute('aria-pressed',String(choice===b))});
   b.setAttribute('aria-pressed',String(root.dataset.paper===v));shades.append(b)
  }
  target.append(pCopy('For Fern, Tidepool and Coal. Rainbow and Original keep their own colours.'));
  target.append(el('h3','Story spacing'));const sizes=el('div',undefined,'field-choices');target.append(sizes);
  for(const [v,label] of [['editions','Edition · with leads'],['brief','Compact · headlines']]){const b=button(label,()=>{prefs.density=v;apply();keep();window.dispatchEvent(new Event('resize'));studio()});b.setAttribute('aria-pressed',String(root.dataset.readerDensity===v));sizes.append(b)}
  target.append(pCopy('Compact hides teaser lines. Stealth still suppresses publisher image requests. Layout is independent of color: choose Read, Watch, 4-up, or Images only from the masthead. Watch uses full-width photos; 4-up is an experimental World desk split on wide desktops.'));
 }
 const dateTag=t=>el('time',instant(t));
 function motion(d,l){const v=prefs.lanes?.[d+'|'+l]||{};return {rate:[.25,.5,.75,1,1.25,1.5,2].includes(v.rate)?v.rate:1,direction:v.direction===-1?-1:1,paused:v.paused===true}}
 function controls(host,m,d,l){
  const wrap=el('div',undefined,'field-pacing'), slide=el('input'),rates=[.25,.5,.75,1,1.25,1.5,2];
  const groupName=l+' pace';wrap.setAttribute('role','group');wrap.setAttribute('aria-label',groupName);
  const value=el('output'),rev=button('',()=>{m.field.direction*=-1;m.bufferHoldUntil=performance.now()+700;save()}),stop=button('',()=>{m.field.paused=!m.field.paused;save()},'field-stop');
  slide.type='range';slide.min=0;slide.max=6;slide.step=1;slide.value=rates.indexOf(m.field.rate);slide.setAttribute('aria-label','Speed for '+l);
  const desc=el('span','Speed','field-speed-label');slide.title='Lane speed';slide.oninput=()=>{m.field.rate=rates[+slide.value];save()};
  function save(){prefs.lanes??={};prefs.lanes[d+'|'+l]={...m.field};keep();m.velocity=0;m.smoothStep=0;draw()}
  function draw(){value.textContent=m.field.rate+'×';slide.setAttribute('aria-valuetext',m.field.rate+' times usual speed');rev.textContent=m.field.direction<0?'↑':'↓';rev.title='Reverse direction for '+l;rev.setAttribute('aria-label',rev.title);rev.setAttribute('aria-pressed',String(m.field.direction<0));stop.textContent='';stop.title=(m.field.paused?'Resume ':'Pause ')+l;stop.setAttribute('aria-label',stop.title);stop.setAttribute('aria-pressed',String(m.field.paused))}
  draw();wrap.append(stop,rev,desc,slide,value);host.append(wrap);
  wrap.onkeydown=e=>{if(e.key!=='Tab')e.stopPropagation()};wrap.onpointerdown=e=>e.stopPropagation()
 }
 function wideEligible(desk){return innerWidth>=1600&&desk==='world'}
 function chooseView(desk){return root.dataset.readerLayout==='photos'&&document.body?.dataset.stealth!=='on'?'photos':root.dataset.readerLayout==='watch'?'watch':root.dataset.readerLayout==='wide'&&wideEligible(desk)?'wide':'read'}
 function worldSplit(entry){
  const ids=entry?.lanes?.[2]?.sources||[];
  return new Set(ids.slice(Math.ceil(ids.length/2)));
 }
 function presentedSet(base){
  if(!base)return base;const view=chooseView(base.id);if(view==='photos'&&base.entry?.state!=='module')return {...base,feeds:base.feeds.map(f=>({...f,suppressSourceDividers:true}))};if(view!=='wide'||base.feeds.length!==3)return base;
  const other=worldSplit(base.entry),p=base.feeds[2],extract=(id)=>PUBLISHERS[id];
  const ids=base.entry.lanes[2].sources||[];
  return {...base,feeds:[base.feeds[0],base.feeds[1],
   {...p,sources:ids.filter(id=>!other.has(id)).map(extract)},
   {...p,lane:'Global Context II',accent:'#b691d1',sources:ids.filter(id=>other.has(id)).map(extract)}]};
 }
 function presentedLists(d,lists){
  if(chooseView(d.desk)==='photos')return lists.map(list=>list.filter(key=>Boolean(d.stories[key]?.[4])));if(chooseView(d.desk)!=='wide'||lists.length!==3)return lists;
  const other=worldSplit(deskEntry(d.desk)),ordered=lists[2];
  return [lists[0],lists[1],ordered.filter(k=>!other.has(d.stories[k][0])),ordered.filter(k=>other.has(d.stories[k][0]))];
 }
 function layoutSourceIds(entry,index){
  if(chooseView(entry.id)!=='wide'||entry.lanes.length!==3||index<2)return entry.lanes[index]?.sources||[];
  const other=worldSplit(entry);return (entry.lanes[2].sources||[]).filter(id=>other.has(id)===(index===3));
 }
 function syncLayout(desk,rerender=false){
  const desired=chooseView(desk),before=root.dataset.readerView,select=get('readerLayout');
  root.dataset.readerView=desired;
  if(before==='photos'&&desired==='read'&&document.body?.dataset.stealth==='on'&&typeof showWhisper==='function')showWhisper('Images-only needs publisher photos; showing Read in Stealth');
  if(select){select.querySelector('[value=wide]').disabled=!wideEligible(desk);select.querySelector('[value=photos]').disabled=document.body?.dataset.stealth==='on';select.value=desired;select.title=desired==='wide'?'Four-column experiment: World desk split into four source groups':desired==='watch'?'Watch: full-width story photographs':desired==='photos'?'Images only: approved publisher photographs; focus for story and source':root.dataset.readerLayout==='photos'?'Read while Images are off':'Read: illustrated story cards'}
  if(!rerender||before===desired||typeof currentEdition==='undefined'||!currentEdition)return;
  if(before==='wide'||desired==='wide'||before==='photos'||desired==='photos'){
   // Restore each surviving story anchor across the legitimate source partition.
   const saved=state.laneMotion.map((m,i)=>{
    const items=m.virtual?.items||[],t=m.track,top=t?.scrollTop||0,it=items.find(x=>x.story&&x.offset+x.height>top);
    return it?{index:i,key:it.story.key,ratio:Math.max(0,Math.min(1,(top-it.offset)/it.height))}:null
   }).filter(Boolean).sort((a,b)=>(b.index===state.activeLaneIndex)-(a.index===state.activeLaneIndex));
   renderLanes(getSelectedFeedSet());displayEdition(currentEdition,currentEntry,{manual:true,redraw:true});
   const done=new Set();
   for(const a of saved){for(let i=0;i<state.laneMotion.length;i++){const m=state.laneMotion[i],it=m.virtual?.items.find(x=>x.story?.key===a.key);if(!it||done.has(i))continue;done.add(i);m.position=Math.max(0,it.offset+a.ratio*it.height);applyAutonomousLanePosition(i);renderVirtualLane(i);break}}
  }else window.dispatchEvent(new Event('resize'));
 }
 function rowGeometry(story,track){
  if(!story)return {height:innerWidth<721?146:138,photoWidth:0};
  const w=track?.clientWidth||innerWidth,phone=innerWidth<721,watch=root.dataset.readerView==='watch';
  const available=story.hasRealImage&&!(state.imageFailureUntil.get(story.image)>Date.now());
  if(root.dataset.readerView==='photos'){if(!available)return {height:1,photoWidth:0};const ratio=state.photoAspects.get(story.image)||1.5;return {height:Math.ceil(Math.max(112,Math.min(phone?355:430,(w-6)/ratio)))+5,photoWidth:0}}
  const fs=phone?19:Math.max(17,Math.min(22,innerWidth*.0148)),m=metadata[story.key]||{},line=fs*1.13;
  const measure=width=>{
   const head=reservedTextLines(story.title,Math.max(120,w-31-width),'bold '+fs+'px Georgia',watch?3:phone?5:4);
   const desc=root.dataset.readerDensity!=='brief'&&m.first?Math.min(2,reservedTextLines(m.first,Math.max(120,w-35-width),'14px system-ui',2)):0;
   return (m.by?17:0)+Math.max(1,head)*line+(desc?desc*18+5:0);
  };
  if(watch){const h=Math.min(phone?215:300,Math.max(145,innerWidth*(phone?.51:.176)));return {height:Math.ceil(12+(available?h+8:0)+measure(0)+26+8),photoWidth:0}}
  if(!available)return {height:Math.ceil(12+measure(0)+26+8),photoWidth:0};
  // The text defines the card height; actual decoded aspect ratio supplies the
  // right-hand photograph width. Cap only the width needed to protect the copy.
  const ratio=state.photoAspects.get(story.image)||1.4,cap=Math.max(65,(w-22)*(phone?.39:.43));
  let body=Math.max(82,measure(0)+7),pw=0;
  for(let pass=0;pass<4;pass++){pw=Math.max(35,Math.floor(Math.min(cap,(body+10)*ratio)));body=Math.max(82,measure(pw+9)+7)}
  return {height:Math.ceil(12+body+26+8),photoWidth:pw};
 }
 function rowHeight(story,track){return rowGeometry(story,track).height}

 function card(n,story){objs.set(n,story);n.dataset.prism=String(story.prism??0);n.dataset.photoExpected=String(!!story.hasRealImage);const a=n.querySelector('.story');let draft=n.querySelector('.field-credit');
  if(!draft){draft=el('p','','field-credit');a.querySelector('.story-copy').prepend(draft);
   const see=button('Details',()=>detail(objs.get(n)),'field-inspect');see.title='Compare coverage, see source credit and translations';const copy=button('',async()=>{
    const s=objs.get(n);if(!s)return;
    const message=await Folio.copy(Folio.link(s.key,s.originalUrl));
    if(message)showWhisper('Story link copied')
   },'folio-copy');
   copy.title='Copy Monsterra story link';copy.setAttribute('aria-label',copy.title);
   copy.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 14l4-4m-6 0-3 3a4.25 4.25 0 0 0 6 6l3-3m2-2 3-3a4.25 4.25 0 0 0-6-6l-3 3"/></svg>';
   const preview=el('a','Preview','folio-preview');preview.href='#';preview.hidden=true;
   preview.rel='noopener noreferrer';preview.referrerPolicy='no-referrer';
   n.querySelector('.story-actions').append(preview,see,copy)}
  const meta=(metadata||{})[story.key]||{};const newsroom=story.sourceName||story.source||'Publisher';
  if(story.originalUrl&&story.key&&typeof Folio!=='undefined'&&location.protocol!=='file:'){
   const full=meta.readMode==='full',local=full||meta.readMode==='feed',action=({video:'Watch at source',audio:'Listen at source',gallery:'View photos at source',live:'Follow live at source'})[meta.readMode]||'Read original';
   n.dataset.localReader=local?'yes':'no';
   a.href=local?Folio.link(story.key,story.originalUrl):story.originalUrl;
   a.setAttribute('aria-label',(full?'Read full article in Monsterra':local?(meta.readVariant==='page'?'Read article in Monsterra':'Read publisher feed in Monsterra'):action)+' · '+story.title);
   a.title=full?'Read full publisher text in Monsterra':local?(meta.readVariant==='page'?'Read article in Monsterra':'Read publisher feed text in Monsterra'):action;
   const preview=n.querySelector('.folio-preview');
   if(preview){preview.hidden=false;preview.textContent=local?'Original':'Preview';preview.href=local?story.originalUrl:Folio.link(story.key,story.originalUrl);
     preview.title=local?'Read original publisher article':'Read the supplied feed excerpt in Monsterra';
     preview.setAttribute('aria-label',(local?'Read original':'Preview in Monsterra')+' · '+story.title)}

  }
  draft.textContent=meta.by?'By '+meta.by:'';draft.hidden=!meta.by;draft.title=meta.by?'Author credited in '+(meta.method||'publisher metadata'):'Publisher · no reporter byline supplied';
  const sum=a.querySelector('.summary');sum.textContent=meta.first||'';sum.title=meta.first?'Publisher excerpt · '+(meta.method||'feed'):'';
  inkCard(n,story);
  n.dataset.hasByline=meta.by?'true':'false'; n.dataset.hasExcerpt=sum.textContent?'true':'false'
 }
 const json=async(path)=>{const res=await fetch(path,{credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok)throw Error('not available');return res.json()};
 function edition(d){
  dataset=d;const ident=d.desk+':'+d.checked;if(ident===token)return;token=ident;metadata={};related={};coveragePromise=null;const g=++gen;
  root.dataset.section=({tech:'tech','science-health':'science',culture:'culture','wild-earth':'earth',business:'business'})[d.desk]||'press';
  remember(d);
  document.querySelectorAll('.story-card').forEach(n=>{const s=objs.get(n);if(s)card(n,s)});
  json('field/'+d.desk+'.json?t='+d.checked).then(x=>{if(g!==gen||x.checked!==d.checked)return;metadata=x.stories||{};related=x.related||{};document.querySelectorAll('.story-card').forEach(n=>{const s=objs.get(n);if(s)card(n,s)});window.dispatchEvent(new Event("resize"))}).catch(()=>{});
  if(!currentSignal||currentSignal.checked!==hostedManifest?.checked)json('field/signals.json?t='+d.checked).then(s=>{
   if(s.checked!==hostedManifest?.checked)return;currentSignal=s;const b=get('fieldSignal');get('fieldEntry')?.classList.toggle('has-wire',Boolean(s.reports?.length));b.hidden=!s.reports?.length;b.textContent='Wire · '+s.reports.length;b.title='Developing: '+s.reports.length+' outlets reporting on a related event';b.setAttribute('aria-label',b.title)
  }).catch(()=>{})
 }
 let coverageTime;
 function index(){
  const checked=hostedManifest?.checked;
  if(coveragePromise&&coverageTime===checked)return coveragePromise;
  coverageTime=checked;
  const task=json('field/coverage.json?t='+(checked||'')).then(x=>{
   if(x.checked!==checked||checked!==hostedManifest?.checked)throw Error('mismatched edition');
   return x
  }).catch(e=>{if(coveragePromise===task)coveragePromise=null;throw e});
  coveragePromise=task;return task
 }
 function rowList(place,rows,limit=24){const items=rows.slice(),list=el('ol',undefined,'field-list');let shown=0;place.append(list);
  function more(){
   const part=items.slice(shown,shown+limit);for(const r of part){const p=PUBLISHERS[r.s];if(!p||!pathok(r.u,p))continue;const li=el('li');const context=el('div',undefined,'field-meta');context.append(el('strong',p.name),dateTag(r.n));const link=storyLink(r);link.dir='auto';li.append(context,link);list.append(li)}shown+=part.length;next.hidden=shown>=items.length
  }
  const next=button('Show more results',more,'field-more');place.append(next);more()
 }
 function queryBox(place,placeholder){const q=el('input');q.type='search';q.placeholder=placeholder;q.setAttribute('aria-label',placeholder);q.autocomplete='off';place.append(q);return q}
 async function topics(name){
  const b=panel('Edition index / regional watch',name+' coverage'),seq=panelSeq;
  b.append(pCopy('Matching headlines from all published desks, newest first. Articles stay in their original languages.'));const waiting=empty('Opening this edition…');b.append(waiting);
  try{const x=await index();if(seq!==panelSeq)return;const rows=(x.topics[name]||[]).map(i=>x.rows[i]);waiting.remove();b.append(el('div',rows.length+' headlines · edition checked '+instant(x.checked),'field-count'));
   if(rows.length)rowList(b,rows);else b.append(empty('No matching headlines in this edition. This is not a statement about whether anything happened.'))
  }catch{if(seq===panelSeq)waiting.textContent='The regional index is unavailable for this edition.'}
 }
 function catalog(){
  const b=panel('Sourcebook / full catalog','Find a publication'),q=queryBox(b,'Search name, desk or language'),count=el('p','','field-count'),list=el('div',undefined,'field-publishers'),more=button('Show more publications',()=>{cap+=40;draw()});b.append(count,list,more);
  const mapping={};for(const e of hostedManifest?.desks||[])for(const l of e.lanes||[])for(const sid of l.sources||[]){mapping[sid]??=new Set();mapping[sid].add(e.label)}
  let cap=40;
  function draw(){const term=q.value.trim().toLowerCase(),all=Object.entries(PUBLISHERS).sort((a,b)=>a[1].name.localeCompare(b[1].name));const rows=all.filter(([k,p])=>[p.name,p.language,p.site,...(mapping[k]||[])].join(' ').toLowerCase().includes(term));list.replaceChildren();count.textContent=rows.length+' of '+all.length+' publications';
   for(const [k,p] of rows.slice(0,cap)){const article=el('article');if(pathok(p.site,p))article.append(ext(p.name+' ↗',p.site));else article.append(el('strong',p.name));const desks=[...(mapping[k]||[])].filter(x=>!/^all\b/i.test(x));article.append(el('small',[p.genre||'',p.language?.toUpperCase(),p.enabled===false?'Not in collection':'Configured feed',desks.slice(0,2).join(' / ')].filter(Boolean).join(' · ')));
    if(p.genre==='Opinion / commentary')article.append(el('small','An archive is available even when no post qualifies for this edition.'));list.append(article)}
   more.hidden=rows.length<=cap;if(!rows.length)list.append(empty('No matching publication.'))}
  q.oninput=()=>{cap=40;draw()};draw();q.focus()
 }
 async function detail(story){
  const b=panel('Story file / source and coverage',related[story.key]?'One story, '+(related[story.key].length+1)+' outlets':'Behind the headline'),seq=panelSeq,m=(metadata||{})[story.key]||{},pub=PUBLISHERS[story.sourceId]||{},base=el('section',undefined,'field-filehead');
  const ttl=el('h3',story.title);ttl.dir='auto';base.append(el('small',(pub.name||story.sourceName)+' · '+instant(+story.date/1000)),ttl);
  base.append(el('p',m.by?'By '+m.by:'No reporter byline supplied for this story.','field-byline'));
  if(m.first)base.append(el('blockquote',m.first),el('small','Publisher excerpt · '+(m.method||'publisher feed')));
  if(pathok(story.originalUrl,pub))base.append(storyLink({s:story.sourceId,n:+story.date/1000,u:story.originalUrl,t:story.title},'Open original ↗'));b.append(base);
  if(pathok(story.originalUrl,pub)){
   const url=Folio.link(story.key,story.originalUrl),actions=el('div',undefined,'folio-tools');
   const status=el('p','','field-count');status.setAttribute('role','status');
   const send=async share=>{status.textContent=await Folio.copy(url,share,story.title)};
   const room=el('a','My room →');room.href='room/';room.target='_blank';room.rel='noopener';
   actions.append(ext(m.readMode==='full'?'Full reader ↗':m.readMode==='feed'?(m.readVariant==='page'?'Read article ↗':'Read publisher feed ↗'):'Publisher preview ↗',url),button('Copy link',()=>send(false)),button('Share',()=>send(true)),button('＋ Reading room',()=>{
    try{status.textContent=Folio.add(story.key,story.originalUrl,story.title)}catch(e){status.textContent=e.message}
   }),room);
   base.append(actions,status)
  }
  if(state.imageAssist)base.append(button('Follow a topic',()=>followForm(story),'journal-action'));
  b.append(el('h3','Language & wording'));const lang=story.language||'en';
  if(lang==='en')b.append(pCopy('Original headline is in English.'));
  else if(m.translation){b.append(el('p',m.translation),pCopy('English headline supplied by '+(m.translationMethod||'the publisher')+'. The original stays above.'))}
  else {b.append(pCopy('Original language: '+lang.toUpperCase()+'. This feed supplied no paired English headline.'));if(pathok(story.originalUrl,pub)){const u=new URL('https://translate.google.com/');u.search=new URLSearchParams({sl:lang,tl:'en',text:story.title,op:'translate'});b.append(ext('Translate just this headline ↗',u.href),document.createTextNode(' · '),ext('Translate article ↗',translateUrlFor(story.originalUrl,lang)),pCopy('These open Google Translate only when selected. The original headline above is unchanged.'))}}
  b.append(pCopy(m.oldTitle?'Earlier headline, observed '+instant(m.observedAt)+': “'+m.oldTitle+'”. A wording change is not necessarily a correction.':'No earlier wording verified for this story. A different headline at another outlet is not a correction.'));
  const compare=el('section',undefined,'journal-compare');
  const wait=pCopy('Checking the edition for related reporting…');
  compare.append(el('h3','Compare coverage'),wait);
  if(related[story.key])base.after(compare);else b.append(compare);
  try{const x=await index();if(seq!==panelSeq)return;const pos=x.rows.findIndex(r=>r.s===story.sourceId&&r.u===story.originalUrl),members=(x.groups[pos]||[]).filter(i=>i!==pos);
   wait.textContent=members.length?'Similar headlines within 30 hours. Outlets may share wire reporting.':'No strong cross-outlet match in this edition. Nothing was paired on geography alone.';
   if(members.length)rowList(compare,members.map(i=>x.rows[i]))
  }catch{if(seq===panelSeq)wait.textContent='Comparison data unavailable for this edition.'}
 }
 function signal(){
  const b=panel('Wire desk / developing','Coverage signal');b.append(pCopy('At least three different publisher groups carried closely related, nonidentical headlines within the edition’s last 18 hours. Likely duplicates and shared credited wires are discounted. This measures attention, not truth or independent confirmation.'));
  if(currentSignal?.reports?.length){b.append(el('div','Edition checked '+instant(currentSignal.checked),'field-count'));rowList(b,currentSignal.reports)}else b.append(empty('No event meets the signal threshold in this edition.'))
 }

 // Reading journal. The current session stays in memory unless explicitly saved.
 let related={},shelf=[],ready=Promise.resolve(),dbPromise,storageError=false;
 const baseline=new Map(), seen=new Set(), toneCache=new Map(), openedHere=new Map();
 function storyLink(r,label=r.t){
  const a=ext(label,r.u);
  if(label===r.t&&/^[0-9a-f]{24}$/.test(r.key)&&r.local&&typeof Folio!=='undefined')a.href=Folio.link(r.key,r.u);
  function mark(e){
   if(e.defaultPrevented||!state.imageAssist||(e.type==='auxclick'&&e.button!==1))return;
   markStoryOpened(r.u);openedHere.set(r.u,r);
   if(openedHere.size>200)openedHere.delete(openedHere.keys().next().value);
  }
  a.addEventListener('click',mark);a.addEventListener('auxclick',mark);return a
 }
 const journalKey='monsterra.journal.enabled', colours=['rust','fern','iris','lake','gold','rose','pine','plum'];
 function tone(id){
  if(!toneCache.has(id)){
   let h=0;for(const ch of id)h=(Math.imul(31,h)+ch.charCodeAt(0))>>>0;
   toneCache.set(id,colours[h%colours.length])
  }
  return toneCache.get(id)
 }
 function inkCard(n,story){
  n.dataset.ink=tone(story.sourceId);
  n.dataset.shade=String((story.prism||0)%2);
  const more=n.querySelector('.field-inspect'), ids=related[story.key]||[];
  if(!more)return;
  more.classList.toggle('has-leaves',!!ids.length);
  if(ids.length){
   const leaves=el('span',undefined,'ink-leaves');leaves.setAttribute('aria-hidden','true');
   for(const id of [story.sourceId,...ids]){
    const leaf=el('i');leaf.dataset.ink=tone(id);leaves.append(leaf)
   }
   more.replaceChildren(leaves,document.createTextNode(' '+(ids.length+1)));
   more.title='Compare coverage · '+[story.sourceId,...ids].map(id=>PUBLISHERS[id]?.name).join(', ');
   more.setAttribute('aria-label',more.title)
  }else if(more.hasAttribute('aria-label')){
   more.removeAttribute('aria-label');more.textContent='Details';more.title='Story details'
  }
 }
 function enabled(){try{return localStorage.getItem(journalKey)==='yes'}catch{return false}}
 function database(){
  return dbPromise??=new Promise((resolve,reject)=>{
   const req=indexedDB.open('monsterra.journal',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('issues',{keyPath:'id'});
   req.onsuccess=()=>resolve(req.result);req.onerror=req.onblocked=()=>reject()
  })
 }
 async function transact(fn){
  const db=await database();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('issues','readwrite');
   tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject();
   fn(tx.objectStore('issues'))
  })
 }
 function trim(items){
  const counts=new Map();
  return items.sort((a,b)=>b.time-a.time).filter(x=>{
   const count=(counts.get(x.desk)||0)+1;counts.set(x.desk,count);
   return count<=8&&x.time>Date.now()/1000-7*86400
  }).slice(0,36)
 }
 function enqueue(fn){ready=ready.then(fn).catch(()=>{storageError=true});return ready}
 function remember(d){
  if(!state.imageAssist||!d?.stories)return;
  const id=d.desk+':'+d.checked;
  if(seen.has(id)&&shelf.some(x=>x.id===id))return;
  if(seen.size>=100)seen.clear();
  seen.add(id);
  const issue={id,desk:d.desk,time:d.checked,rows:[...new Set(d.lanes.flat())].map(k=>{
   const [s,t,u,n]=d.stories[k];return {s,t,u,n}
  })};
  enqueue(async()=>{
   if(enabled()){
    try{
     await transact(store=>{
      const req=store.getAll();
      req.onsuccess=()=>{
       if(!enabled())return;
       const all=req.result.filter(x=>x.id!==id);
       shelf=trim([issue,...all]);const keep=new Set(shelf.map(x=>x.id));
       for(const x of all)if(!keep.has(x.id))store.delete(x.id);
       if(keep.has(id))store.put(issue)
      }
     })
    }catch{storageError=true}
   }
   shelf=trim([issue,...shelf.filter(x=>x.id!==id)]);
   const last=shelf.find(x=>x.desk===d.desk&&x.time<issue.time);
   for(const [desk,previous] of baseline)if(!shelf.some(x=>x.id===previous.id))baseline.delete(desk);
   if(last&&!baseline.has(d.desk))baseline.set(d.desk,last)
  })
 }
 const phrase=t=>t.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 function matching(rows,query){
  const terms=phrase(query).split(' ').filter(Boolean);
  return rows.filter(r=>{
   const title=' '+phrase(r.t)+' ';
   return terms.every(term=>title.includes(' '+term+' '))
  })
 }
 function followForm(story){
  const b=panel('Reading journal','Follow a topic');
  b.append(pCopy(story.title),pCopy('Choose words to look for together in headlines across every desk. Matches appear under Following. Saved on this device.'));
  const q=queryBox(b,'e.g. Cuba healthcare');q.maxLength=64;
  const tray=el('div',undefined,'field-choices');b.append(tray);
  for(const word of [...new Set(phrase(story.title).split(' '))].filter(x=>x.length>3).slice(0,10)){
   const chip=button(word,()=>{const set=new Set(phrase(q.value).split(' ').filter(Boolean));set.has(word)?set.delete(word):set.add(word);q.value=[...set].join(' ').slice(0,64);q.oninput()});
   tray.append(chip)
  }
  const save=button('Follow',()=>{
   const term=phrase(q.value);if(term.length<2)return;
   if(tracks().length>=24&&!tracks().includes(term)){save.textContent='Unfollow a topic first (24 maximum)';return}
   prefs.tracks=[term,...tracks().filter(x=>x!==term)];keep();journal('Following',term)
  });
  b.append(save);
  q.oninput=()=>{save.disabled=phrase(q.value).length<2;for(const chip of tray.children)chip.setAttribute('aria-pressed',String(phrase(q.value).split(' ').includes(chip.textContent)))};
  q.onkeydown=e=>{if(e.key==='Enter')save.click()};q.oninput();q.focus()
 }
 function tracks(){return Array.isArray(prefs.tracks)?prefs.tracks.filter(x=>typeof x==='string'&&x.length<=64).slice(0,24):[]}
 async function journal(tab='Catch up',chosen=''){
  const b=panel('Monsterra  /  '+(deskEntry(dataset?.desk)?.label||'Index'),'Reading journal'),seq=panelSeq;
  const nav=el('div',undefined,'field-choices journal-tabs');b.append(nav);
  for(const name of ['Catch up','Following','History','Editions']){
   const t=button(name,()=>journal(name));t.setAttribute('aria-pressed',String(tab===name));nav.append(t)
  }
  await ready;if(seq!==panelSeq)return;
  if(!state.imageAssist){b.append(empty('Switch off Stealth to use the reading journal.'));return}
  const desk=dataset?.desk,older=baseline.get(desk),opened=new Set(state.openedStoryUrls);
  const current=dataset?Object.values(dataset.stories).map(([s,t,u,n])=>({s,t,u,n})).sort((a,b)=>b.n-a.n):[];
  const results=(rows,message)=>{
   rows=Array.from(new Map(rows.filter(r=>PUBLISHERS[r.s]&&pathok(r.u,PUBLISHERS[r.s])).map(r=>[r.u,r])).values());
   const q=queryBox(b,'Search headlines or publications'),out=el('div');b.append(out);
   function update(){
    const term=q.value.toLowerCase().trim(),filtered=rows.filter(r=>(r.t+' '+PUBLISHERS[r.s]?.name).toLowerCase().includes(term));
    out.replaceChildren();if(!filtered.length){out.append(empty(term?'No matches.':message));return}
    out.append(el('p',filtered.length+' headlines','field-count'));rowList(out,filtered)
   }
   q.oninput=update;update()
  };
  if(tab==='Following'){
   const list=tracks(),term=list.includes(chosen)?chosen:list[0];
   const tabs=el('div',undefined,'field-choices');b.append(tabs);
   for(const x of list){const chip=button(x,()=>journal(tab,x));chip.setAttribute('aria-pressed',String(x===term));tabs.append(chip)}
   b.append(button(term?'Follow another topic':'Follow a topic',()=>followForm({title:'Type a few words to track.'})));
   if(!term){b.append(empty('Pick a subject here or follow it from any story’s Details.'));return}
   b.append(button('Unfollow “'+term+'”',()=>{prefs.tracks=list.filter(x=>x!==term);keep();journal(tab)}));
   try{const x=await index();if(seq===panelSeq)results(matching(x.rows,term).sort((a,b)=>b.n-a.n),'No headlines with all these words in this edition.')}
   catch{if(seq===panelSeq)b.append(empty('This edition’s full index is unavailable.'))}
   return
  }
  if(tab==='History'){
   const byURL=new Map(openedHere);
   for(const r of [...current,...shelf.flatMap(x=>x.rows)])if(!byURL.has(r.u))byURL.set(r.u,r);
   const recent=[...opened].reverse().map(url=>byURL.get(url)).filter(Boolean);
   b.append(pCopy('Opened stories still in this desk or a kept edition, most recent first.'));
   if(recent.length)b.append(button('Clear read marks',()=>{clearLocalReadMarks();journal(tab)}));
   results(recent,'No opened stories found. Try Editions to find a headline you saw in passing.');return
  }
  const volumes=shelf.filter(x=>x.desk===desk);
  if(tab==='Editions'){
   b.append(pCopy((enabled()?'Saved on this device. ':'Kept in this tab until you close it. ')+'Browse up to eight editions per desk, 36 total, from the last seven days. Headlines and links only.'));
   b.append(button(enabled()?'Stop saving and erase editions':'Keep editions on this device',async()=>{
    const off=enabled();
    try{
     if(off)localStorage.removeItem(journalKey);else localStorage.setItem(journalKey,'yes');
     storageError=false;
     if(off){await enqueue(()=>transact(store=>store.clear()));shelf=[];seen.clear();baseline.clear();remember(dataset);await ready}
     else{seen.clear();remember(dataset);await ready}
    }catch{storageError=true}
    if(seq===panelSeq)journal(tab)
   }));
   if(storageError)b.append(empty('Local storage failed. Check browser permissions before relying on saved editions.'));
   const picker=el('div',undefined,'field-choices');b.append(picker);
   for(const v of volumes){
    const pick=button(instant(v.time),()=>journal(tab,v.id));pick.setAttribute('aria-pressed',String(v.id===(chosen||volumes[0].id)));picker.append(pick)
   }
   const vol=volumes.find(x=>x.id===chosen)||volumes[0];
   if(vol)results(vol.rows,'No reports in this edition.');else b.append(empty('No editions kept.'));return
  }
  const old=new Set(older?.rows.map(r=>r.u)),unread=current.filter(r=>!opened.has(r.u));
  const fresh=unread.filter(r=>!old.has(r.u));
  b.append(pCopy(older?'Unread arrivals since '+instant(older.time)+'.':'Unread on this desk, newest first. Keep editions to compare visits.'));
  if(!older&&!enabled())b.append(button('Choose editions to keep',()=>journal('Editions')));
  if(older)b.append(button(chosen?'Only new arrivals':'Include earlier unread stories',()=>journal(tab,chosen?'':'all')));
  results(older&&!chosen?fresh:unread,'You’re caught up on this desk.')
 }


 function init(){const layout=get('readerLayout');layout.onchange=()=>{prefs.layout=layout.value;root.dataset.readerLayout=prefs.layout;keep();syncLayout(state.selectedSetId,true)};
  window.addEventListener('resize',()=>syncLayout(state.selectedSetId,true));document.addEventListener('monsterra-desk',()=>syncLayout(state.selectedSetId,false));syncLayout(state.selectedSetId,false);
  window.addEventListener('monsterra:stealth',()=>setTimeout(()=>syncLayout(state.selectedSetId,true),0));
  window.addEventListener('monsterra:stealth',()=>{if(state.imageAssist)remember(dataset)});
  window.addEventListener('storage',e=>{
   if(e.key===journalKey||e.key===null){
    shelf=[];seen.clear();baseline.clear();
    if(get('fieldDialog').open&&get('fieldBody').querySelector('.journal-tabs'))get('fieldDialog').close();
    if(enabled())remember(dataset)
   }
   if(e.key===KEY||e.key===null){
    try{const next=JSON.parse(e.newValue||'{}');prefs.tracks=Array.isArray(next?.tracks)?next.tracks:[]}catch{}
   }
  });
  const d=get('fieldDialog');d.addEventListener('close',()=>{++panelSeq;if(!prevPaused)setPaused(false,{announce:false});if(fromRoom){fromRoom=false;fromIndex=false;get('options').focus()}else if(fromIndex){fromIndex=false;get('fieldEntry')?.querySelector('summary')?.focus()}else get('skinsOpen')?.focus()});
  get('deskShare').onclick=()=>{
   const id=dataset?.desk,entry=deskEntry(id);if(!entry||id!==state.selectedSetId){showWhisper('Choose a news desk first');return}
   const page=panel('Live desk',entry.label),url=new URL('/desk/'+id+'/',location.href).href,status=el('p','','field-count');
   status.setAttribute('role','status');
   const bar=el('div',undefined,'folio-tools');
   bar.append(button('Copy desk link',async()=>status.textContent=await Folio.copy(url)),button('Share',async()=>status.textContent=await Folio.copy(url,true,entry.label)),ext('Preview ↗',url));
   page.append(pCopy('Share the front page of this desk. The headlines change as new editions arrive.'),bar,status)
  };
  get('skinsOpen').onclick=studio;get('fieldJournal').onclick=()=>journal();get('fieldCatalog').onclick=catalog;get('fieldSignal').onclick=signal;
  const entry=get('fieldEntry');document.addEventListener('pointerdown',e=>{if(entry?.open&&!entry.contains(e.target))entry.open=false});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&entry?.open){entry.open=false;entry.querySelector('summary')?.focus();e.stopPropagation()}});const tucked=get('tucked');if(tucked){const rack=el('span',undefined,'field-tucked-regions');for(const name of ['Palestine','Sudan','Cuba']){const a=el('a',name);a.href='topics/'+name.toLowerCase()+'/';rack.append(a)}tucked.append(rack)}
 }
 document.addEventListener('DOMContentLoaded',init);
 return {seasonal,easterSeason,presentedSet,presentedLists,layoutSourceIds,syncLayout,motion,controls,rowGeometry,rowHeight,card,edition,studio,topics,catalog,detail,signal}
})();