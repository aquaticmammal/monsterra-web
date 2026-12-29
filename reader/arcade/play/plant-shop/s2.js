
(()=>{
const btn=document.getElementById('frogVisit');
window.visitGlass=async()=>{
 if(window.glassOpen)return;
 const lock=document.pointerLockElement, focus=document.activeElement, audio=window.shopGlassAudio, resume=audio?.state==='running';
 const dlg=document.createElement('dialog'), frame=document.createElement('iframe');
 dlg.style.cssText='position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#101c18;overflow:hidden;pointer-events:auto';
 frame.style.cssText='display:block;width:100vw;height:100dvh;border:none;pointer-events:auto';
 frame.title='FrogGlass';
 dlg.append(frame);document.getElementById('walkShop').append(dlg);dlg.style.setProperty('display','block','important');
 let app,closed=false;
 function leave(){
  if(closed)return;closed=true;
  try{app?.dispose()}catch(e){console.warn(e)}
  dlg.close();dlg.remove();window.glassOpen=false;
  window.resetGlassInput?.();focus?.focus({preventScroll:true});
  if(resume)audio.resume().catch(()=>{});
  if(lock&&document.hasFocus())try{lock.requestPointerLock()?.catch(()=>{})}catch{}
 }
 dlg.oncancel=e=>{e.preventDefault();leave()};
 function fail(){
  const b=document.createElement('button');b.textContent='FrogGlass unavailable · Back to shop';
  b.style.cssText='position:absolute;top:40%;left:10%;padding:20px;background:#fff6da;color:#234638';b.onclick=leave;dlg.append(b);b.focus();
 }
 dlg.showModal();window.glassOpen=true;
 try{
  window.resetGlassInput?.();window.dispatchEvent(new Event('blur'));
  if(lock)document.exitPointerLock();
  if(resume)audio.suspend().catch(()=>{});
  const d=frame.contentDocument;d.body.style.cssText='margin:0;height:100vh;overflow:hidden;background:#101c18';
  const arcadeFrame=frame;await new Promise((ok,no)=>{const loader=d.createElement('script');loader.src=new URL('habitat.js',document.baseURI).href;loader.onload=ok;loader.onerror=()=>no(Error('Habitat module unavailable'));d.head.append(loader)});if(closed||!arcadeFrame.isConnected)return;
  const mount=d.createElement('div');mount.style.cssText='position:fixed;inset:0';d.body.append(mount);app=frame.contentWindow.FrogGlass.create(mount,{storageKey:'plantshop.frogglass.v1',onClose:leave});
  if(!app.root)return fail();
  app.root.focus({preventScroll:true});
 }catch(e){console.error(e);fail()}
};
btn.onclick=e=>{e.stopPropagation();window.visitGlass()};
})();
