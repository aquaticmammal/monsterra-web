// Browser smoke for the hosted reader, no upstream news requests or real user profile.
// Run from repo root: node tests/reader-smoke.cjs [--firefox]. Install Playwright for
// Chromium; native Firefox uses its own WebDriver BiDi endpoint and a disposable profile.
const fs=require("node:fs"), path=require("node:path"), os=require("node:os"), http=require("node:http"), net=require("node:net");
const crypto=require("node:crypto"), child=require("node:child_process"), assert=require("node:assert/strict");
const root=path.resolve("reader"), testFirefox=process.argv.includes("--firefox");
const now=Math.floor(Date.now()/1000), hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const source={en:{name:"English wire",site:"https://news.example.invalid/",hosts:["news.example.invalid"],images:[],language:"en",family:"wire",enabled:true},
es:{name:"Noticias",site:"https://mundo.example.invalid/",hosts:["mundo.example.invalid"],images:[],language:"es",family:"region",enabled:true}};
let errored=new Set(),slow=new Set(),mismatch=new Set(),hits=[],javascriptErrors=[],launched;
const mk=(id,label,group,state="ready",n=3)=>({id,name:label,label,group,state,checked:state==="ready"||state==="delayed"?now:null,sha256:null,lanes:Array.from({length:n},(_,i)=>({lane:label+" / "+i,accent:"#397153",sources:["en","es"]}))});
const desks=[mk("world","World / Frontlines","news"),mk("tech","Tech / Net","news"),mk("all","All News","news"),mk("translation-desk","Translation Desk","news"),mk("wonder-cabinet","Wonder Cabinet","curiosity","delayed",2),mk("archive-lab","Archive Lab","curiosity","unavailable"),mk("little-greenhouse","Little Greenhouse","curiosity","module",0)];
const payloads={};for(const entry of desks.filter(x=>x.checked)){
 const ed={version:1,desk:entry.id,checked:now,sources:{en:now,es:now},stories:{},lanes:[]};ed.lanes=entry.lanes.map((l,i)=>Array.from({length:25},(_,j)=>{
   const sid=j%2?"es":"en",u=source[sid].site+entry.id+"/"+i+"/"+j+"?a=1&b=2",k=hash(u).slice(0,24);
   ed.stories[k]=[sid,entry.label+" "+i+" headline "+j,u,now-j*360,""];return k;
 }));payloads[entry.id]=Buffer.from(JSON.stringify(ed));entry.sha256=hash(payloads[entry.id]);
}
const manifest=()=>JSON.stringify({version:1,checked:now,desks});
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,"http://reader.test"),name=url.pathname, headers={"Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self'; object-src 'none'; base-uri 'none'"};
 if(name.startsWith("/editions/")){hits.push(name);if(errored.has(name))return res.writeHead(503).end();
   const id=name.slice(10,-5); if(id!=="index"&&!payloads[id])return res.writeHead(404).end();
   const send=()=>{res.writeHead(200,{...headers,"Content-Type":"application/json"});res.end(id==="index"?manifest():(mismatch.has(id)?Buffer.concat([payloads[id],Buffer.from(" ")]):payloads[id]));};return slow.has(id)?setTimeout(send,450):send();
 }
 let file=path.resolve(root,"."+(name==="/"?"/index.html":name));
 if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end();
 let data=fs.readFileSync(file);if(name==="/edition.js")data=Buffer.concat([Buffer.from("const PUBLISHERS="+JSON.stringify(source)+";\n"),data]);
 res.writeHead(200,{...headers,"Content-Type":({js:"text/javascript",css:"text/css",html:"text/html",svg:"image/svg+xml",json:"application/json"})[path.extname(file).slice(1)]});res.end(data);
});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn,label){let last;for(let i=0;i<100;i++){try{if(await fn())return;}catch(e){last=e;}await sleep(50);}throw Error("Timed out: "+label+(last?" "+String(last):""));}
async function chrome(){
 const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright"), b=await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||"chrome",chromiumSandbox:true,args:["--disable-gpu"]});
 const ctx=await b.newContext({viewport:{width:1440,height:900}}),p=await ctx.newPage();p.on("pageerror",e=>javascriptErrors.push(e.message));
 await ctx.route(/^https:/,r=>r.abort()); return {shot:file=>p.screenshot({path:file}),goto:u=>p.goto(u),ev:s=>p.evaluate(s),size:(w,h)=>p.setViewportSize({width:w,height:h}),gesture:async(x,y,drag)=>{await p.mouse.move(x,y);await p.mouse.down();if(drag)await p.mouse.move(x,y-62,{steps:7});await p.mouse.up();},close:()=>b.close()};
}
async function firefox(){
 const portServer=net.createServer();await new Promise(r=>portServer.listen(0,"127.0.0.1",r));const port=portServer.address().port;await new Promise(r=>portServer.close(r));
 const prof=fs.mkdtempSync(path.join(os.tmpdir(),"monsterra-reader-test-"));
 const ff=child.spawn(process.env.FIREFOX_BINARY || (process.platform==="win32"?"C:\\Program Files\\Mozilla Firefox\\firefox.exe":"firefox"),["-no-remote","-headless","-profile",prof,"--remote-debugging-port",String(port),"about:blank"],{windowsHide:true,stdio:"ignore",env:{...process.env,MOZ_HEADLESS:"1"}});
 let socket;try{await wait(async()=>{const sock=new WebSocket("ws://127.0.0.1:"+port+"/session");return await new Promise(r=>{sock.onopen=()=>{socket=sock;r(true)};sock.onerror=()=>r(false);});},"Firefox BiDi port");}catch(e){ff.kill();throw e;}
 let serial=0, pending=new Map();socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.type==="event"&&m.method==="log.entryAdded"&&m.params.type==="javascript"&&m.params.level==="error")javascriptErrors.push(m.params.text);const callbacks=pending.get(m.id);if(callbacks){pending.delete(m.id);clearTimeout(callbacks.timer);if(m.type==="error")callbacks.no(Error(m.message));else callbacks.ok(m.result);}};
 function call(method,params){const id=++serial; return new Promise((ok,no)=>{const timer=setTimeout(()=>{pending.delete(id);no(Error("BiDi timeout: "+method));},12000);pending.set(id,{ok,no,timer});socket.send(JSON.stringify({id,method,params}));});}
 let context;try{await call("session.new",{capabilities:{alwaysMatch:{}}});await call("session.subscribe",{events:["log.entryAdded"]});
 const tree=await call("browsingContext.getTree",{});context=tree.contexts[0].context;}catch(e){socket.close();ff.kill();throw e;}
 const ev=async expr=>{const reply=await call("script.evaluate",{expression:expr,target:{context},awaitPromise:true});if(reply.type==="exception")throw Error(reply.exceptionDetails.text);return reply.result.value;};
 const gesture=(x,y,drag)=>call("input.performActions",{context,actions:[{type:"pointer",id:"mouse",parameters:{pointerType:"mouse"},actions:[{type:"pointerMove",x,y,duration:40},{type:"pointerDown",button:0},...(drag?[{type:"pointerMove",x,y:y-62,duration:110}]:[]),{type:"pointerUp",button:0}]}]});
 return {shot:async file=>fs.writeFileSync(file,Buffer.from((await call("browsingContext.captureScreenshot",{context})).data,"base64")),gesture,goto:u=>call("browsingContext.navigate",{context,url:u,wait:"complete"}),ev,size:(w,h)=>call("browsingContext.setViewport",{context,viewport:{width:w,height:h}}),close:async()=>{try{await call("browser.close",{})}catch{}socket.close();ff.kill(); /* The browser removes its temporary files on exit; never touch an existing profile. */}};
}
module.exports={chrome,firefox,wait,sleep,javascriptErrors};
if(require.main===module)(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port;
 try{launched=await(testFirefox?firefox():chrome());const {ev,size}=launched;
 const pick=async id=>ev('(()=>{const s=document.querySelector("#feedSetSelect");s.value='+JSON.stringify(id)+';s.dispatchEvent(new Event("change",{bubbles:true}));return true;})()');
 const showing=id=>ev('document.body.dataset.hostedView === "news" && currentEdition?.desk === '+JSON.stringify(id)+' && document.querySelectorAll(".story").length>0');
 await launched.goto(base+"/");await wait(()=>showing("world"),"World landing");assert.equal(await ev('location.hash'),"#world");
 assert.equal(await ev('document.querySelector("#feedSetSelect").options.length'),desks.length);assert.equal(await ev('document.querySelectorAll("#feedSetSelect optgroup").length'),2);
 assert.ok(await ev('document.querySelector(".masthead-strip .title-outline") && document.querySelector(".edition-cadence").textContent.includes("About every two hours")'));
 assert.ok(await ev('!!document.querySelector(".story-card .copy-archive[href^=\'https://web.archive.org/web/*/https://\']")'));
 assert.ok(await ev('[...document.querySelectorAll(".story-card")].every(card=>card.querySelector(".story").href===card.querySelector(".copy-original").href)'));
 assert.ok(await ev('[...document.querySelectorAll(".story-card")].some(card=>{const t=card.querySelector(".copy-translate");return !t.hidden&&new URL(t.href).searchParams.get("sl")==="es"&&new URL(t.href).searchParams.get("u")===card.querySelector(".story").href})'));
 assert.ok(await ev('[...document.querySelectorAll(".story[data-language=en]")].every(s=>s.closest(".story-card").querySelector(".copy-translate").hidden)'));
 assert.ok(await ev('(()=>{const src={images:["i0.wp.com"],imagePaths:{"i0.wp.com":["/example.org/wp-content/uploads/"]}},a="https://i0.wp.com/";return approvedPhoto(a+"example.org/wp-content/uploads/lily.jpg",src)!==""&&!approvedPhoto(a+"unrelated.org/wp-content/uploads/lily.jpg",src)&&!approvedPhoto(a+"example.org/wp-content/uploads/%2e%2e/page.jpg",src)&&!approvedPhoto(a+"example.org/wp-content/uploads/leaf.svg",src)&&!approvedPhoto("https://127.0.0.1/test.jpg",src)})()'));
 assert.ok(await ev('[...document.querySelectorAll(".story img")].every(i=>new URL(i.src).pathname.startsWith("/assets/backdrops/"))'));
 // Production default is the original stable native scroll path.
 const nativeBefore=await ev('state.laneMotion[0].track.scrollTop');
 await wait(()=>ev('state.laneMotion[0].track.scrollTop>'+String(nativeBefore+8)),"native scrolling");
 assert.ok(await ev('[...document.querySelectorAll(".virtual-lane")].every(x=>x.style.transform===""&&getComputedStyle(x).transform==="none"&&getComputedStyle(x).willChange!=="transform")'));
 assert.ok(await ev('[...state.laneMotion].every(m=>!m.virtual||Math.abs(m.position-m.track.scrollTop)<2)'));
 // Exercise exact native render loop at 15/30/60/120 Hz; inject its own
 // native scroll events each frame, including subpixel quantization.
 const timing=JSON.parse(await ev('JSON.stringify((()=>{const m=state.laneMotion[0],ownRAF=window.requestAnimationFrame,others=state.laneMotion.slice(1),priorStatic=others.map(x=>x.isStatic);window.requestAnimationFrame=()=>0;others.forEach(x=>x.isStatic=true);try{const measure=hz=>{m.track.scrollTop=200;m.position=200;m.programmaticScrollTop=m.track.scrollTop;m.lastNativeScrollAt=-Infinity;m.velocity=0;m.pointerInside=false;m.actionHovering=false;m.speedBias=0;m.smoothStep=paceFromSlider(state.speed)*m.laneDrift*.82*viewportAutoPaceScale();state.activeLaneIndex=0;state.lastFrameTime=1000;for(let i=1;i<=hz;i++){autoScroll(1000+i*1000/hz);m.track.dispatchEvent(new Event("scroll"));}return [m.position-200,m.track.scrollTop-200]};const rates=[15,30,60,120].map(measure);const logical=rates.map(r=>r[0]),native=rates.map(r=>r[1]);return {logicalDrift:Math.max(...logical)-Math.min(...logical),nativeDrift:Math.max(...native)-Math.min(...native),rates};}finally{others.forEach((m,i)=>m.isStatic=priorStatic[i]);window.requestAnimationFrame=ownRAF;state.lastFrameTime=performance.now();}})())'));
 assert.ok(timing.logicalDrift<0.02,"Elapsed logical drift "+JSON.stringify(timing));
 assert.ok(timing.nativeDrift<=1.1,"Native quantized travel drift "+JSON.stringify(timing));
 // External scroll changes (e.g. touch/scrollbar navigation) retain authority.
 await ev('(()=>{setPaused(true,{announce:false});const m=state.laneMotion[0];m.track.scrollTop=321;m.track.dispatchEvent(new Event("scroll"));return true})()');
 assert.ok(await ev('Math.abs(state.laneMotion[0].position-state.laneMotion[0].track.scrollTop)<.001 && state.laneMotion[0].track.scrollTop===321'));
 await ev('setPaused(false,{announce:false});true');

  // Exercise native pointer routing. Observe then prevent navigation in the test
 // document only: no external publisher, translator or archive is contacted.
 await ev('setPaused(true,{announce:false});window.readerClicks=[];document.addEventListener("click",e=>{const a=e.target.closest?.("a[href]");if(a){window.readerClicks.push([a.className,e.defaultPrevented]);e.preventDefault()}});true');
 for(const [sel,c,drag] of [["a.story","story",false],["a.copy-archive","copy-archive",false],["a.copy-translate:not([hidden])","copy-translate",false],["a.story","story",true]]){
   const point=JSON.parse(await ev('(()=>{const a=document.querySelector('+JSON.stringify(sel)+');a.scrollIntoView({block:"center",inline:"nearest"});const r=a.getBoundingClientRect();return JSON.stringify([Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]);})()'));
   await sleep(85);await ev("readerClicks=[];true");await launched.gesture(point[0],point[1],drag);await sleep(90);
   const calls=JSON.parse(await ev('JSON.stringify(readerClicks)'));if(drag){assert.ok(!calls.some(t=>!t[1]),"drag unexpectedly followed link");}else{assert.ok(calls.some(t=>t[0]===c&&!t[1]),"native link gesture "+sel+" "+JSON.stringify(calls));}
 }
 await ev('setPaused(false,{announce:false});true');
 slow.add("tech");await pick("tech");await pick("translation-desk");await wait(()=>showing("translation-desk"),"rapid switch");await sleep(550);
 assert.ok(await showing("translation-desk"));await ev('history.back();true');await wait(()=>showing("tech"),"History back");
 await pick("wonder-cabinet");await wait(()=>showing("wonder-cabinet"),"delayed two-lane desk");
 assert.equal(await ev('document.querySelector("#edition").dataset.status'),"delayed");assert.equal(await ev('document.querySelectorAll(".feed-lane").length'),2);
 await pick("archive-lab");await wait(()=>ev('document.body.dataset.hostedView==="status" && !document.querySelector("#hostedModule").hidden'),"outage");assert.ok(!hits.includes("/editions/archive-lab.json"));
 await pick("little-greenhouse");await wait(()=>ev('document.body.dataset.hostedView==="module" && !!document.querySelector("#hostedModule a[href*=greenhouse]")'),"game mount");assert.ok(!hits.includes("/editions/little-greenhouse.json"));
 await pick("world");await wait(()=>showing("world"),"return from module");assert.equal(await ev('document.querySelector("#hostedModule").children.length'),0);
 mismatch.add("world");await ev('loadFeeds({force:true});true');await wait(()=>ev('document.querySelector("#edition").textContent.includes("Last good")'),"hash mismatch retained");assert.ok(await showing("world"));mismatch.delete("world");
 await pick("all");await wait(()=>showing("all"),"aggregate desk");
 assert.ok(await ev('!document.querySelector("#aggregateTools").hidden'));
 await ev('(()=>{let m=document.querySelector("#aggregateMode"),d=document.querySelector("#aggregateDepth");m.value="newest";d.value="monster";m.dispatchEvent(new Event("change"));return true})()');
 assert.equal(await ev('state.aggregateMode'),"newest");assert.equal(await ev('state.aggregateDepth'),"monster");
 await ev('document.querySelector("#statsToggle").click();true');assert.equal(await ev('document.querySelector("#readerStats").hidden'),false);
 await size(390,844);await sleep(180);assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1'));assert.ok(await ev('document.querySelector("#feedSetSelect").getBoundingClientRect().width>100'));
 await launched.goto(base+"/#unknown-desk");await wait(()=>showing("world"),"unknown hash fallback");assert.equal(await ev('location.hash'),"#world");assert.ok(!hits.includes("/editions/unknown-desk.json"));
 assert.deepEqual(javascriptErrors,[]);console.log((testFirefox?"Firefox":"Chromium")+" passed: World/desk list, old URLs, languages, card click targets, approved art, native scrolling, time-correct 15/30/60/120 Hz travel and virtual range, races/back, delayed/unavailable, native mouse click/drag, module mount/unmount, hash failure, mobile.");
 }catch(e){console.error(e.stack);console.error("Browser exceptions:",javascriptErrors);process.exitCode=1;}finally{if(launched)await launched.close();server.closeAllConnections();server.close();}
})()
