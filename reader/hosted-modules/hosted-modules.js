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
async function editionRows(s,notify){
 const desks=s.ctx.manifest.desks.filter(usable), seen=new Set(),rows=[],checks=new Map();let next=0,ok=0;
 const worker=async()=>{while(next<desks.length&&s===live){const desk=desks[next++];
  try{const ed=await s.ctx.loadDesk(desk.id);if(s!==live)return;
   for(const [id,when] of Object.entries(ed.sources||{})){if(Number.isFinite(when))checks.set(id,Math.max(checks.get(id)||0,when));}
   for(const v of Object.values(ed.stories||{})){if(!Array.isArray(v))continue;const [id,title,raw,date,pic]=v,pub=s.ctx.publishers[id],url=pub&&safe(raw,pub.hosts);if(!url||seen.has(url)||typeof title!=='string')continue;seen.add(url);rows.push({id,title,url,date:Number(date)||0,pub,photo:pic&&safe(pic,pub.images)});}ok++;
  }catch{}if(s===live)notify?.(ok,desks.length);
 }};
 await Promise.all([worker(),worker(),worker()]);return {rows:rows.sort((a,b)=>b.date-a.date),checks,ok,total:desks.length};
}
function story(p,r,photo=false){const x=add(p,'article',null,'hm-story'),a=add(x,'a');a.href=r.url;a.rel='noopener noreferrer';a.target='_blank';if(photo&&r.photo){const img=add(a,'img');img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.alt='';img.src=r.photo;img.addEventListener('error',()=>img.remove(),{once:true});}add(a,'strong',r.title);add(x,'small',r.pub.name+' · '+stamp(r.date));}
function pager(p,rows,fn,empty){let index=0;const list=add(p,'div',null,'hm-results'),nav=add(p,'nav',null,'hm-pager');nav.setAttribute('aria-label','Result pages');
 const show=()=>{list.replaceChildren();nav.replaceChildren();if(!rows.length){add(list,'p',empty);return;}rows.slice(index,index+12).forEach(r=>fn(list,r));if(rows.length>12){btn(nav,'Previous',()=>{index-=12;show();}).disabled=!index;add(nav,'span',(index+1)+'–'+Math.min(rows.length,index+12)+' of '+rows.length);btn(nav,'Next',()=>{index+=12;show();}).disabled=index+12>=rows.length;}};show();}
async function newsroom(s,id){
 const {root,ctx}=s;const intros={'keyword-watch':'Follow words across the published editions. Your choices stay in this browser.','image-river':'Publisher photographs from the latest available desks. Select a picture to read its original story.','source-health':'What reached the hosted editions, and when. No publisher is contacted by this desk.','source-studio':'Browse the hosted source catalog. Editing sources and running import diagnostics are available in the desktop Source Studio.'};add(root,'p',intros[id],'hm-intro');
 if(id==='source-studio'){const rows=Object.values(ctx.publishers).filter(p=>p&&p.name).sort((a,b)=>a.name.localeCompare(b.name));const field=add(root,'input');field.type='search';field.placeholder='Find a publisher';field.setAttribute('aria-label','Find a publisher');const out=add(root,'div');const draw=()=>{out.replaceChildren();pager(out,rows.filter(p=>p.name.toLowerCase().includes(field.value.trim().toLowerCase())),(l,p)=>{const x=add(l,'article',null,'hm-story');const site=safe(p.site,p.hosts);const label=add(x,site?'a':'strong',p.name);if(site){label.href=site;label.target='_blank';label.rel='noopener noreferrer';}add(x,'small',[p.language,p.family].filter(Boolean).join(' · '));},'No matching publisher.');};field.oninput=draw;draw();return;}
 if(id==='source-health' && document.querySelector('meta[name="monsterra-version"]')){const a=add(root,'a','About this reader','hm-link');a.href='about.html';}
 if(id==='source-health'){const ul=add(root,'div',null,'hm-health');for(const d of ctx.manifest.desks.filter(d=>d.state!=='module')){const x=add(ul,'div');add(x,'strong',d.label);add(x,'small',d.state+' · '+stamp(d.checked));}}
 let query=null,out,status=add(root,'p','Reading the published desk index…','hm-status');status.role='status';
 if(id==='keyword-watch'){const form=add(root,'form'),field=add(form,'input');field.type='search';field.placeholder='e.g. strike, water, climate';field.maxLength=160;field.setAttribute('aria-label','Watch terms, separated by commas');field.value=store('monsterra.keywordWatch.term')||'Palestine';const b=add(form,'button','Watch');b.type='submit';query=field;form.onsubmit=e=>{e.preventDefault();store('monsterra.keywordWatch.term',field.value.slice(0,160));if(s.data)draw();};}
 out=add(root,'div');const data=await editionRows(s,(ok,total)=>{status.textContent='Reading available desks: '+ok+' of '+total;});if(s!==live)return;s.data=data;draw();
 function draw(){const {rows,checks,ok,total}=s.data;out.replaceChildren();let found;
 if(id==='source-health'){const counts=new Map();for(const r of rows)counts.set(r.id,(counts.get(r.id)||0)+1);const entries=Object.entries(ctx.publishers).sort((a,b)=>a[1].name.localeCompare(b[1].name));status.textContent=ok+' of '+total+' available desk editions read. Counts are unique published stories, not online/offline tests.';pager(out,entries,(p,[sid,pub])=>{const x=add(p,'article',null,'hm-story');add(x,'strong',pub.name);add(x,'small',(counts.get(sid)||0)+' stories · last collection '+stamp(checks.get(sid)));},'No source records.');return;}
 if(id==='keyword-watch'){const terms=query.value.toLowerCase().split(/[,|]/).map(t=>t.trim()).filter(Boolean).slice(0,8);found=terms.length?rows.filter(r=>terms.some(t=>r.title.toLowerCase().includes(t))):[];}else found=rows.filter(r=>r.photo);
 status.textContent=found.length+(id==='image-river'?' photo stories':' matching stories')+' · '+ok+' of '+total+' available desks read';pager(out,found,(p,r)=>story(p,r,id==='image-river'),ok?'No matching stories in the published editions.':'The desk editions could not be loaded.');}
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
 else task=newsroom(s,id);if(task)task.catch(()=>{if(s===live)add(root,'p','This desk could not be opened. Switch desks and try again.');});return true;}
window.MonsterraModules=Object.freeze({handles:id=>Object.hasOwn(names,id),mount,unmount});
})();