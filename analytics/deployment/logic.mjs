import {DESKS,SOURCES} from "./catalog.mjs";

const choices = values => new Set(values);
const REFERRAL = choices(["search","x","itch","reddit","mastodon","social","other","direct"]);
const CAMPAIGN = choices(["none","x","itch","reddit","mastodon","newsletter","discord"]);
const DEVICE = choices(["desktop-like","phone-like","tablet-like"]);
const BROWSER = choices(["firefox","chromium","edge","safari","other"]);
const REGION = choices(["NA","SA","EU","AF","AS","OC"]);
const FAMILIES = new Map([
  ["desk",choices(DESKS)],["source",choices(SOURCES)],["action",choices(["headline","original","wayback","translate","refresh","pause","quality","share"])],
  ["game",choices(["lucky-lane","epiphyte-arcade","little-greenhouse"])],
  ["engagement",choices(["minute","five-minutes","fifteen-minutes"])]
]);
const ORIGINS = new Set(["https://monsterra-news.pages.dev","https://monsterra.pages.dev"]);
const DAY_MS = 86400000, SLOT_MS = 15*60000;
const MAX_BUDGET = 30000, MAX_BODY = 4096;
const HEADERS = {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex"};
const response=(status,data)=>new Response(data===undefined?null:JSON.stringify(data),{status,headers:HEADERS});
const dateKey=ms=>new Date(ms).toISOString().slice(0,10);
export function weekKey(ms) {
  const day = new Date(ms);
  const monday = (day.getUTCDay()+6)%7;
  return dateKey(Date.UTC(day.getUTCFullYear(),day.getUTCMonth(),day.getUTCDate()-monday));
}
function exact(value,keys) { return value && typeof value==="object" && !Array.isArray(value) && Object.keys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k)); }
function choose(value,entries) { return typeof value==="string" && entries.has(value); }
export function validArrival(obj) {
  return exact(obj,["referral","campaign","device","browser"]) && choose(obj.referral,REFERRAL) && choose(obj.campaign,CAMPAIGN) && choose(obj.device,DEVICE) && choose(obj.browser,BROWSER);
}
export function validRows(obj) {
  if (!exact(obj,["rows"]) || !Array.isArray(obj.rows) || !obj.rows.length || obj.rows.length>12) return false;
  const used = new Set(); let total=0;
  for (const row of obj.rows) {
    if (!exact(row,["family","key","n"]) || !FAMILIES.has(row.family) || !choose(row.key,FAMILIES.get(row.family)) ||
       !Number.isSafeInteger(row.n) || row.n<1 || row.n>5) return false;
    const slot=row.family+":"+row.key;
    if (used.has(slot)) return false;
    used.add(slot);
    total+=row.n;
    if (total>24) return false;
  }
  return true;
}
async function jsonBody(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers.get("Content-Type")||"")) return null;
  const length=req.headers.get("Content-Length");
  if (length!==null && (!/^[0-9]+$/.test(length)||Number(length)>MAX_BODY)) return null;
  const reader=req.body?.getReader(); if (!reader) return null;
  const parts=[]; let size=0;
  try {
    while (true) {
      const {done,value}=await reader.read();
      if (done) break;
      size+=value.byteLength;
      if (size>MAX_BODY) { await reader.cancel(); return null; }
      parts.push(value);
    }
    const bytes = new Uint8Array(size); let offset=0;
    for (const part of parts) { bytes.set(part,offset); offset+=part.length; }
    return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  } catch { return null; }
}
function increment(db,table,values) {
  // Table names originate solely from code, never user input.
  const queries={
    traffic_day:"INSERT INTO traffic_day(day,n) VALUES (?,?) ON CONFLICT(day) DO UPDATE SET n=n+excluded.n",
    arrival_day:"INSERT INTO arrival_day(day,family,key,n) VALUES (?,?,?,?) ON CONFLICT(day,family,key) DO UPDATE SET n=n+excluded.n",
    region_week:"INSERT INTO region_week(week,region,n) VALUES (?,?,?) ON CONFLICT(week,region) DO UPDATE SET n=n+excluded.n",
    metric_week:"INSERT INTO metric_week(week,family,key,n) VALUES (?,?,?,?) ON CONFLICT(week,family,key) DO UPDATE SET n=n+excluded.n"
  };
  return db.prepare(queries[table]).bind(...values);
}
async function reserve(db,day,rows) {
  // A conservative sitewide write budget, not an identity-based rate limiter.
  const units=2*(rows+1);
  const result=await db.prepare("INSERT INTO budget_day(day,units) VALUES (?,?) ON CONFLICT(day) DO UPDATE SET units=units+excluded.units WHERE units+excluded.units<=? RETURNING units").bind(day,units,MAX_BUDGET).first();
  return Boolean(result);
}
export async function today(db,now) {
  const day=dateKey(now), slot=Math.floor(now/SLOT_MS);
  let snapshot=await db.prepare("SELECT slot,n FROM public_snapshot WHERE day=?").bind(day).first();
  if (!snapshot || snapshot.slot<slot) {
    const traffic=await db.prepare("SELECT n FROM traffic_day WHERE day=?").bind(day).first();
    const n=Math.floor((traffic?.n||0)/10)*10;
    // All clients see one coarse number per slot (not a timestamped event stream).
    await db.prepare("INSERT INTO public_snapshot(day,slot,n) VALUES (?,?,?) ON CONFLICT(day) DO UPDATE SET slot=excluded.slot,n=excluded.n WHERE excluded.slot>slot").bind(day,slot,n).run();
    snapshot=await db.prepare("SELECT slot,n FROM public_snapshot WHERE day=?").bind(day).first();
  }
  return snapshot?.n >= 10 ? {status:"ready",count:snapshot.n} : {status:"small"};
}
export async function handle(req,env,now=Date.now()) {
  const url=new URL(req.url), route=url.pathname.split("/").at(-1);
  const origin=env.MONSTERRA_SITE_ORIGIN;
  // No live resources/configuration are created by this source package.
  if (env.MONSTERRA_READERSHIP_ENABLED!=="yes" || !env.READERSHIP_DB || !ORIGINS.has(origin) || url.origin!==origin)
    return response(503,{status:"unavailable"});
  if (url.search || !["today","visit","counts"].includes(route)) return response(404);
  if (req.headers.get("Sec-GPC")==="1" || req.headers.get("DNT")==="1") return response(204);
  if (req.headers.get("Sec-Fetch-Site") && req.headers.get("Sec-Fetch-Site")!=="same-origin") return response(403);
  const db=env.READERSHIP_DB, day=dateKey(now), week=weekKey(now);
  try {
    if (route==="today") {
      if (req.method!=="GET") return response(405);
      return response(200,await today(db,now));
    }
    if (req.method!=="POST") return response(405);
    if (req.headers.get("Origin")!==origin) return response(403);
    // Optional edge rate binding uses a route key, never IP or a visitor token.
    if (env.READERSHIP_LIMIT && !(await env.READERSHIP_LIMIT.limit({key:route})).success) return response(429);
    const value=await jsonBody(req);
    let statements;
    if (route==="visit" && validArrival(value)) {
      const region=REGION.has(req.cf?.continent)?req.cf.continent:"unknown";
      statements=[
        increment(db,"traffic_day",[day,1]),
        increment(db,"arrival_day",[day,"referral",value.referral,1]),
        increment(db,"arrival_day",[day,"campaign",value.campaign,1]),
        increment(db,"region_week",[week,region,1]),
        increment(db,"metric_week",[week,"device",value.device,1]),
        increment(db,"metric_week",[week,"browser",value.browser,1])
      ];
    } else if (route==="counts" && validRows(value)) {
      // This path never reads or stores region, referral, device or identity.
      statements=value.rows.map(row=>increment(db,"metric_week",[week,row.family,row.key,row.n]));
    } else return response(400);
    if (!(await reserve(db,day,statements.length))) return response(429);
    await db.batch(statements);
    return response(204);
  } catch {
    // Never log the request, headers, body, exceptions or a visitor IP.
    return response(503,{status:"unavailable"});
  }
}
export async function expire(db,now=Date.now(),days=90) {
  // D1 Free Time Travel has an additional 7-day recovery window.
  const cutoff=dateKey(now-days*DAY_MS), weekCutoff=weekKey(now-days*DAY_MS);
  await db.batch([
    db.prepare("DELETE FROM traffic_day WHERE day<?").bind(cutoff),
    db.prepare("DELETE FROM arrival_day WHERE day<?").bind(cutoff),
    db.prepare("DELETE FROM region_week WHERE week<?").bind(weekCutoff),
    db.prepare("DELETE FROM metric_week WHERE week<?").bind(weekCutoff),
    db.prepare("DELETE FROM public_snapshot WHERE day<?").bind(dateKey(now-2*DAY_MS)),
    db.prepare("DELETE FROM budget_day WHERE day<?").bind(dateKey(now-2*DAY_MS))
  ]);
}
export function privacyRound(n,min=20) { return Number.isSafeInteger(n)&&n>=min?Math.floor(n/10)*10:null; }
export async function report(db,now=Date.now()) {
  const day=dateKey(now), start=dateKey(now-89*DAY_MS), currentWeek=weekKey(now), weekStart=weekKey(now-89*DAY_MS);
  // Fixed ranges and completed days/weeks only. No arbitrary filters or joins.
  const [dates,referrals,regions,metrics]=await Promise.all([
    db.prepare("SELECT day,n FROM traffic_day WHERE day>=? AND day<? ORDER BY day").bind(start,day).all(),
    db.prepare("SELECT day,family,key,n FROM arrival_day WHERE day>=? AND day<? AND n>=20 ORDER BY day,family,n DESC").bind(start,day).all(),
    db.prepare("SELECT week,region,n FROM region_week WHERE week>=? AND week<? AND n>=20 ORDER BY week,n DESC").bind(weekStart,currentWeek).all(),
    db.prepare("SELECT week,family,key,n FROM metric_week WHERE week>=? AND week<? AND n>=20 ORDER BY week,family,n DESC").bind(weekStart,currentWeek).all()
  ]);
  const weekly=new Map();
  for(const row of dates.results) {
    const week=weekKey(Date.parse(row.day+"T00:00:00Z"));
    if(week>=currentWeek) continue;
    weekly.set(week,(weekly.get(week)||0)+row.n);
  }
  return {
    today:await today(db,now), day, cutoff:start,
    weeklyTraffic:Array.from(weekly,([week,n])=>({week,n:privacyRound(n)})),
    daily:dates.results.map(r=>({day:r.day,n:privacyRound(r.n,10)})),
    referrals:referrals.results.map(r=>({day:r.day,family:r.family,key:r.key,n:privacyRound(r.n)})),
    regions:regions.results.map(r=>({week:r.week,key:r.region,n:privacyRound(r.n)})),
    metrics:metrics.results.map(r=>({week:r.week,family:r.family,key:r.key,n:privacyRound(r.n)})),
    caveat:"Rounded participating arrivals and actions, not distinct people. Small counts omitted. No country/content or visit histories."
  };
}
