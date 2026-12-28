const {chromium}=require("playwright"), http=require("http"),fs=require("fs"),path=require("path");
const server=http.createServer((req,res)=>{
 const name=req.url.split("?")[0].replace(/^\/$/,"/index.html");
 const file=path.resolve("dist","."+name);
 if(!file.startsWith(path.resolve("dist")+path.sep)|| !fs.statSync(file,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end();
 res.setHeader("Content-Type",({js:"text/javascript",css:"text/css",html:"text/html",svg:"image/svg+xml",json:"application/json"})[name.split(".").pop()]||"text/plain");
 res.setHeader("Content-Security-Policy",fs.readFileSync("dist/_headers","utf8").split("Policy: ")[1].split("\n")[0].trim());
 res.end(fs.readFileSync(file));
});
server.listen(0,"127.0.0.1",async()=>{
 let b,errors=[],bad=[];
 try{
 b=await chromium.launch({channel:"chrome",headless:true,chromiumSandbox:true,args:["--disable-gpu"]});
 const base="http://127.0.0.1:"+server.address().port;
 const p=await b.newPage({viewport:{width:1600,height:860}});
 p.on("pageerror",e=>{if(errors.length<4)console.log(e.stack.slice(0,340));errors.push(e.message)});
 p.on("console",m=>{if(["error","warning"].includes(m.type()))console.log(m.text().slice(0,140))});
 const photos=new Set(Object.values(JSON.parse(fs.readFileSync("edition.json")).stories).map(s=>s[4]));p.on("request",r=>{if(!r.url().startsWith(base)&&!photos.has(r.url()))bad.push([r.resourceType(),r.url().slice(0,80)])});
 await p.goto(base+"/#unknown",{waitUntil:"domcontentloaded"});await p.waitForTimeout(2000);
 console.log("photos",await p.evaluate(()=>[...document.querySelectorAll(".has-real-image img")].map(i=>[new URL(i.src).hostname,i.naturalWidth]).slice(0,10)));
 for(const w of [1600,1100,390]){
   await p.setViewportSize({width:w,height:w===390?844:860});await p.waitForTimeout(320);
   console.log(w,await p.evaluate(()=>[document.querySelector("#edition").textContent,document.querySelectorAll(".story").length,document.body.scrollWidth,[...document.querySelectorAll(".feed-track")].map(e=>Math.round(e.getBoundingClientRect().left))]));
   await p.screenshot({path:w+".jpg",quality:80});
 }
 if(!await p.locator(".story").count())throw Error("empty");
 await p.setViewportSize({width:1600,height:860});
 await p.keyboard.press("Space");await p.keyboard.press("r");await p.waitForTimeout(350);
 await p.context().route("https://**",r=>r.fulfill({body:"test"}));
 let opens=0;p.on("popup",async win=>{opens++;await win.close()});
 const target=await p.locator(".story").evaluateAll(els=>els.map(e=>e.getBoundingClientRect()).find(r=>r.top>180&&r.top<620));
 const x=target.x+80,y=target.y+45;
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y-70,{steps:10});await p.mouse.up();await p.waitForTimeout(250);
 if(opens)throw Error("drag opened a link");
 const fresh=await p.locator(".story").evaluateAll(els=>els.map(e=>e.getBoundingClientRect()).find(r=>r.top>200&&r.top<580&&r.x<500));
 await p.mouse.click(fresh.x+100,fresh.y+90);await p.waitForTimeout(900);
 console.log("click",opens,"errors",errors.length,"external",bad);
 await p.route("**/editions/*.json",r=>r.fulfill({status:404,body:"missing"}));await p.keyboard.press("r");await p.waitForTimeout(200);
 if(!await p.locator(".story").count()||opens!==1||errors.length||bad.length)throw Error("interaction failure");
 }catch(e){console.error(e);process.exitCode=1}finally{if(b)await b.close();server.close()}
});
