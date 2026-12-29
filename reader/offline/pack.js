(()=>{
'use strict';
const $=id=>document.getElementById(id), all=s=>Array.from(document.querySelectorAll(s));
const issue=$('issue'),format=$('format'),images=$('images'),again=$('again');
const bytes=n=>n.toLocaleString('en-US')+' B', message=text=>$('progress').textContent=text;
const cost=list=>list.reduce((a,f)=>a+f.bytes,0);
const sheets=c=>c.desks.filter(d=>d.file);
const chosen=()=>all('#desks input:checked').map(e=>e.value);
const hash=location.hash.slice(1);
let live,saved,target,controller,download;
function validate(cat){
 if(!Number.isSafeInteger(cat.checked)||cat.desks.length!==25||cat.plates.length!==14)throw Error('Incomplete directory');
 for(const d of cat.desks)if(!/^[a-z0-9-]+$/.test(d.id)||d.file&&d.file.path!==d.id+'.json')throw Error('Bad desk');
 if(cat.pocket.path!=='_pocket.json'||cat.plates.some(p=>!/^\.\.\/assets\/river-archive\/[a-z0-9-]+\.webp$/.test(p.path)))throw Error('Bad resource');
 return cat;
}
async function get(path,signal){
 const stop=new AbortController(),timeout=setTimeout(()=>stop.abort(),20000);
 const abort=()=>stop.abort();
 signal?.addEventListener('abort',abort,{once:true});
 try{
   if(signal?.aborted)throw Error('Cancelled');
   const r=await fetch(path,{cache:'no-cache',mode:'same-origin',redirect:'error',credentials:'omit',signal:stop.signal});
   if(!r.ok)throw Error('Missing edition file');
   return await r.arrayBuffer();
 }finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort)}
}
async function verified(f,signal){
 const b=await get(f.path,signal);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
 if(b.byteLength!==f.bytes||digest!==f.sha256)throw Error('Edition changed. Reload to avoid mixing checks.');
 return b;
}
const parse=b=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));
async function pool(list,signal,task){
 let next=0,done=0;const results=[];
 async function worker(){
   while(next<list.length&&!signal.aborted){
     const i=next++;
     results[i]=await task(list[i]);
     if(!signal.aborted)message('Verified '+(++done)+' of '+list.length+' files…');
   }
 }
 await Promise.all(Array.from({length:Math.min(3,list.length)},worker));
 if(signal.aborted)throw Error('Cancelled');
 return results;
}
function plate(meta,bytes){
 const data=new Uint8Array(bytes);let raw='';
 for(let i=0;i<data.length;i+=8192)raw+=String.fromCharCode(...data.subarray(i,i+8192));
 return {...meta,data:'data:image/webp;base64,'+btoa(raw)};
}
// A single replaceable, explicitly saved edition. No reading activity.
function store(action,data){
 return new Promise((resolve,reject)=>{
   const request=indexedDB.open('monsterra.edition',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('shelf');
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{
     const db=request.result,tx=db.transaction('shelf',action==='get'?'readonly':'readwrite'),s=tx.objectStore('shelf');
     const job=action==='put'?s.put(data,'one'):s[action]('one');
     tx.oncomplete=()=>{db.close();resolve(job.result)};
     tx.onabort=()=>{db.close();reject(tx.error)};
   };
 });
}
function shelf(){
 issue.options.length=1;
 if(saved)issue.add(new Option('Saved · '+Book.iso(saved.cat.checked),'saved'));
 $('forget').hidden=!saved;
 $('pin').textContent=saved?'Replace saved copy':'Keep a copy here';
 $('pinInfo').textContent='Optional. Store one edition here ('+bytes(cost(sheets(live).map(d=>d.file)))+' of headline data). Photos stay separate. Download a file to read without a connection.';
}
function estimate(){
 const ids=chosen();
 if(format.value!=='html')images.checked=false;
 images.disabled=format.value!=='html';
 const files=sheets(target).filter(d=>ids.includes(d.id)).map(d=>d.file);
 const n=(target===live?cost(files):0)+(images.checked?cost(target.plates):0);
 $('estimate').textContent=ids.length+' desks · '+bytes(n)+' input from the site'+(target!==live?' · headlines from local copy':'');
 $('make').disabled=!ids.length;
}
function render(){
 target=issue.value==='saved'?saved.cat:live;
 const first=sheets(target).some(d=>d.id===hash)?hash:'world';
 $('desks').replaceChildren(...target.desks.map(d=>{
   const label=document.createElement('label'),box=document.createElement('input');
   box.type='checkbox';box.value=d.id;box.disabled=!d.file;box.dataset.group=d.group;
   box.checked=!!d.file&&d.id===first;
   label.append(box,d.label+' · '+(d.file?d.count:'Unavailable'));return label
 }));
 estimate()
}
function offer(blob,name,cat,fmt){
 if(download)URL.revokeObjectURL(download);
 download=URL.createObjectURL(blob);
 again.href=download;again.download='Monsterra-'+name+'-'+new Date(cat.checked*1000).toISOString().slice(0,10)+'.'+fmt;
 again.hidden=false;
 message('Ready · '+bytes(blob.size)+' file. If the download did not start, use Save again.');
 again.click();
}
async function run(kind){
 if(controller)return;
 const quick=kind!=='custom',pin=kind==='pin';
 const cat=quick?live:target,ids=chosen(),fmt=quick?'html':format.value;
 const gallery=kind==='illustrated'||(!quick&&images.checked);
 const lookup=!quick&&$('archive').checked;
 const signal=(controller=new AbortController()).signal;
 const active=all('#workshop button:not(:disabled),#workshop input:not(:disabled),#workshop select:not(:disabled)').filter(x=>x!==$('cancel'));
 active.forEach(el=>el.disabled=true);$('cancel').hidden=false;again.hidden=true;
 message('Preparing '+Book.iso(cat.checked)+'…');
 try{
   let selected;
   if(kind==='pocket')selected=new Map(parse(await verified(cat.pocket,signal)));
   else{
     const list=sheets(cat).filter(d=>quick||ids.includes(d.id));
     selected=new Map(await pool(list,signal,async d=>[d.id,cat===live?parse(await verified(d.file,signal)):saved.rows.get(d.id)]));
   }
   if(signal.aborted)throw Error('Cancelled');
   if(pin){
     $('cancel').hidden=true;
     const item={cat,rows:selected};await store('put',item);saved=item;shelf();render();message('Saved in this browser · '+Book.iso(cat.checked));
   }else{
     const plates=gallery?await pool(cat.plates,signal,async p=>plate(p,await verified(p,signal))):[];
     if(signal.aborted)throw Error('Cancelled');
     offer(Book.make(cat,selected,fmt,lookup,plates,kind==='pocket'),kind,cat,fmt);
   }
 }catch(e){
   message(signal.aborted?'Cancelled. No new file.':pin?'Could not save in this browser. Try downloading instead.':'No file created. '+e.message+' Check connection and reload.');
   controller.abort();
 }finally{
   active.forEach(el=>el.disabled=false);$('cancel').hidden=true;controller=null;estimate()
 }
}
$('cancel').onclick=()=>controller?.abort();
for(const id of ['pocket','complete','illustrated','pin','make'])$(id).onclick=()=>run(id==='make'?'custom':id);
$('forget').onclick=async()=>{
 try{await store('delete');saved=null;shelf();render();message('Browser copy removed. Downloaded files are unchanged.')}
 catch{message('Could not remove the saved copy.')}
};
for(const group of all('[data-group]'))group.onclick=()=>{
 for(const input of all('#desks input'))input.checked=!input.disabled&&['all',input.dataset.group].includes(group.dataset.group);
 estimate()
};
$('advanced').onchange=e=>e.target===issue?render():estimate();
(async()=>{
 try{
   live=validate(parse(await get('catalog.json')));
   if(!window.crypto?.subtle)throw Error('Secure context needed');
   $('edition').textContent=(live.archive?'Dated archive · ':'Directory · ')+Book.iso(live.checked);
   const id=sheets(live).some(d=>d.id===hash)?hash:'world';
   $('wall').href='../#'+id;$('ink').href='../light/'+(id==='world'?'':id+'/');
   const full=cost(sheets(live).map(d=>d.file));
   for(const [key,size] of Object.entries({pocket:live.pocket.bytes,complete:full,illustrated:full+cost(live.plates)}))
     $(key).querySelector('small').textContent='↓ HTML · '+bytes(size)+' input';
   try{
     if(!indexedDB.databases||(await indexedDB.databases()).some(db=>db.name==='monsterra.edition')){
       const item=await store('get');if(item?.rows instanceof Map&&validate(item.cat))saved=item;
     }
   }catch{}
   shelf();render();$('workshop').hidden=false;
 }catch{$('edition').textContent='Edition unavailable · Try plain text below.'}
})();
})();
