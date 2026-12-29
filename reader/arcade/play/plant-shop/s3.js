(()=>{
// Add a stop with [name, note, eye XYZ, target XYZ] or [name, note, tank id, action].
const stops=[
 ['Longhair · turn','Paws meet the floor before the shoulders pass over them.',[-2.14,-.665,.6],[-3.3,-.72,.24],'grey','corner',7.2],
 ['Longhair · shelf','Watch the crouch, the forepaws, then the way down.',[-1.53,.72,2.90],[-3.25,-.64,3.62],'grey','jump',8.45],
 ['Marmalade · cushion','A scratch, a slow squeeze of the cushion, then a lazy half-eye.',[-1.49,.66,-3.16],[-2.3,.25,-4.12],'knead','knead',7.2],
 ['Both cats · normal aisle','Plant-shop distance: a cat walk, not a close-up.',[-.7,-.215,-1.03],[-3.3,-.72,-2.35],'grey','aisle',7.2],
 ['Marmalade','Look at the half-lids, curled tail and curved whiskers.',[-2.5,.62,-2.92],[-2.4,.295,-4],'ginger'],
 ['Longhair · quiet wash','The head lowers to one paw, then both paws settle again.',[-2.20,-.33,-1.74],[-3.30,-.64,-2.97],'grey','wash',3.9],
 ['The longhair','Amber eyes, a winter ruff and paws folded under the chest.',[-2.7,-.48,-1.85],[-3.18,-.63,-2.72],'grey'],
 ['Both cats · homecoming','The longhair looks up; Marmalade answers without leaving her cushion.',[-1.15,.66,-2.55],[-2.83,-.12,-3.56],'neighbors','meeting',3.8],
 ['Window stands','Check the wood tops and the gold strips on the uprights.',[1.77,.76,6.97],[1.21,.24,8.5]],
 ['Work tray','Look along the long raised edge of the tray.',[-4.8,.54,-1.58],[-5.75,.12,-3.13]],
 ['Bookcase','Follow the top shelf past the upright and the pot.',[-4.85,2.32,-3.82],[-3.83,1.68,-4.92]],
 ['Window baskets','Look at the leaf folds and the painted crossbars.',[1.86,.95,8.46],[1.06,.28,9.18]],
 ['Glasshouse','Follow the dark rails across the end glass.',[10.52,1.42,-1.9],[14.48,1.25,-2.1]],
 ['The ledger','Check the binding and counter trim.',[2.5,1.46,-2.92],[3.1,.67,-1.96]],
 ['Tank corners','Check where the lid rails meet the corner posts.',[5.44,1.65,2.48],[6.22,1.08,3.12]],
 ['Growing bench','Check the foliage and shelf edges at phone size.',[-3.65,1.13,-2.9],[-5.67,.67,-2.7]],
 ['Cabinet · leaves','The front leaves are springs: mist bends them, drips flick them, and the frog sometimes sits on one.',[5.75,.55,3.4],[6.22,.43,3.12]],
 ['Low tank · floor','Pilea sprigs, twigs and leaf litter between the moss; the dish reads as dark water.',[4.6,.12,4.55],[5.16,-.14,4.55]],
 ['Tank base','Look along the black trim where the stream tank meets the wood.','stream','rim'],
 ['The frog corner','Both tanks from the aisle. Check the gap beside the desk.',[2.77,1.24,3.76],[5.86,.47,3.72]],
 ['Cabinet · high','Check the seam where the glass meets the wood.',[5.27,1.21,2.7],[6.22,.43,3.12]],
 ['Cabinet · grazing','Switch back and forth to compare the top edge.',[5.48,.56,3.63],[6.19,.44,3.12]],
 ['Low tank','The wider habitat under the catalogue desk.',[3.91,.25,4.55],[5.16,-.14,4.55]],
 ['The desk','Sightline from the centre aisle.',[3.32,1.16,5.67],[5.54,.53,4.47]],
 ['Blackwater','Watch the flat toad as the bloodworms sink.','blackwater','feed'],
 ['Surinam toad','Look for the fingers and the texture on its back.','blackwater','follow'],
 ['Glass frogs','Check the stream bed through the water.','stream','mist'],
 ['Mossy frog','See how long it takes to spot the frog.','grotto','follow'],
 ['Rain frogs','Check how the feet meet the sand.','dune','follow'],
 ['Flying frog','Can you follow the frog through the branches?','canopy','follow'],
 ['Red-eyes','Look through the leaves at the pool below.','lagoon','mist'],
 ['Ambushers','Watch for a strike in the leaf litter.','litter','feed'],
 ['Monkey frog','Check the silhouette against the branches.','chaco','follow']];
const launch=document.getElementById('tourStart'),host=document.getElementById('walkShop');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let dlg,i,app,frame,timer,sel,info,play,focus,lock,audio,restoreView;
function release(){try{app?.dispose()}catch{}app=null;frame?.remove();frame=null}
function finish(){
 if(!dlg)return;
 clearTimeout(timer);release();window.shopShot=null;window.glassOpen=false;host.classList.remove('touring');
 dlg.close();dlg.remove();dlg=null;window.resetGlassInput?.();restoreView?.();restoreView=null;focus?.focus({preventScroll:true});
 audio?.resume().catch(()=>{});if(lock)try{lock.requestPointerLock()?.catch(()=>{})}catch{}
}
function schedule(){clearTimeout(timer);if(play.textContent==='Pause')timer=setTimeout(()=>go(i+1),((stops[i][6]??6.5)+.15)*1000)}
async function go(n){
 if(n>=stops.length)return finish();
 i=(n+stops.length)%stops.length;sel.selectedIndex=i;
 const [title,note,eye,target,catView,catScene,duration]=stops[i];info.textContent=note;
 if(Array.isArray(eye)){
  release();window.glassOpen=false;
  const d=target.map((x,k)=>x-eye[k]),r=Math.hypot(...d);
  window.shopShot={eye,catView,catScene,duration,dir:d.map(x=>x/r),dirty:true};
  // Reduced Motion leaves a still composition until the user chooses Play.
  if(catScene&&reduced.matches&&play.textContent==='Play')window.shopShot.paused=true;
 }else try{
  window.glassOpen=true;
  if(!app){
   frame=document.createElement('iframe');frame.title='Habitat preview';dlg.append(frame);
   const d=frame.contentDocument;d.body.style.cssText='margin:0;position:fixed;inset:0';
   const arcadeFrame=frame;await new Promise((ok,no)=>{const loader=d.createElement('script');loader.src=new URL('habitat.js',document.baseURI).href;loader.onload=ok;loader.onerror=()=>no(Error('Habitat module unavailable'));d.head.append(loader)});if(!dlg||frame!==arcadeFrame||!arcadeFrame.isConnected)return;
   const module=frame.contentWindow.FrogGlass;
   const tanks=Object.fromEntries(module.TANKS.map(t=>[t.id,{night:false,clock:40}]));
   app=module.create(d.body,{tank:eye,storage:{getItem:()=>JSON.stringify({tanks,seen:1,sound:false,auto:false}),setItem(){}}});
   if(!app.root)throw Error('WebGL');
   const style=d.createElement('style');style.textContent='.fg-ui{display:none!important}';d.head.append(style);
   frame.contentWindow.addEventListener('keydown',key,true);
  }else if(app.tank!==eye)app.setTank(eye);
  if(target==='rim'){
   const c=app.camera,view={yaw:-.64,pitch:.29,dist:.34};
   Object.assign(c.goal,view);Object.assign(c,view,{target:[.056,.033,.166],tgoal:[.056,.033,.166]});
  }else app.act(target);
 }catch(err){release();info.textContent='Habitat preview unavailable. Try another stop.';console.warn(err)}
 schedule();
}
function key(e){
 if(e.code==='F8'&&!dlg){if(!window.glassOpen&&!e.repeat&&!document.querySelector('dialog[open]')){e.preventDefault();e.stopImmediatePropagation();start()}return}
 if(!dlg)return;
 e.stopImmediatePropagation();
 if(e.key==='Escape'||e.code==='F8'){e.preventDefault();if(!e.repeat)finish()}
 else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(i+(e.key==='ArrowLeft'?-1:1))}
}
function start(){
 if(dlg||window.glassOpen)return;
 restoreView=window.preserveShopTourView?.();focus=document.activeElement;lock=document.pointerLockElement;audio=window.shopGlassAudio?.state==='running'?window.shopGlassAudio:null;
 audio?.suspend().catch(()=>{});if(lock)document.exitPointerLock();window.resetGlassInput?.();window.dispatchEvent(new Event('blur'));
 dlg=document.createElement('dialog');dlg.id='tourLens';dlg.setAttribute('aria-label','Development tour');
 dlg.innerHTML='<section><select aria-label="Jump to view"></select><button title="Previous view" aria-label="Previous">‹</button><button>Next</button><button>Play</button><button>Exit</button><small aria-live="polite"></small></section>';
 host.append(dlg);host.classList.add('touring');sel=dlg.querySelector('select');info=dlg.querySelector('small');
 stops.forEach(([title],j)=>sel.add(new Option((j+1)+'/'+stops.length+' · '+title,j)));
 sel.onchange=()=>go(sel.selectedIndex);
 const [back,next,auto,end]=dlg.querySelectorAll('button');play=auto;
 back.onclick=()=>go(i-1);next.onclick=()=>go(i+1);end.onclick=finish;
 play.onclick=()=>{
   play.textContent=play.textContent==='Play'?'Pause':'Play';
   if(window.shopShot){if(window.shopShot.elapsed>=window.shopShot.duration&&play.textContent==='Pause')go(i);
    else window.shopShot.paused=play.textContent==='Play';}
   schedule();
 };
 dlg.oncancel=e=>{e.preventDefault();finish()};dlg.showModal();go(0);
}
function motionPreference(e){
 if(!dlg||!e.matches)return;
 if(window.shopShot?.catScene)window.shopShot.paused=true;
 play.textContent='Play';schedule();
}
if(reduced.addEventListener)reduced.addEventListener('change',motionPreference);
else reduced.addListener(motionPreference);
window.addEventListener('keydown',key,true);
launch.onclick=start;
})();
