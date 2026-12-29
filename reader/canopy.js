// Share existing controls between the narrow reading room and the full masthead.
(()=>{
 const get=id=>document.getElementById(id), settings=get('settings'), more=get('gw-arcade-more');
 const compact=matchMedia('(max-width: 980px), (max-height: 510px)');
 const move=[
   ['qualityToggle','smallTools'],['imageAssistToggle','smallTools'],['lightLink','smallTools'],
   ['saveLink','smallTools'],['aggregateTools','smallTools'],['.pace-control','smallTools'],
   ['statsToggle','smallTools'],['.gw-arcade','smallGames'],['worldClocks','smallClocks'],['.readership-slot','smallCounter']
 ].map(([key,target])=>{
    const el=key.startsWith('.')?document.querySelector(key):get(key);
    const home=document.createComment(key);el.before(home);return {el,home,target:get(target)}
 });
 function layout(){
   more.open=false;
   for(const {el,home,target} of move) compact.matches?target.append(el):home.after(el);
   if(settings.open)settings.close();
 }
 layout();compact.addEventListener('change',layout);
 get('options').onclick=()=>{
   more.open=false;
   const badge=get('edition');
   get('provenance').textContent=(badge.title||badge.textContent)+(validPending()?' · A newer edition is waiting.':'');
   settings.showModal();
 };
 settings.addEventListener('close',()=>{more.open=false});
 settings.addEventListener('cancel',e=>{if(more.open){e.preventDefault();more.open=false}});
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
   const hash=deskEntry(picker.value)?.state==='module'?'world':picker.value||'world';
   get('lightLink').href='light/'+(hash==='world'?'':encodeURIComponent(hash)+'/');
   get('saveLink').href='offline/#'+encodeURIComponent(hash);
 }
 function options(){
   picker.replaceChildren(...Array.from(feedSetSelect.children,o=>o.cloneNode(true)));
   picker.disabled=feedSetSelect.disabled;
   if(!picker.disabled)sync();
 }
 document.addEventListener('monsterra-desks',options);
 document.addEventListener('monsterra-desk',sync);options();
 toolbarToggle.addEventListener('click',()=>{more.open=false;toolbarReveal.focus()});
 toolbarReveal.addEventListener('click',()=>toolbarToggle.focus());
})();