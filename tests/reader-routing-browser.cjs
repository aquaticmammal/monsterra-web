// Run against the isolated archive produced by tests/make-reader-review.py and build.py --fixture.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const evidence=JSON.parse(fs.readFileSync(path.join('..','review-evidence.json'),'utf8'));
const origin=process.env.MONSTERRA_REVIEW_ORIGIN||'http://127.0.0.1:51628';
assert.equal(new URL(origin).hostname,'127.0.0.1','Use a local copy only');
const key='2c0878f105824372281094fd',broadcast='80416d42ae1d717e2c8bde06',root=path.resolve('preview');
function pages(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(x=>x.isDirectory()?pages(path.join(dir,x.name)):[path.join(dir,x.name)]);}
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const external=[],errors=[];await ctx.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname==='127.0.0.1'||url.protocol==='data:')return route.continue();external.push({url:url.href,kind:route.request().resourceType()});return route.abort()});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));
 try{
  for(const [k,mode] of [[key,'source'],[broadcast,'video']]){
   await p.goto(origin+'/read/'+k+'/');await p.locator('main[data-read-mode="'+mode+'"]').waitFor();
   assert.equal(await p.locator('#original').getAttribute('href'),evidence.refs[k].url);assert.equal(await p.locator('.prose').count(),0);
  }
  const efId=JSON.parse(fs.readFileSync(path.join(root,'field','readable.json'),'utf8')).full.find(k=>fs.readFileSync(path.join(root,'read',k,'index.html'),'utf8').includes(evidence.eff.url));
  assert(efId);await p.goto(origin+'/read/'+efId+'/');
  assert.equal(await p.locator('main').getAttribute('data-read-mode'),'full');assert(await p.locator('.prose p').count()>1);
  assert(await p.locator('figure img').first().getAttribute('data-photo'));assert.equal(await p.locator('figure img').first().getAttribute('src'),null);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(external,[]);
  const button=p.locator('.show-inline-photo').first();await button.focus();await p.keyboard.press('Enter');await p.waitForTimeout(500);assert.equal(external.length,1);assert.equal(external[0].kind,'image');
  const light=pages(path.join(root,'light')).find(f=>f.endsWith('.html')&&fs.readFileSync(f,'utf8').includes(evidence.refs[key].url));
  assert(light);await p.goto(origin+'/'+path.relative(root,light).replaceAll('\\','/').replace(/index\.html$/,''));
  const a=p.locator('a.headline').filter({hasText:'World bids farewell'}).first();assert.equal(await a.getAttribute('href'),evidence.refs[key].url);
  assert.deepEqual(errors,[]);console.log('PASS: exact RFI + Democracy Now, full local EFF, local Light, phone width, native Enter, no remote media until consent.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
