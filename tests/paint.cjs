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

 const modes=[
 ['baseline',''],
 ['no duplicated backdrop','.story::before{display:none!important}'],
 ['no filter','.story-card .story img{filter:none!important}'],
 ['no image','.story-card .story img,.story::before{display:none!important}'],
 ['no animation','*{animation:none!important;transition:none!important}'],
 ['smooth',''],
 ['steady rich','']
 ];
 for(const [label,css] of modes){
   await ev('(()=>{document.getElementById("probe")?.remove();const s=document.createElement("style");s.id="probe";s.textContent='+JSON.stringify(css)+';document.head.append(s);setVisualQuality("'+(label==="smooth"?"smooth":"rich")+'",{announce:false});return true})()');
   await sleep(500);console.log(engine,label,await sample());
 }
})().catch(e=>{console.error(e,errors,javascriptErrors.filter(x=>!x.includes('img-src')).slice(0,3));process.exitCode=1}).finally(async()=>{await driver?.close();server.closeAllConnections();server.close()});
