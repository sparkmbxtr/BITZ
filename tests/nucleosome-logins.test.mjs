import {testRegistry} from "./monitor-registry-fixture.mjs";
import {createHash,createHmac,pbkdf2Sync} from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import {routeNucleosomeProgress} from "../worker/nucleosome-progress.mjs";
import {ADDITIONAL_ENROLLMENT,EXTRA_ACCESS_ENROLLMENT} from "../worker/monitor-extra-password.mjs";
const origin="https://spark.bioengineering.workers.dev";
const master="test-owner", guest="Team fixture", other="SECOND";
const path="/api/nucleosome-logins";
function fixture(){
  const env={MONITOR_LOGINS:testRegistry(),DASHBOARD_SESSION_SECRET:"test session secret",
    NUCLEOSOME_PASSWORD_HASH:createHash("sha256").update(master).digest("hex")};
  const data={};
  for(const [enrollment,value] of [[ADDITIONAL_ENROLLMENT,guest],[EXTRA_ACCESS_ENROLLMENT,other]]){
    const salt="ba".repeat(16);
    data[enrollment]=JSON.stringify({enrollment,salt,algorithm:"PBKDF2-SHA256",version:1,iterations:100000,
      hash:pbkdf2Sync(value,Buffer.from(salt,"hex"),100000,32,"sha256").toString("hex")});
  }
  env.CONTEXT_LOG={getByName:()=>({readExtraMonitorAccess:id=>data[id]})};
  const go=(url,cookie="",params=null,from=origin,method=params?"POST":"GET")=>routeNucleosomeProgress(
    new Request(origin+url,{method,headers:{cookie,origin:from,"content-type":"application/json","User-Agent":"Mozilla/5.0 (Windows NT 10.0) Chrome/150.0"},
      body:params?JSON.stringify(params):undefined}),env);
  const login=async (password,previous="")=>(await go("/api/nucleosome-auth",previous,{password})).headers.get("set-cookie").split(";")[0];
  return {env,go,login};
}

test("all views enforce the owner gate, with independent same-time sessions and revocation",async()=>{
  const {env,login,go}=fixture();
  const a=await login(master), b=await login(guest), c=await login(other), d=await login(master);
  assert.notEqual(a,d);
  for(const route of ["/","/nucleosome","/experiment-design","/pilot-explorer","/unwrap-pilot","/endeavors","/remodelers"]){
    const html=await (await go(route,a)).text();
    assert.match(html,/id="show-logins"/);assert.match(html,/id="end-here"/);
    for(const user of [b,c]){
      const res=await (await go(route,user)).text();
      assert.match(res,/id="end-here"/);assert.doesNotMatch(res,/show-logins|nucleosome-logins|End all other sessions/);
    }
  }
  assert.equal((await go(path)).status,401);
  assert.equal((await go(path,b)).status,403);
  assert.equal((await go(path,c,{target:"others",password:master})).status,403);
  const json=await (await go(path,a)).json();
  assert.equal(json.rows.length,4);assert.equal(json.rows.filter(r=>r.current).length,1);
  assert.doesNotMatch(JSON.stringify(json),/digest|cookie|secret|test-owner|Team fixture|SECOND/);
  const target=json.rows.find(r=>r.kind==="guest").id;
  assert.equal((await go(path,a,{target,password:guest})).status,403);
  assert.equal((await go(path,a,{target,password:master},"https://example.org")).status,403);
  assert.equal((await go(path,a,{target,password:master})).status,200);
  assert.equal((await go("/api/remodeler-dyads",b)).status,401);
  assert.equal((await go("/api/nucleosome-progress",b)).status,401);
  assert.match(await (await go("/remodelers",b)).text(),/type="password"/);
  assert.equal((await go(path,a,{target:"others",password:master})).status,200);
  assert.equal((await go(path,d)).status,401);
  assert.equal((await go("/api/nucleosome-progress",c)).status,401);
  const current=(await (await go(path,a)).json()).rows;
  assert.equal(current.filter(r=>r.state==="revoked").length,3);
  assert.equal((await go("/api/nucleosome-auth",a,null,origin,"DELETE")).status,200);
  assert.equal((await go(path,a)).status,401);
  env.MONITOR_LOGINS.db.close();
});

test("older cookies have no admin grant and can be ended even if the device has not visited",async()=>{
  const {env,login,go}=fixture();
  const old=offset=>{
    const expires=Date.now()+86400000+offset;
    return "__Host-spark_nucleosome_week="+expires+"."+createHmac("sha256",env.DASHBOARD_SESSION_SECRET)
      .update("spark-nucleosome-week-v1:"+expires).digest("hex");
  };
  const b=old(1),inactive=old(2000),a=await login(master);
  assert.equal((await go(path,b)).status,403);
  assert.equal((await go(path,a,{target:"others",password:master})).status,200);
  for(const cookie of [b,inactive])assert.equal((await go(path,cookie)).status,401);
  const next=await login(guest,a);
  assert.equal((await go(path,a)).status,401);assert.equal((await go(path,next)).status,403);
  env.MONITOR_LOGINS.db.close();
});

test("session storage errors never grant access or issue a cookie",async()=>{
  const {env,login,go}=fixture();
  const a=await login(master);env.MONITOR_LOGINS.db.close();
  assert.equal((await go(path,a)).status,503);
  assert.equal((await go("/api/remodeler-dyads",a)).status,401);
  const response=await go("/api/nucleosome-auth","",{password:master});
  assert.equal(response.status,503);assert.equal(response.headers.get("set-cookie"),null);
});
