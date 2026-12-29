/* Local synthetic smoke: real reader, mock counters, no publisher/network calls. */
const assert=require("node:assert/strict");
const {createServer}=require("node:http");
const {readFileSync,existsSync,statSync}=require("node:fs");
const {resolve,extname,sep}=require("node:path");
const {chromium,firefox}=require("playwright");
const base=resolve(__dirname,"../../preview");
if(!existsSync(resolve(base,"index.html")))throw Error("Build local fixture first");
const logs=[];
let port;
const MIME={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml"};
const server=createServer((req,res)=>{
  const url=new URL(req.url,"http://127.0.0.1:"+port),path=url.pathname;
  if(path.startsWith("/api/readership/")){
    const chunks=[]; req.on("data",c=>chunks.push(c));req.on("end",()=>{
      const body=Buffer.concat(chunks).toString();
      logs.push({route:path.split("/").at(-1),body:body?JSON.parse(body):null});
      if(path.endsWith("/today")){res.writeHead(200,{"Content-Type":"application/json"});res.end(JSON.stringify({status:"ready",count:120}));}
      else {res.writeHead(204);res.end();}
    });return;
  }
  const file=resolve(base,"."+path);
  const actual=path==="/"?resolve(base,"index.html"):file;
  if(!actual.startsWith(base+sep)||!existsSync(actual)||!statSync(actual).isFile()){res.writeHead(404);res.end();return;}
  let data=readFileSync(actual);
  if(path==="/"&&url.searchParams.get("fixtureReadership")==="synthetic"){
    data=Buffer.from(data.toString().replace('name="monsterra-readership" content="disabled"','name="monsterra-readership" content="enabled"'));
  }
  res.writeHead(200,{"Content-Type":MIME[extname(actual)]||"application/octet-stream"});res.end(data);
});
async function main(){
  await new Promise(r=>server.listen(0,"127.0.0.1",r));port=server.address().port;
  const origin="http://127.0.0.1:"+port;
  const results=[];
  for(const type of [chromium,firefox]){
    const executablePath=process.env[type.name()==="chromium"?"CHROMIUM_EXECUTABLE":"FIREFOX_EXECUTABLE"];const browser=await type.launch({headless:true,...(executablePath?{executablePath}:{})});
    try {
      async function open(config={},width=390) {
        const context=await browser.newContext({viewport:{width,height:844}});
        await context.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
        await context.addInitScript(config=>{
          if(config.contract!==false) {
            let enabled=!!config.stealth;
            window.MonsterraPrivacy={isStealth:()=>enabled};
            window.__setStealth=value=>{enabled=value;window.dispatchEvent(new CustomEvent("monsterra:stealth",{detail:{enabled:value}}));};
          }
          if(config.optout)localStorage.setItem("monsterra.readership.off","1");
          if(config.gpc)Object.defineProperty(navigator,"globalPrivacyControl",{value:true,configurable:true});
          if(config.dnt)Object.defineProperty(navigator,"doNotTrack",{value:"1",configurable:true});
        },config);
        const page=await context.newPage();
        const errors=[];page.on("pageerror",error=>errors.push(error.message));
        await page.goto(origin+"/?"+(config.disabled?"":"fixtureReadership=synthetic&")+"from=itch#world",{waitUntil:"domcontentloaded"});
        await page.waitForFunction(()=>!!window.MonsterraReadership);
        await page.waitForTimeout(400);
        return {page,context,errors};
      }
      for(const mode of [{disabled:true},{contract:false},{stealth:true},{optout:true},{gpc:true},{dnt:true}]){
        const before=logs.length,{page,context,errors}=await open(mode);
        assert.equal(logs.length,before,type.name()+" privacy mode should send zero requests "+JSON.stringify(mode));
        assert.equal(errors.length,0);
        await context.close();
      }
      const before=logs.length,{page,context,errors}=await open({},390);
      await page.waitForFunction(()=>document.querySelector("#readershipDigits").textContent==="00120");
      const first=logs.slice(before);
      assert.equal(first.filter(x=>x.route==="visit").length,1);
      assert.equal(first.find(x=>x.route==="visit").body.campaign,"itch");
      assert.deepEqual(Object.keys(first.find(x=>x.route==="visit").body).sort(),["browser","campaign","device","referral"]);
      assert.ok(!new URL(page.url()).searchParams.has("from"));
      const rect=await page.locator("#readershipCounter").boundingBox();
      assert.ok(rect.x>=0&&rect.x+rect.width<=390.5,type.name()+" counter overflows viewport");
      await page.locator("#pauseToggle").click();
      await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pagehide")));
      await page.waitForTimeout(300);
      assert.ok(logs.slice(before).some(x=>x.route==="counts"&&x.body.rows.some(r=>r.family==="action"&&r.key==="pause")));
      assert.equal(logs.slice(before).filter(x=>x.route==="visit").length,1);
      await page.locator("#readershipCounter").click();
      await page.locator("#readershipOptOut").check();
      await page.locator("#readershipClose").click();
      const afterOptOut=logs.length;
      await page.locator("#pauseToggle").click();
      await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pagehide")));
      await page.waitForTimeout(250);
      assert.equal(logs.length,afterOptOut);
      assert.equal(await page.evaluate(()=>localStorage.getItem("monsterra.readership.off")),"1");
      assert.equal(errors.length,0);
      await context.close();

      const one=logs.length, resumed=await open({stealth:true},1280);
      assert.equal(logs.length,one);
      await resumed.page.evaluate(()=>window.__setStealth(false));
      await resumed.page.waitForFunction(()=>document.querySelector("#readershipDigits").textContent==="00120");
      assert.equal(logs.slice(one).filter(x=>x.route==="visit").length,1);
      await resumed.page.locator("#pauseToggle").click();
      await resumed.page.evaluate(()=>window.__setStealth(true));
      const suppressed=logs.length;
      await resumed.page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pagehide")));
      await resumed.page.waitForTimeout(250);
      assert.equal(logs.length,suppressed);
      assert.equal(resumed.errors.length,0);
      await resumed.context.close();
      results.push(type.name()+": 6 zero-request modes, opt-out, resume, bounded payload, one arrival, pending Stealth discard and mobile counter passed");
    }finally{await browser.close();}
  }
  console.log(results.join("\n"));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
