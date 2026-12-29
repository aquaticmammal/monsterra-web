import {report,expire} from "../logic.mjs";

const headers = {
  "Cache-Control":"no-store, private, max-age=0","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow",
  "X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
};
const reply=(status,type,body)=>new Response(body,{status,headers:{...headers,"Content-Type":type}});
const deny=()=>reply(403,"text/plain; charset=utf-8","Owner authentication required.");
let keyCache = null;
function base64url(s) {
  if (!/^[A-Za-z0-9_-]+$/.test(s) || s.length%4===1) throw new Error("invalid token");
  const raw=atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"="));
  return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
function parsePart(s) {return JSON.parse(new TextDecoder("utf8",{fatal:true}).decode(base64url(s)));}
export async function verifyOwner(request,env,now=Date.now()) {
  const config=env.ACCESS_ISSUER, audience=env.ACCESS_AUDIENCE, owner=env.ACCESS_OWNER_EMAIL;
  if (typeof config!=="string" || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(config) ||
      typeof audience!=="string" || !audience || typeof owner!=="string" || !owner) return false;
  const token=request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token || token.length>12000) return false;
  try {
    const parts=token.split(".");
    if (parts.length!==3) return false;
    const head=parsePart(parts[0]), claims=parsePart(parts[1]), seconds=Math.floor(now/1000);
    if (head.alg!=="RS256" || typeof head.kid!=="string" || head.kid.length>150 ||
      claims.iss!==config || !Array.isArray(claims.aud) || !claims.aud.includes(audience) ||
      !Number.isSafeInteger(claims.exp) || claims.exp<=seconds ||
      (claims.nbf!==undefined&&(!Number.isSafeInteger(claims.nbf)||claims.nbf>seconds)) ||
      typeof claims.email!=="string" || claims.email.toLowerCase()!==owner.toLowerCase()) return false;
    if (!keyCache || keyCache.issuer!==config || keyCache.expires<=now || !keyCache.keys.some(k=>k.kid===head.kid)) {
      // Fixed configuration endpoint, not a URL supplied by a JWT.
      const answer=await fetch(config+"/cdn-cgi/access/certs",{redirect:"error"});
      if (!answer.ok) return false;
      const {keys}=await answer.json();
      if (!Array.isArray(keys)||keys.length>20) return false;
      keyCache={issuer:config,expires:now+300000,keys};
    }
    const key=keyCache.keys.find(k=>k.kid===head.kid&&k.kty==="RSA");
    if (!key) return false;
    const cryptoKey=await crypto.subtle.importKey("jwk",key,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
    return crypto.subtle.verify("RSASSA-PKCS1-v1_5",cryptoKey,base64url(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1]));
  } catch {return false;}
}
const HTML = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Monsterra · Readership</title><link rel="stylesheet" href="/dashboard.css"><script defer src="/dashboard.js"></script></head><body><header><h1>Monsterra <span>Readership</span></h1><p>Owner-only counters · UTC days · no visitor histories</p></header><main><article class="today"><h2>Visits today</h2><strong id="today">—</strong><p id="day"></p><button id="refresh" type="button">Refresh totals</button></article><article><h2>Daily traffic · 90 days</h2><p id="warning" role="status"></p><div id="daily"></div><h3>Weekly traffic</h3><div id="weeklyTraffic"></div></article><article><h2>Discovery · completed days</h2><div id="discovery"></div></article><article><h2>Regions · completed weeks</h2><div id="regions"></div></article><article><h2>Engagement and usability · completed weeks</h2><div id="metrics"></div></article><p>Counts are rounded; sparse rows are suppressed. These are participating arrivals and actions, not unique people or evidence of attention. Source and geography are never joined. Low or missing counts do not prove nobody visited.</p></main></body></html>';
const STYLE = 'html{color-scheme:dark}body{font:16px/1.5 system-ui,sans-serif;background:#12231a;color:#e8f3df;margin:0}header,main{max-width:1030px;padding:1rem;margin:auto}header h1{margin:0;color:#ccebaa;font-size:2.1rem}header span{color:#a7b99d;font-weight:normal}article{border-top:1px solid #68806a;padding:.65em 0;margin-bottom:1em}article h2{font-size:1.15rem;color:#b9dfa5}article.today strong{font:700 3rem/1 monospace;color:#e9ffd0;display:block;padding:.4em 0}button{font:inherit;padding:.4em .8em;background:#294936;color:#eff6e8;border:1px solid #8ea985}ul{margin:.5em 0;padding-left:1.2em}li{margin:.2em 0}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}td,th{padding:.4em;text-align:left;border-bottom:1px solid #344b37;overflow-wrap:anywhere}th{color:#b8d1a8}@media(max-width:640px){header h1{font-size:1.7rem}td,th{padding:.25em;font-size:.85em}}';
const SCRIPT = '(()=>{"use strict";const el=id=>document.getElementById(id);const add=(tag,parent,value)=>{const node=document.createElement(tag);node.textContent=value;parent.append(node);return node};function table(container,rows,keys,names,limit=1000){container.replaceChildren();if(!rows.length){add("p",container,"No reportable counts in this period.");return}const t=document.createElement("table"),head=t.createTHead().insertRow();for(const key of names)add("th",head,key);const b=t.createTBody();for(const row of rows.slice(0,limit)){const tr=b.insertRow();for(const key of keys)add("td",tr,row[key]===null?"Under threshold":String(row[key]))}container.append(t)}let busy=false;async function load(){if(busy)return;busy=true;try{const response=await fetch("/report",{cache:"no-store",credentials:"same-origin"});if(!response.ok)throw Error();const data=await response.json();el("today").textContent=data.today.status==="small"?"<10":data.today.status==="ready"?"≈ "+data.today.count:"—";el("day").textContent=data.day+" UTC · approximate, refreshed in 15-minute windows";table(el("daily"),data.daily.slice().reverse(),["day","n"],["Day","Count"]);table(el("weeklyTraffic"),data.weeklyTraffic.slice().reverse(),["week","n"],["Week of","Count"]);table(el("discovery"),data.referrals.slice().reverse(),["day","family","key","n"],["Day","Type","Channel","Count"]);table(el("regions"),data.regions.slice().reverse(),["week","key","n"],["Week of","Region","Count"]);table(el("metrics"),data.metrics.slice().reverse(),["week","family","key","n"],["Week of","Metric","Item","Count"]);el("warning").textContent=""}catch{el("warning").textContent="Report unavailable. No new values confirmed."}finally{busy=false}}el("refresh").addEventListener("click",load);load();setInterval(()=>{if(document.visibilityState==="visible")load()},300000)})();';

export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if (env.MONSTERRA_READERSHIP_ENABLED!=="yes" || !env.READERSHIP_DB || !(await verifyOwner(request,env))) return deny();
    if (request.method!=="GET" || url.search) return reply(404,"text/plain; charset=utf-8","Not found.");
    if (url.pathname==="/") return reply(200,"text/html; charset=utf-8",HTML);
    if (url.pathname==="/dashboard.css") return reply(200,"text/css; charset=utf-8",STYLE);
    if (url.pathname==="/dashboard.js") return reply(200,"text/javascript; charset=utf-8",SCRIPT);
    if (url.pathname==="/report") {
      try {return reply(200,"application/json; charset=utf-8",JSON.stringify(await report(env.READERSHIP_DB)));}
      catch {return reply(503,"text/plain; charset=utf-8","Report unavailable.");}
    }
    return reply(404,"text/plain; charset=utf-8","Not found.");
  },
  async scheduled(_event,env) {
    if (env.MONSTERRA_READERSHIP_ENABLED==="yes" && env.READERSHIP_DB) await expire(env.READERSHIP_DB);
  }
};
