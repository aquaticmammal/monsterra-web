/* Reader-created collections travel in the fragment. No account or server-side writes. */
'use strict';
const Folio=(()=>{
 const storage='monsterra.room.1', limit=10, max=7600;
 const blank=()=>({title:'',note:'',items:[]});
 function read(){
  try{const x=JSON.parse(localStorage.getItem(storage));if(valid(x))return x}catch{}
  return blank()
 }
 const safeURL=u=>{
  try{const a=new URL(u);return typeof u==='string'&&u.length<=1810&&u.startsWith('https://')&&!a.username&&!a.password&&!a.port&&!/[\\\u0000-\u0020]/.test(u)&&a.hostname}catch{return false}
 };
 const valid=x=>x&&typeof x.title==='string'&&x.title.length<=90&&typeof x.note==='string'&&x.note.length<=280&&Array.isArray(x.items)&&x.items.length<=limit&&x.items.every(i=>i&&safeURL(i.u)&&typeof i.t==='string'&&i.t.length<=600&&typeof i.k==='string'&&/^[0-9a-f]{24}$/.test(i.k));
 function save(x){
  if(!valid(x))throw Error('Check the room title and link lengths.');
  try{localStorage.setItem(storage,JSON.stringify(x))}catch{throw Error('Allow local storage to keep this room.')}
 }
 function add(k,u,t){
  const r=read();
  if(r.items.some(i=>i.k===k))return 'Already in your room';
  if(r.items.length>=limit)throw Error('Your room holds ten stories. Remove one first.');
  r.items.push({k,u,t:t.slice(0,600)});save(r);
  return 'Saved to reading room · '+r.items.length+'/'+limit
 }
 function link(k,u){
  return new URL('/read/'+k+'/#'+encodeURIComponent(u),location.href).href
 }
 async function copy(url,share=false,title='Monsterra'){
  if(share&&navigator.share){
   try{await navigator.share({title,url});return 'Shared'}catch(e){if(e.name==='AbortError')return ''}
  }
  try{await navigator.clipboard.writeText(url);return 'Link copied'}
  catch{window.prompt('Copy this link',url);return ''}
 }
 function url(r){
  if(!valid(r)||!r.items.length)throw Error('Add a story before sharing.');
  const token=btoa(Array.from(new TextEncoder().encode(JSON.stringify(r)),x=>String.fromCharCode(x)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  if(token.length>max)throw Error('These links are unusually long. Remove a story and try again.');
  return new URL('/room/#v1.'+token,location.href).href
 }
 function unpack(hash){
  const tok=hash.slice(4);
  if(!hash.startsWith('#v1.')||tok.length>max||!/^[\w-]+$/.test(tok))throw Error();
  const x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(tok.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
  if(!valid(x)||!x.items.length)throw Error();
  return x
 }
 return {read,save,add,link,copy,url,unpack,safeURL}
})();
