// Real checked edition, loopback only, no publisher images. Run with --firefox or Chrome.
const {chrome,firefox,wait,sleep,javascriptErrors}=require('./reader-smoke.cjs');
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const evidence=path.resolve(process.env.EVIDENCE||'proof'),engine=process.argv.includes('--firefox')?'firefox':'chrome';
fs.mkdirSync(evidence,{recursive:true});
const mime={html:'text/html',css:'text/css',js:'text/javascript',json:'application/json',webp:'image/webp',svg:'image/svg+xml',txt:'text/plain'};
const data=path.resolve('dist'),hits=[],errors=[];
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://reader.test').pathname;
 let file=path.resolve(data,'.'+name+(name.endsWith('/')?'index.html':''));
 if(!file.startsWith(data+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){
   if(!name.includes('favicon'))errors.push(name);
   return res.writeHead(404).end();
 }
 hits.push(name);
 res.writeHead(200,{'Content-Type':mime[file.split('.').pop()]||'application/octet-stream','Cache-Control':'no-cache',
 'Content-Security-Policy':"default-src 'self';script-src 'self';connect-src 'self';img-src 'self' data:;style-src 'self' 'unsafe-inline';object-src 'none';base-uri 'none';form-action 'none'"});res.end(fs.readFileSync(file));
});
let driver;
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/';
 driver=await (engine==='firefox'?firefox():chrome());
 const {goto,ev,size,shot}=driver, photo=n=>shot(path.join(evidence,engine+'-'+n+'.png'));
 const check=(expr,label)=>wait(()=>ev(expr),label);
 await size(1366,768);await goto(base);await check('currentEdition?.desk==="world"','world');
 await sleep(520);await photo('desktop');
 const sample=()=>ev(`new Promise(resolve=>{
 const until=performance.now()+4500;
 const track=document.querySelector('.feed-track'), frames=[],steps=[];
 let last=performance.now(),y=track.scrollTop;
 function frame(t){
   if(t>last){frames.push(t-last);steps.push(Math.abs(track.scrollTop-y));y=track.scrollTop}
   last=t;
   if(frames.length<100&&performance.now()<until)return requestAnimationFrame(frame);
   frames.sort((a,b)=>a-b);resolve(JSON.stringify({frames:frames.length,median:frames[Math.floor(frames.length/2)],p95:frames[Math.floor(frames.length*.94)],slow:frames.filter(f=>f>34).length,zero:steps.filter(d=>!d).length,total:steps.reduce((a,b)=>a+b,0)}))
 }requestAnimationFrame(frame)
})`);
 console.log(engine,'up to 100 headless frame intervals (ms), zero-scroll frames, total px',await sample());
 const desks=JSON.parse(fs.readFileSync('dist/editions/index.json')).desks;
 for(const desk of desks){
   const id=JSON.stringify(desk.id);
   await ev('feedSetSelect.value='+id+';feedSetSelect.dispatchEvent(new Event("change"));true');
   if(desk.state==='module')await check('shownDesk==='+id+' && !!document.querySelector(".hm-desk")',desk.id);
   else if(desk.sha256)await check('currentEdition?.desk==='+id+' && document.querySelectorAll(".story").length>0',desk.id);
   else await check('document.body.dataset.hostedView==="status"',desk.id);
 }
 console.log(engine,'desks and modules',desks.length);
 await ev('selectFeedSet("world");true');await check('currentEdition?.desk==="world"','return world');
 await size(360,760);await sleep(310);
 await photo('phone');
 assert(await ev('toolbarControls.offsetHeight<60 && feedSetSelect.offsetWidth>105'));
 await ev('document.querySelector(".lane-source-peek").click();true');
 assert(await ev('state.paused && document.querySelector("#sourcesDialog").open'));
 await ev('document.querySelector("#sourcesDialog form button").click();true');await check('!state.paused','pause restored');
 await ev('toolbarToggle.click();true');assert(await ev('document.querySelector("#tucked select").options.length===33'));
 await ev('toolbarReveal.click();document.querySelector("#options").click();true');
 await photo('reading-room');
 assert(await ev('document.querySelector("#settings").open && !!document.querySelector("#smallTools #qualityToggle")'));
 await ev('document.querySelector("#qualityToggle").click();true');
 assert(await ev('qualityToggle.getAttribute("aria-pressed")===String(state.visualQuality==="rich")'));
 await ev('document.querySelector("#settings form button").click();true');
 await check('!document.querySelector("#settings").open','settings closed');
 hits.length=0;
 await goto(base+'light/');await sleep(220);
 assert(await ev('document.querySelectorAll(".desks a").length===25 && !document.images.length && document.documentElement.scrollWidth<=innerWidth'));
 await photo('light');
 await goto(base+'offline/#tech');await check('!document.querySelector("#workshop").hidden','offline');
 await ev('document.querySelector("#advanced summary").click();true');
 assert(await ev('document.querySelector("#desks input:checked").value==="tech" && document.documentElement.scrollWidth<=innerWidth'));
 await goto(base+'text/');assert(await ev('document.links.length>=25 && !document.images.length && !document.scripts.length'));
 assert(!hits.some(x=>/\.(jpg|webp|png|svg)|arcade\/|api\/readership|game/.test(x)));
 console.log(engine,'light, offline and script-free paths',hits);
 assert.deepEqual(errors,[]);
 const netBlocked=javascriptErrors.filter(t=>t.includes('blocked the loading of a resource (img-src) at https://'));
 const iconBlocked=javascriptErrors.filter(t=>t.includes('blocked the loading of a resource (img-src) at '+base+'favicon.ico')&&t.includes("default-src 'none'"));
 const unexpected=javascriptErrors.filter(t=>!netBlocked.includes(t)&&!iconBlocked.includes(t));
 console.log('Script-free text CSP blocked browser icon fallback:',iconBlocked.length);
 console.log('External images deliberately blocked by test CSP:',netBlocked.length);
 assert.deepEqual(unexpected,[]);
 console.log(engine,'ok')
})().catch(e=>{console.error(e,errors,javascriptErrors.filter(x=>!x.includes('img-src')).slice(0,3));process.exitCode=1}).finally(async()=>{await driver?.close();server.closeAllConnections();server.close()});
