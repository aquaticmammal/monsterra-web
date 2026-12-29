// Private QA of the same launcher an owner receives. No live site or desktop profile.
const {chromium}=require('playwright'),{spawn}=require('child_process'),path=require('path'),fs=require('fs'),assert=require('assert/strict');
const server=spawn(process.env.PYTHON||'python',['-u','review_server.py'],{windowsHide:true});
let browser;
(async()=>{
 const address=await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Loopback unavailable')),12000);
   let log='';server.stdout.on('data',b=>{log+=b;const url=log.match(/http:\/\/127\.0\.0\.1:\d+\//);if(url){clearTimeout(timer);resolve(url[0])}});
   server.stderr.on('data',x=>console.error(String(x)));server.on('error',reject)
 });
 browser=await chromium.launch({channel:'chrome',chromiumSandbox:true,args:['--disable-gpu','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
 const c=await browser.newContext({isMobile:true,hasTouch:true,deviceScaleFactor:2,viewport:{width:360,height:800}});
 const requests=[],errors=[],offsite=[];
 await c.route('**/*',r=>{
   const u=r.request().url();if(!u.startsWith(address)){offsite.push(u);return r.abort()}
   requests.push(u.slice(address.length));return r.continue()
 });
 const p=await c.newPage(),out=process.env.EVIDENCE||'proof';
 fs.mkdirSync(out,{recursive:true});p.setDefaultTimeout(5500);
 p.on('pageerror',e=>errors.push(e.message));
 for(const file of ['../cadence.py','_headers','reader/app.js','.git/config','editions-data.json']){
   const r=await c.request.get(address+file);assert.equal(r.status(),404,file);
 }
 await p.goto(address+'#world');await p.waitForSelector('.story');
 await p.tap('#toolbarToggle');await p.tap('#tucked button:last-child');await p.tap('.toolbar-reveal');
 assert(await p.evaluate(()=>state.paused));
 await p.tap('#options');await p.tap('#imageAssistToggle');await p.tap('#settings form button');
 assert.equal(await p.getAttribute('body','data-stealth'),'on');
 await p.tap('#options');await p.tap('#readershipCounter');assert(await p.locator('#readershipPrivacy').isVisible());
 await p.tap('#readershipClose');await p.tap('#qualityToggle');await p.tap('#settings form button');
 await p.selectOption('#feedSetSelect','all');await p.waitForFunction(()=>currentEdition?.desk==='all');
 await p.tap('#options');await p.selectOption('#aggregateMode','newest');await p.selectOption('#aggregateDepth','deep');
 await p.tap('summary[aria-label="More arcade games"]');
 const item=p.locator('#smallGames .gw-drawer .gw-all');await item.scrollIntoViewIfNeeded();
 assert(await item.evaluate(n=>{let r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}));
 await p.tap('#settings form button');
 await p.setViewportSize({width:800,height:360});
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&toolbarControls.offsetHeight<60));
 await p.tap('#options');await p.tap('#lightLink');await p.waitForURL('**/light/all/');
 await p.setViewportSize({width:360,height:800});
 await p.tap('summary');await p.locator('.desks a').first().tap();await p.waitForURL('**/light/');
 requests.length=0;offsite.length=0;
 await p.locator('[data-photo]').first().tap();
 assert.equal(offsite.length,0);await p.tap('aside button:last-child');await p.tap('a[href$="album/"]');
 await p.locator('[data-plate]').first().tap();await p.waitForFunction(()=>document.images[0]?.naturalWidth>0);
 assert.equal(requests.filter(x=>x.endsWith('.webp')).length,1);
 await p.getByText('Offline',{exact:true}).tap();await p.tap('#advanced summary');
 await p.tap('[data-group=none]');await p.tap('input[value=world]');await p.tap('#images');
 const [download]=await Promise.all([p.waitForEvent('download'),p.tap('#make')]);
 console.log('download',download.suggestedFilename(),fs.statSync(await download.path()).size);
 assert(!requests.some(x=>/api\/readership|arcade\//.test(x)));
 assert.deepEqual(errors,[]);assert.deepEqual(offsite,[]);
 console.log('360 x 800 touch, landscape, nested privacy dialog, Stealth, aggregate picker, Games, manual photo and offline custom download passed');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
