import {testRegistry} from "./monitor-registry-fixture.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { WORKSPACE_TABS, WORKSPACE_SHELL_CSS, workspaceNavigation } from "../worker/dashboard-tabs.mjs";
import { PHONE_LAYOUT_CSS } from "../worker/nucleosome-phone-layout.mjs";
import { routeNucleosomeProgress } from "../worker/nucleosome-progress.mjs";

const origin = "https://spark.bioengineering.workers.dev";
const env = { MONITOR_LOGINS:testRegistry(), NUCLEOSOME_PASSWORD_HASH: createHash("sha256").update("lab-fixture").digest("hex"),
  DASHBOARD_SESSION_SECRET: "fixture-only" };
const call = (path, options) => routeNucleosomeProgress(new Request(origin + path, options), env);
const login = (view, password = "lab-fixture") => call("/api/nucleosome-auth?view=" + view, {
  method: "POST", headers: {Origin: origin}, body: new URLSearchParams({password}),
});

test("ENDEAVORS is a native monitor page with a fixed local login destination", async () => {
  const anonymous = await call("/endeavors");
  assert.match(await anonymous.text(), /action="\/api\/nucleosome-auth\?view=endeavors"/);
  assert.equal((await login("endeavors","wrong")).headers.get("location"), "/endeavors?login=incorrect");
  assert.equal((await login("https://example.org")).headers.get("location"), "/");
  const result = await login("endeavors");
  assert.equal(result.headers.get("location"), "/endeavors");
  const headers = { Cookie: result.headers.get("set-cookie").split(";")[0] };
  const page = await (await call("/endeavors", {headers})).text();
  assert.match(page, /<main id="chromatin-lab"/);
  assert.match(page, /src="\/spark-lab\/lab.js\?v=/);
  assert.match(page, /href="\/spark-lab\/lab.css\?v=/);
  assert.doesNotMatch(page, /<iframe|chatgpt\.site/);
  assert.equal(await (await call("/endeavors", {method:"HEAD", headers})).text(), "");
  assert.equal((await call("/endeavors", {method:"POST", headers})).status, 405);
  assert.equal(await routeNucleosomeProgress(new Request("https://bitz.bioengineering.workers.dev/endeavors"), env), null);
});

test("each workspace section shares one navigation grid including the compact monitor layout", async () => {
  const cookie = (await login("endeavors")).headers.get("set-cookie").split(";")[0];
  assert.doesNotMatch(PHONE_LAYOUT_CSS, /\.workspace-tab|\.header-inner|--workspace-gutter/);
  const links = WORKSPACE_TABS.map(t => t.href);
  assert.deepEqual(links, ["/nucleosome","/experiment-design","/pilot-explorer","/unwrap-pilot","/endeavors","/remodelers"]);
  for (const { id, href } of WORKSPACE_TABS) {
    const response = await call(href, {headers:{Cookie:cookie}});
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.equal(response.headers.get("set-cookie"), null);
    const page = await response.text();
    assert.ok(page.includes(WORKSPACE_SHELL_CSS));
    assert.ok(page.includes(workspaceNavigation(id)));
    assert.match(page, /id="tab-endeavors" href="\/endeavors"[^>]*>ENDEAVORS<\/a>/);
    assert.ok(page.includes('id="tab-' + id + '" href="' + href + '" aria-current="page"'));
  }
});

import { describe as describeLocus, screen, sites, overlap } from "../worker/endeavors/analysis.ts";

test("Ct recurrence uses the full span, keeps missing controls unresolved and separates the reference",()=>{
  const locus={id:"test",c:"I",p:101,span:5};
  const rows=[99,100,102,104,101,106].map((d,i)=>({set:"Ct",d,pairing:i<4?"matched":"unpaired",delta:i<4?-(i+6):null}));
  const point=describeLocus(locus,rows);
  assert.equal(point.span4,5);assert.equal(point.span6,7);
  assert.equal(point.minGap,6);assert.equal(point.near,0);
  const other=describeLocus({...locus,span:null},rows);
  assert.deepEqual(screen([point,other],5,false),[point]);
  assert.deepEqual(screen([point,other],5,true),[]);
  rows[0].delta=null;assert.equal(describeLocus(locus,rows).minGap,null);
  rows[0].delta=0;assert.equal(describeLocus(locus,rows).near,1);
});

test("a dyad outside a feature can have a core inside it and motif starts are one-based",()=>{
  const g=[[130,200,"+","A","A"]];
  assert.equal(overlap(g,100,0).length,0);
  assert.equal(overlap(g,100,73).length,1);
  assert.deepEqual(sites("AGAATTCGAATTC").find(t=>t.enzyme==="EcoRI").starts,[2,8]);
});

import { ctRanks } from "../worker/endeavors/analysis.ts";
test("Ct screen re-ranks after filtering and gives no mock rank for incomplete pairs",()=>{
  const point=(span4,minGap,maxGap,paired=4)=>({span4,span6:5,minGap,maxGap,paired});
  const a=point(3,10,26),b=point(2,0,3),c=point(2,0,3),d=point(4,null,null,3);
  assert.deepEqual([...ctRanks([a,b,c,d],false).values()],[[3,1,3],[1,2,1],[1,2,1],[4,0,0]]);
  assert.deepEqual([...ctRanks([a,c],true).values()],[[1,1,2],[1,2,1]]);
});
