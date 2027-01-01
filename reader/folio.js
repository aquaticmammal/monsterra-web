'use strict';
(()=>{
 const one=s=>document.querySelector(s), node=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
 const action=(label,f)=>{const b=node('button',label);b.type='button';b.onclick=f;return b};
 const anchor=(label,to,cls)=>{const a=node('a',label,cls);a.href=to;return a};
 let clock;
 function notify(t){const n=one('#notice');n.textContent=t;clearTimeout(clock);clock=setTimeout(()=>n.textContent='',3400)}
 const hosts=async()=>{const r=await fetch('/publishers.json',{credentials:'omit'});if(!r.ok)throw Error();return r.json()};
 async function matches(u,k,allowed){
  const host=Folio.safeURL(u);
  if(!host||!Object.hasOwn(allowed,host)||!crypto.subtle)return false;
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(u));
  return Array.from(new Uint8Array(hash).slice(0,12),b=>b.toString(16).padStart(2,'0')).join('')===k
 }
 async function expired(){
  const m=location.pathname.match(/^\/read\/([0-9a-f]{24})\/?$/);
  if(!m)return;
  const main=one('main');main.replaceChildren(node('h1','This story has left the live edition.'));
  try{
   const u=decodeURIComponent(location.hash.slice(1));
   if(!await matches(u,m[1],await hosts()))throw Error();
   main.append(node('p','The preview has rotated out. The link still includes its publisher address.'),anchor('Continue to '+new URL(u).hostname+' ↗',u,'primary'))
  }catch{main.append(node('p','No verified publisher address was available for this link.'))}
  main.append(anchor('Return to the live wall →','/','return'))
 }
function setupReading(){
 const bar=one('header nav'),opts=bar.querySelector('.type'),menu=bar.querySelector('.explore');
 if(!opts)return;
 opts.hidden=false;
 const story=one('.prose');
 if(story&&['feed','full'].includes(one('main').dataset.readMode)){
  const meter=node('progress','','reading-progress');meter.max=1;meter.setAttribute('aria-label','Reading progress');
  one('header').append(meter);
  let queued=false;
  const update=()=>{
   queued=false;
   const rect=story.getBoundingClientRect(),span=rect.height-innerHeight+bar.offsetHeight;
   meter.hidden=span<80;
   if(!meter.hidden)meter.value=Math.min(1,Math.max(0,(bar.offsetHeight-rect.top)/span));
  };
  const queue=()=>{if(!queued){queued=true;requestAnimationFrame(update)}};
  addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue);
  if(window.ResizeObserver)new ResizeObserver(queue).observe(story);
  queue();
 }
 const pref='monsterra.paper.v1',html=document.documentElement;
 let values={};
 try{values=JSON.parse(localStorage.getItem(pref))||{}}catch{}
 if(typeof values!=='object'||Array.isArray(values))values={};
 let size=[17,19,21,23,26,30,34].includes(values.size)?values.size:21;
 const sizes=[17,19,21,23,26,30,34],toggles=['night','sans','focus'];
 function render(save){
  html.dataset.point=size;one('#size').textContent=size+' px';
  one('#less').disabled=size===sizes[0];one('#larger').disabled=size===sizes.at(-1);
  for(const k of toggles){
   html.classList.toggle('paper-'+k,values[k]===true);
   one('#'+k).setAttribute('aria-pressed',String(values[k]===true))
  }
  if(save)try{localStorage.setItem(pref,JSON.stringify({...values,size}))}catch{}
 }
 render(false);
 for(const k of toggles)one('#'+k).onclick=()=>{values[k]=!values[k];render(true)};
 one('#less').onclick=()=>{size=sizes[Math.max(0,sizes.indexOf(size)-1)];render(true)};
 one('#larger').onclick=()=>{size=sizes[Math.min(sizes.length-1,sizes.indexOf(size)+1)];render(true)};
 one('#reset').onclick=()=>{values={};size=21;render(true)};
 for(const d of [opts,menu])d.ontoggle=()=>{if(d.open)(d===menu?opts:menu).open=false};
 document.addEventListener('pointerdown',e=>{for(const d of [opts,menu])if(!d.contains(e.target))d.open=false});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')for(const d of [opts,menu])if(d.open){d.open=false;d.querySelector('summary').focus()}});
 one('.jump').onclick=e=>{
  e.preventDefault();opts.open=menu.open=false;
  one('#more').focus({preventScroll:true});one('#more').scrollIntoView({block:'start'})
 }
}

 function article(main){
  setupReading();
  const k=main.dataset.key,u=one('#original').getAttribute('href'),t=one('h1').textContent;
  for(const fig of main.querySelectorAll('.reader-photo')){
   const photo=fig.querySelector('.show-inline-photo'),img=fig.querySelector('img[data-photo]');
   if(!photo||!img)continue;
   const initial=photo.textContent;photo.hidden=false;
   photo.onclick=()=>{
    if(!img.hidden){img.hidden=true;photo.textContent=initial;photo.setAttribute('aria-expanded','false');return}
    if(img.getAttribute('src')&&img.complete&&img.naturalWidth){img.hidden=false;photo.textContent='Hide photo';photo.setAttribute('aria-expanded','true');return}
    photo.disabled=true;photo.textContent='Loading photo…';
    img.onload=()=>{photo.disabled=false;photo.textContent='Hide photo';img.hidden=false;photo.setAttribute('aria-expanded','true')};
    img.onerror=()=>{photo.disabled=false;photo.textContent='Retry photo';notify('Photo unavailable; the original is still linked.')};
    img.src=img.dataset.photo;
   }
  }
  one('#add').onclick=()=>{try{notify(Folio.add(k,u,t))}catch(e){notify(e.message)}};
  return Folio.link(k,u)
 }
 async function room(main){
  const shared=!!location.hash;
  let r;try{r=shared?Folio.unpack(location.hash):Folio.read()}catch{
   main.replaceChildren(node('h1','Incomplete reading room'),node('p','Ask for the full link, including everything after the #.'),anchor('Open your own room','/room/','primary'));return
  }
  const title=r.title||'Reading room';
  main.replaceChildren(node('small',shared?'Reader collection · selected by the sender':'Your collection · stored on this device'),node('h1',shared?title:'Reading room'));
  const remember=()=>{try{Folio.save(r)}catch(e){notify(e.message)}};
  if(shared){
   if(r.note)main.append(node('blockquote',r.note));
   main.append(node('p','Titles and notes come from the sender. Check each publisher before reading.'))
  }else{
   for(const [key,label,size] of [['title','Title of your collection',90],['note','A short introduction',280]]){
    const l=node('label',label),i=node(key==='note'?'textarea':'input','');i.maxLength=size;i.value=r[key];i.oninput=()=>{r[key]=i.value;remember()};l.append(i);main.append(l)
   }
  }
  if(!r.items.length){
   main.append(node('p','Open Details on a story and choose “＋ Reading room”. Collect up to ten stories, then share them together.'),anchor('Choose stories →','/','primary'));return
  }
  const count=node('h2',''),list=node('ol',''),bar=node('div','','actions');
  const send=async share=>{try{notify(await Folio.copy(Folio.url(r),share,r.title||'Monsterra reading room'))}catch(e){notify(e.message)}};
  bar.append(action('Copy room link',()=>send(false)),action('Share room',()=>send(true)));bar.firstChild.className='primary';
  main.append(bar,node('p','Anyone with this link can read this selection. Later edits won’t change copies already sent.'),count,list);
  let allowed={};try{allowed=await hosts()}catch{notify('Source directory unavailable. Try again later.')}
  let readable=new Set(),textOnly=new Set();
  try{
   const res=await fetch('/field/readable.json',{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
   if(res.ok){const data=await res.json();if(Array.isArray(data.local||data.full))readable=new Set((data.local||data.full).filter(k=>typeof k==='string'));if(Array.isArray(data.textOnly))textOnly=new Set(data.textOnly.filter(k=>typeof k==='string'))}
  }catch{} // Old edition, offline or failed sidecar: visiting the original still works.
  const verified=new Set();
  await Promise.all(r.items.map(async a=>{if(await matches(a.u,a.k,allowed))verified.add(a)}));
  function draw(){
   list.replaceChildren();count.textContent=r.items.length+(r.items.length===1?' story':' stories');bar.hidden=!r.items.length;
   r.items.forEach((a,i)=>{
    const li=node('li',''),ok=verified.has(a),item=ok?anchor('',readable.has(a.k)?Folio.link(a.k,a.u):a.u):node('div','');
    const line=node('span',a.t);line.dir='auto';item.append(node('small',ok?new URL(a.u).hostname:'Publisher unavailable'),line);li.append(item);if(ok)li.append(anchor(readable.has(a.k)?'Original at publisher':'Preview in Monsterra',readable.has(a.k)?a.u:Folio.link(a.k,a.u)));
    if(!shared){
     const move=direction=>{r.items.splice(i,1);if(direction!==0)r.items.splice(i+direction,0,a);remember();draw();list.children[Math.min(i+direction,r.items.length-1)]?.querySelector('button:not(:disabled)')?.focus()};
     const up=action('↑',()=>move(-1)),down=action('↓',()=>move(1));up.disabled=!i;down.disabled=i===r.items.length-1;up.setAttribute('aria-label','Move story up');down.setAttribute('aria-label','Move story down');
     li.append(up,down,action('Remove',()=>move(0)))
    }
    list.append(li)
   })
  }
  draw()
 }
 // A clean export stays local. Never paint cross-origin publisher images on a canvas.
 async function poster(){
  const c=document.createElement('canvas');c.width=1200;c.height=1350;
  const ctx=c.getContext('2d'),art=new Image(),isStory=!!one('article');
  art.src='/assets/backdrops/botanical-monstera-05.svg';
  await Promise.all([art.decode(),document.fonts.ready]);
  const fill=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
  fill('#f6f3de',0,0,1200,1350);ctx.drawImage(art,0,0,1200,675);
  fill('#0a3426aa',0,0,1200,400);fill('#f6f3de',0,350,1200,1000);fill('#c74d2e',0,342,1200,10);
  const print=(s,x,y,f,ink,w=1050)=>{ctx.fillStyle=ink;ctx.font=f;ctx.fillText(s,x,y,w)};
  const green='#133e2c',brick='#a63d26';
  print('MONSTERRA',72,164,'112px Chamber,serif','#fff9e1');
  print(isStory?'FROM THE WIRE':'FRONT PAGE',76,281,'bold 32px monospace','#cfe99b');
  print(one('main small').textContent.toUpperCase(),460,281,'bold 27px monospace','#fffbea',662);
  const heading=one('h1').textContent;
  if(isStory){
   print(one('.by b').textContent,76,457,'bold 49px Georgia',brick);
   let size=99,lines=[];
   do{
    ctx.font='bold '+size+'px Georgia';lines=[''];
    for(const word of heading.split(/\s+/)){
     const line=(lines.at(-1)+' '+word).trim();
     if(ctx.measureText(line).width>1040&&lines.at(-1))lines.push(word);
     else lines[lines.length-1]=line
    }
    if(lines.length*size*1.08<=635)break;
    size-=3
   }while(size>=21);
   lines.forEach((s,i)=>print(s,74,496+(i+1)*size*1.08,'bold '+size+'px Georgia',green))
  }else{
   print(heading,70,467,'bold 82px Georgia',green);
   [...document.querySelectorAll('#more li')].slice(0,4).forEach((li,i)=>{
    const y=530+168*i;fill('#a9b8a2',76,y,1048,2);
    print('0'+(i+1),76,y+84,'bold 43px Georgia',brick,70);
    print(li.querySelector('small').textContent.toUpperCase(),176,y+42,'bold 24px monospace',brick,948);
    const title=li.querySelector('span').textContent;ctx.font='bold 41px Georgia';
    let cut=title.length;
    while(cut>1&&ctx.measureText(title.slice(0,cut)).width>948)cut--;
    if(cut<title.length&&title.lastIndexOf(' ',cut)>cut*.55)cut=title.lastIndexOf(' ',cut);
    print(title.slice(0,cut),176,y+94,ctx.font,green,948);print(title.slice(cut).trim(),176,y+139,ctx.font,green,948)
   })
  }
  fill(green,0,1235,1200,115);print('monsterra-news.pages.dev',74,1305,'bold 37px monospace','#fffbea');
  print('↗',1057,1309,'bold 52px sans-serif','#cfe99b');
  c.toBlob(blob=>{if(!blob){notify('Image export unavailable');return}
   const a=anchor('',URL.createObjectURL(blob));a.download='Monsterra-'+location.pathname.split('/')[2]+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  })
 }
 if(one('#poster'))one('#poster').onclick=()=>poster().catch(()=>notify('Image export unavailable. Try copying the link.'));
 if(one('#missing')){expired();return}
 if(one('#room')){room(one('#room'));addEventListener('hashchange',()=>location.reload());return}
 const url=one('main[data-key]')?article(one('main')):location.origin+location.pathname;
 document.querySelectorAll('[data-copy],[data-share]').forEach(b=>b.onclick=async()=>notify(await Folio.copy(url,b.hasAttribute('data-share'),one('h1').textContent)))
})();
