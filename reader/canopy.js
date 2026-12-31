// Keep one useful masthead; advanced and less frequent controls have real rooms.
(()=>{
 const get=id=>document.getElementById(id), settings=get('settings'),games=get('gamesDialog');
 const compact=matchMedia('(max-width: 980px), (max-height: 510px)');
 const narrow=matchMedia('(max-width: 1199px), (max-height: 510px)');
 const move=[
   ['imageAssistToggle','smallTools',compact],['aggregateTools','smallTools',compact],
   ['statsToggle','smallTools',compact],['worldClocks','smallClocks',compact],['.readership-slot','smallCounter',compact],
   ['skinsOpen','smallTools',narrow],['gamesOpen','smallTools',narrow],['fieldEntry','smallTools',narrow]
 ].map(([key,target,query])=>{
    const el=key.startsWith('.')?document.querySelector(key):get(key);
    const home=document.createComment(key);el.before(home);return {el,home,target:get(target),query}
 });
 get('smallTools').append(document.querySelector('.pace-control'));
 function layout(){
   get('readerLayout').querySelector('[value=photos]').textContent=compact.matches?'Photos':'Images only';
   for(const {el,home,target,query} of move)query.matches?target.append(el):home.after(el);
   if(settings.open)settings.close();
 }
 layout();compact.addEventListener('change',layout);narrow.addEventListener('change',layout);
 get('options').onclick=()=>{
   const badge=get('edition');
   get('provenance').textContent=(badge.title||badge.textContent)+(validPending()?' · A newer edition is waiting.':'');
   settings.showModal();
 };
 let gamesPaused=true,gamesFromRoom=false;
 get('gamesOpen').onclick=()=>{
  gamesFromRoom=settings.open;if(gamesFromRoom)settings.close();
  gamesPaused=state.paused;if(!gamesPaused)setPaused(true,{announce:false});
  const shot=games.querySelector('[data-shot]');
  if(shot&&!shot.hasAttribute('src'))shot.src=shot.dataset.shot;
  games.showModal();games.scrollTop=0;
 };
 games.addEventListener('close',()=>{if(!gamesPaused)setPaused(false,{announce:false});(gamesFromRoom?get('options'):get('gamesOpen')).focus()});
 const access=get('accessMenu');document.addEventListener('pointerdown',e=>{if(access.open&&!access.contains(e.target))access.open=false});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&access.open){access.open=false;access.querySelector('summary')?.focus();e.stopPropagation()}});
 // A native desk picker stays available when the masthead is tucked away.
 const bar=document.createElement('nav'), picker=document.createElement('select'), pause=document.createElement('button');
 bar.id='tucked';bar.setAttribute('aria-label','Compact reader');
 picker.setAttribute('aria-label','Switch desk');picker.disabled=true;
 pause.onclick=()=>get('pauseToggle').click();
 const syncPause=()=>{pause.textContent=get('pauseToggle').textContent};
 new MutationObserver(syncPause).observe(get('pauseToggle'),{childList:true,characterData:true,subtree:true});syncPause();
 bar.append(toolbarReveal,picker,pause);document.querySelector('.app-shell').prepend(bar);
 picker.onchange=()=>selectFeedSet(picker.value);
 function sync(){
   picker.value=feedSetSelect.value;
   document.documentElement.dataset.mast=picker.value||'world';
   const hash=deskEntry(picker.value)?.state==='module'?'world':picker.value||'world';
   const light='light/'+(hash==='world'?'':encodeURIComponent(hash)+'/');
   get('lightLink').href=light;get('lightAlternate').href=light;
   get('saveLink').href='offline/#'+encodeURIComponent(hash);
   get('plainLink').href='text/'+encodeURIComponent(hash)+'/';
 }
 function options(){
   picker.replaceChildren(...Array.from(feedSetSelect.children,o=>o.cloneNode(true)));
   picker.disabled=feedSetSelect.disabled;
   if(!picker.disabled)sync();
 }
 document.addEventListener('monsterra-desks',options);
 document.addEventListener('monsterra-desk',sync);options();
 toolbarToggle.addEventListener('click',()=>{access.open=false;get('fieldEntry').open=false;toolbarReveal.focus()});
 toolbarReveal.addEventListener('click',()=>toolbarToggle.focus());
})();
