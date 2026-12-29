import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {handle,report,today,expire,validRows,validArrival,weekKey} from "../deployment/logic.mjs";
import dashboard,{verifyOwner} from "../deployment/dashboard/worker.mjs";
import {SOURCES} from "../deployment/catalog.mjs";

const ORIGIN="https://monsterra-news.pages.dev", NOW=Date.UTC(2026,11,29,3,2);
const schema=readFileSync(new URL("../deployment/schema.sql",import.meta.url),"utf8");
class D1 {
  constructor(){this.sql=new DatabaseSync(":memory:");this.sql.exec(schema);}
  prepare(sql){const db=this.sql;return {bind(...args){return {
    first:async()=>db.prepare(sql).get(...args)??null,
    all:async()=>({results:db.prepare(sql).all(...args)}),
    run:async()=>db.prepare(sql).run(...args)
  };}};}
  async batch(statements){this.sql.exec("BEGIN");try{const result=[];for(const item of statements)result.push(await item.run());this.sql.exec("COMMIT");return result;}catch(e){this.sql.exec("ROLLBACK");throw e;}}
  rows(table){return this.sql.prepare("SELECT * FROM "+table).all().map(r=>({...r}));}
}
const makeDb=()=>({READERSHIP_DB:new D1(),MONSTERRA_READERSHIP_ENABLED:"yes",MONSTERRA_SITE_ORIGIN:ORIGIN});
const arrival={referral:"x",campaign:"itch",device:"desktop-like",browser:"firefox"};
function request(route,body,headers={}) {
  const req=new Request(ORIGIN+"/api/readership/"+route,{method:body===undefined?"GET":"POST",
    headers:{Origin:ORIGIN,"Sec-Fetch-Site":"same-origin","Content-Type":"application/json","CF-Connecting-IP":"203.0.113.77",...headers},body:body===undefined?undefined:JSON.stringify(body)});
  Object.defineProperty(req,"cf",{value:{continent:"AS",city:"NeverStoreMe",country:"XX",longitude:"123",latitude:"45"}});
  return req;
}
test("arrival validation rejects all arbitrary values and extra fields",()=>{
  assert.ok(validArrival(arrival));assert.equal(validArrival({...arrival,ip:"x"}),false);
  assert.equal(validArrival({...arrival,referral:"https://example.com/private/path"}),false);
  assert.equal(validArrival({...arrival,campaign:"personal-id"}),false);
  assert.equal(validArrival({...arrival,device:"pixel8-1080x2400"}),false);
});
test("event schema is finite, no duplicate keys, no URLs, no arbitrary repeated counts",()=>{
  const good={rows:[{family:"desk",key:"world",n:1},{family:"source",key:SOURCES[0],n:2}]};
  assert.ok(validRows(good));
  for(const x of [{...good,session:"abc"},{rows:[{family:"story",key:"private",n:1}]},{rows:[{family:"source",key:"https://private",n:1}]},
    {rows:[{family:"action",key:"translate",n:6}]},{rows:[{family:"desk",key:"world",n:1},{family:"desk",key:"world",n:1}]},
    {rows:[{family:"action",key:"translate",n:1,when:NOW}]}]) assert.equal(validRows(x),false);
});
test("arrival writes only independent aggregate rows, never raw request information",async()=>{
  const env=makeDb(), db=env.READERSHIP_DB;
  assert.equal((await handle(request("visit",arrival),env,NOW)).status,204);
  assert.deepEqual(db.rows("traffic_day"),[{day:"2026-12-29",n:1}]);
  assert.deepEqual(db.rows("arrival_day"),[{day:"2026-12-29",family:"campaign",key:"itch",n:1},{day:"2026-12-29",family:"referral",key:"x",n:1}]);
  assert.deepEqual(db.rows("region_week"),[{week:"2026-12-28",region:"AS",n:1}]);
  assert.equal(db.rows("metric_week").length,2);
  const all=["traffic_day","arrival_day","region_week","metric_week","public_snapshot","budget_day"].map(t=>db.rows(t));
  assert.doesNotMatch(JSON.stringify(all),/203\.0\.113\.77|NeverStoreMe|latitude|longitude|session|timestamp/);
  await handle(request("counts",{rows:[{family:"desk",key:"world",n:2},{family:"action",key:"translate",n:1}]}),env,NOW);
  assert.equal(db.rows("region_week").length,1);assert.equal(db.rows("region_week")[0].n,1);
  assert.equal(db.rows("metric_week").find(r=>r.family==="desk").n,2);
});
test("unknown origin, cross-site, DNT, GPC, disabled configuration and malformed payload do not count",async()=>{
  const env=makeDb();
  assert.equal((await handle(request("visit",arrival,{"Sec-GPC":"1"}),env,NOW)).status,204);
  assert.equal((await handle(request("visit",arrival,{DNT:"1"}),env,NOW)).status,204);
  assert.equal((await handle(request("visit",arrival,{Origin:"https://elsewhere.example"}),env,NOW)).status,403);
  assert.equal((await handle(request("visit",arrival,{"Sec-Fetch-Site":"cross-site"}),env,NOW)).status,403);
  assert.equal((await handle(request("visit",{...arrival,n:1}),env,NOW)).status,400);
  assert.equal((await handle(request("visit",{...arrival,campaign:"x".repeat(5000)}),env,NOW)).status,400);
  assert.equal((await handle(request("visit",arrival),{...env,MONSTERRA_READERSHIP_ENABLED:"no"},NOW)).status,503);
  assert.equal(env.READERSHIP_DB.rows("traffic_day").length,0);
});
test("budget exhaustion and rate-limited request fail without altering traffic",async()=>{
  const env=makeDb(),db=env.READERSHIP_DB;
  db.sql.prepare("INSERT INTO budget_day(day,units) VALUES (?,?)").run("2026-12-29",29999);
  assert.equal((await handle(request("visit",arrival),env,NOW)).status,429);
  assert.equal((await handle(request("counts",{rows:[{family:"desk",key:"world",n:1}]}),env,NOW)).status,429);
  assert.equal((await handle(request("visit",arrival),{...env,READERSHIP_LIMIT:{limit:async()=>({success:false})}},NOW)).status,429);
  assert.equal(db.rows("traffic_day").length,0);
});
test("counter stays frozen through the slot, rounds counts, suppresses small and rotates day",async()=>{
  const env=makeDb(),db=env.READERSHIP_DB;
  assert.deepEqual(await today(db,NOW),{status:"small"});
  for(let i=0;i<27;i++) assert.equal((await handle(request("visit",arrival),env,NOW+20000)).status,204);
  assert.deepEqual(await today(db,NOW+20000),{status:"small"});
  assert.deepEqual(await today(db,NOW+15*60000),{status:"ready",count:20});
  assert.deepEqual(await today(db,NOW+86400000),{status:"small"});
  assert.equal(db.rows("public_snapshot").length,2);
});
test("report discloses only completed days/weeks and thresholded independent counts",async()=>{
  const env=makeDb(),db=env.READERSHIP_DB,past=NOW-8*86400000;
  for(let i=0;i<22;i++) await handle(request("visit",arrival),env,past);
  await handle(request("visit",{...arrival,campaign:"reddit"}),env,past);
  for(let i=0;i<24;i++) await handle(request("counts",{rows:[{family:"desk",key:"world",n:1}]}),env,past);
  for(let i=0;i<22;i++) await handle(request("visit",arrival),env,NOW);
  const data=await report(db,NOW);
  assert.ok(data.daily.some(x=>x.n===20));
  assert.ok(data.referrals.some(x=>x.key==="itch"&&x.n===20));
  assert.ok(!data.referrals.some(x=>x.key==="reddit"));
  assert.ok(data.regions.some(x=>x.key==="AS"&&x.n===20));
  assert.ok(data.metrics.some(x=>x.key==="world"&&x.n===20));
  assert.ok(data.regions.every(x=>x.week<weekKey(NOW)));
  assert.ok(data.referrals.every(x=>x.day<data.day));
  assert.ok(data.weeklyTraffic.some(x=>x.n===20));
});
test("retention deletes old aggregates and superseded snapshot/guard days",async()=>{
  const env=makeDb(),db=env.READERSHIP_DB;
  const old=NOW-110*86400000;
  await handle(request("visit",arrival),env,old);await today(db,old);
  await handle(request("visit",arrival),env,NOW);await today(db,NOW);
  await expire(db,NOW);
  assert.equal(db.rows("traffic_day").length,1);assert.equal(db.rows("region_week").length,1);
  assert.equal(db.rows("arrival_day").length,2);assert.equal(db.rows("budget_day").length,1);
  assert.equal(db.rows("public_snapshot").length,1);
});
test("owner dashboard denies absent/bad authentication and never serves data on guessed paths",async()=>{
  const env=makeDb();
  for(const path of ["/","/report","/dashboard.js","/dashboard.css"]) {
    assert.equal((await dashboard.fetch(new Request(ORIGIN+path),env)).status,403);
  }
  assert.equal(await verifyOwner(new Request(ORIGIN,{headers:{"Cf-Access-Jwt-Assertion":"bad.jwt.sig"}}),env),false);
});
test("owner verification requires signature, audience, issuer, expiration and allowed email",async()=>{
  const now=NOW, env={ACCESS_ISSUER:"https://syntheticonly.cloudflareaccess.com",ACCESS_AUDIENCE:"fictional-aud",ACCESS_OWNER_EMAIL:"test@example.invalid"};
  const keys=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["sign","verify"]);
  const jwk=await crypto.subtle.exportKey("jwk",keys.publicKey);jwk.kid="synthetic";
  const encoder=new TextEncoder();
  const encode=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
  const claims={iss:env.ACCESS_ISSUER,aud:[env.ACCESS_AUDIENCE],email:env.ACCESS_OWNER_EMAIL,exp:Math.floor(now/1000)+60};
  async function sign(value,head={alg:"RS256",kid:"synthetic"}) {
    const msg=encode(head)+"."+encode(value);
    return msg+"."+Buffer.from(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",keys.privateKey,encoder.encode(msg))).toString("base64url");
  }
  const original=globalThis.fetch;
  globalThis.fetch=async url=>{assert.equal(url,env.ACCESS_ISSUER+"/cdn-cgi/access/certs");return Response.json({keys:[jwk]});};
  try {
    const valid=await sign(claims),req=token=>new Request(ORIGIN,{headers:{"Cf-Access-Jwt-Assertion":token}});
    assert.equal(await verifyOwner(req(valid),env,now),true);
    for(const changes of [{aud:["other"]},{iss:"https://elsewhere.cloudflareaccess.com"},{email:"other@example.invalid"},{exp:Math.floor(now/1000)-1},{nbf:Math.floor(now/1000)+10}])
      assert.equal(await verifyOwner(req(await sign({...claims,...changes})),env,now),false);
    const halves=valid.split(".");halves[2]="A"+halves[2].slice(1);
    assert.equal(await verifyOwner(req(halves.join(".")),env,now),false);
  }finally{globalThis.fetch=original;}
});
