// Run from the repository root after building. Only serves dist, on loopback.
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict'),zlib=require('zlib');
const {pathToFileURL}=require('url');
const root=path.resolve(process.env.READER_ROOT||'dist'), evidence=path.resolve(process.env.EVIDENCE||'proof');
fs.mkdirSync(evidence,{recursive:true});
const mime={html:'text/html',css:'text/css',js:'text/javascript',json:'application/json',webp:'image/webp',svg:'image/svg+xml',txt:'text/plain'};
const csp=fs.readFileSync(path.join(root,'_headers'),'utf8').match(/Content-Security-Policy: (.+)/)[1];
let requests=[],fail=false;
const server=http.createServer((req,res)=>{
 let route=new URL(req.url,'http://localhost').pathname;
 if(route.endsWith('/'))route+='index.html';
 let loc=path.resolve(root,'.'+route),ext=loc.split('.').pop();
 if(!loc.startsWith(root+path.sep)||!fs.statSync(loc,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end();
 let raw=fs.readFileSync(loc);
 if(fail&&route==='/offline/_pocket.json')raw=Buffer.concat([raw,Buffer.from(' ')]);
 const buf=ext==='webp'?raw:zlib.gzipSync(raw);
 requests.push([route,buf.length]);
 res.writeHead(200,{'Content-Type':mime[ext]||'application/octet-stream','Cache-Control':'no-cache','Referrer-Policy':'no-referrer','Content-Security-Policy':csp,'Content-Length':buf.length,...(ext==='webp'?{}:{'Content-Encoding':'gzip'})});res.end(buf);
});
const jpeg=(p,n)=>p.screenshot({path:path.join(evidence,n+'.jpg'),quality:87});
let browser;
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const home='http://127.0.0.1:'+server.address().port+'/';
 browser=await require('playwright').chromium.launch({channel:'chrome',chromiumSandbox:true,args:['--disable-gpu','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
 const ctx=await browser.newContext({acceptDownloads:true,viewport:{width:390,height:844}}),p=await ctx.newPage();
 const errors=[],external=[];
 await ctx.route('**/*',r=>{if(!r.request().url().startsWith('https:'))return r.continue();external.push(r.request().url());return r.abort()});
 p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));
 const go=u=>p.goto(home+u),rect=async s=>p.locator(s).boundingBox();
 if(!process.env.QUICK){await go('#world');await p.waitForSelector('.story');
 for(const [width,height] of [[320,568],[375,667],[430,932],[760,360],[980,640],[981,740],[1024,768],[1280,800],[1440,900],[1920,1080]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(140);
  const h=(await rect('#toolbarControls')).height;
  const w=(await rect('#feedSetSelect')).width;
  const overflow=await p.evaluate(()=>Array.from(document.querySelectorAll('#toolbarControls button,#toolbarControls select,#toolbarControls input')).filter(e=>e.offsetWidth&&e.getBoundingClientRect().right>innerWidth+1).map(e=>e.id));
  assert.deepEqual(overflow,[]);assert(w>=100);
  if(width<=980)assert(h<60);
  console.log('geometry',width,height,h,w);
  if(width===375||width===1440)await jpeg(p,'wall-'+width);
  if(width===375||width===1024){
    if(width===375)await p.click('#options');
    await p.focus('.gw-more summary');await p.keyboard.press('Enter');
    await p.waitForTimeout(260);const menu=await rect('.gw-drawer');
    assert(menu.x>=0&&menu.x+menu.width<width+1);
    if(width>980)assert(menu.y+menu.height<=height);
    await p.locator('.gw-drawer a').last().scrollIntoViewIfNeeded();
    assert(await p.locator('.gw-drawer a').last().evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}));
    await p.keyboard.press('Escape');assert(!await p.locator('.gw-drawer').isVisible());
    if(width===375)await p.keyboard.press('Escape');
  }
 }
 await p.setViewportSize({width:390,height:844});
 await p.locator('.lane-source-peek').first().focus();
 await p.keyboard.press('Enter');
 await p.waitForSelector('#sourcesDialog[open]');
 assert(await p.evaluate(()=>state.paused));
 await p.check('#sourceScope');
 const name=await p.locator('#sourcesList summary strong').first().textContent();
 await p.fill('#sourceFilter',name);
 assert(await p.locator('#sourcesList details:visible').count()>0);
 await jpeg(p,'publishers');
 await p.fill('#sourceFilter','no-result-test-0000000000000000000000');
 assert.equal(await p.locator('#sourcesList details:visible').count(),0);
 await p.click('#sourcesDialog form button');
 await p.waitForFunction(()=>!state.paused);
 await p.click('#toolbarToggle');assert(await p.locator('#tucked').isVisible());
 await p.selectOption('#tucked select','science-health');await p.waitForFunction(()=>location.hash==='#science-health'&&currentEdition?.desk==='science-health');
 await p.click('#tucked button:last-child');assert(await p.evaluate(()=>state.paused));
 await jpeg(p,'tucked');await p.click('.toolbar-reveal');await p.click('#options');
 const rich=await p.getAttribute('#qualityToggle','aria-pressed');await p.click('#qualityToggle');
 assert.notEqual(rich,await p.getAttribute('#qualityToggle','aria-pressed'));
 await jpeg(p,'settings');requests=[];external.length=0;
 await p.click('#lightLink');await p.waitForURL('**/light/science-health/');
 assert.equal(await p.locator('.desks a').count(),25);
 await p.click('summary');await p.locator('.desks a').first().click();await p.waitForURL('**/light/');
 await p.waitForTimeout(150);
 }else await go('light/');console.log('Light network',requests);
 assert.equal(external.length,0);assert(requests.every(([u])=>u.startsWith('/light/')));
 await jpeg(p,'light-phone');
 await p.setViewportSize({width:1366,height:768});await jpeg(p,'light-desktop');
 await p.locator('[data-photo]').first().click();assert.equal(external.length,0);
 await p.click('aside button');await p.waitForTimeout(500);console.log('photo',external.length,errors,await p.locator('aside').innerText());await p.waitForFunction(()=>document.querySelector('aside').textContent.includes('unavailable'));
 assert.equal(external.length,1);external.length=0;
 await p.locator('a[rel=next]').first().click();await p.waitForURL('**/light/p2/');
 await p.locator('a[href$="album/"]').click();assert.equal(await p.locator('[data-plate]').count(),14);
 assert.equal(await p.locator('img').count(),0);await p.locator('[data-plate]').first().click();
 await p.waitForFunction(()=>document.images[0]?.naturalWidth>0);
 assert.equal(requests.filter(([u])=>u.endsWith('.webp')).length,1);
 await jpeg(p,'photo-choice');
 await p.getByText('Offline',{exact:true}).click();await p.waitForSelector('#pocket');
 await jpeg(p,'offline-desktop');await p.setViewportSize({width:375,height:780});await jpeg(p,'offline-phone');
 assert.equal(external.length,0);
 const files=[];
 async function download(id){
   const [d]=await Promise.all([p.waitForEvent('download',{timeout:12000}),p.click('#'+id)]);
   const file=path.join(evidence,d.suggestedFilename());await d.saveAs(file);
   const actual=fs.statSync(file).size;
   console.log('saved',id,actual);assert((await p.innerText('#progress')).includes(actual.toLocaleString('en-US')));
   if(file.endsWith('html'))files.push(file);return file;
 }
 fail=true;await p.click('#pocket');await p.waitForFunction(()=>document.querySelector('#progress').textContent.startsWith('No file'));fail=false;
 for(const id of ['pocket','complete','illustrated'])await download(id);
 await p.click('#advanced summary');await p.click('[data-group=none]');assert(await p.isDisabled('#make'));
 await p.check('input[value=tech]');await p.check('#archive');await p.selectOption('#format','json');
 const j=JSON.parse(fs.readFileSync(await download('make'),'utf8'));assert.equal(j.groups.length,1);assert(j.entries.every(e=>e.lookup.endsWith(e.url)));
 await p.click('#pin');await p.waitForSelector('#issue option[value=saved]',{state:'attached'});
 await p.reload();await p.waitForSelector('#pocket');await p.click('#advanced summary');await p.selectOption('#issue','saved');
 await p.selectOption('#format','txt');requests=[];await download('make');assert.deepEqual(requests,[]);
 await p.click('#forget');await p.waitForSelector('#forget',{state:'hidden'});
 await ctx.setOffline(true);requests=[];external.length=0;
 for(const file of files){
   await p.goto(pathToFileURL(file).href);assert.equal(await p.locator('script').count(),0);
   const counts=await p.evaluate(()=>[document.querySelectorAll('h2[id^=d]').length,document.querySelectorAll('li[id]').length,Array.from(document.images).filter(x=>x.complete&&x.naturalWidth).length,Array.from(document.links).filter(a=>a.hash&&a.href.startsWith('file:')&&!document.getElementById(a.hash.slice(1))).length]);
   console.log('offline',counts);assert.equal(counts[0],25);assert.equal(counts[2],file.includes('illustrated')?14:0);assert.equal(counts[3],0);
   if(file.includes('illustrated')){await p.click('a[href="#gallery"]');await jpeg(p,'offline-gallery')}
 }
 assert.deepEqual(requests,[]);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 console.log('Browser and disconnected downloads passed');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.close()});
