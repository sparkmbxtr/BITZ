import {testRegistry} from "./monitor-registry-fixture.mjs";
import { SPARK_TITLE } from "../worker/dashboard-tabs.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { routeNucleosomeProgress } from "../worker/nucleosome-progress.mjs";
import { dyadWriterClaims, routeRemodelerData } from "../worker/remodelers-data.mjs";
import { dyadModel } from "../worker/remodelers-model.mjs";
const origin="https://spark.bioengineering.workers.dev";
const hash=raw=>createHash("sha256").update(raw).digest("hex");
const env={ MONITOR_LOGINS:testRegistry(),NUCLEOSOME_PASSWORD_HASH:hash("unit-only"),DASHBOARD_SESSION_SECRET:"test-only"};
const route=(path,init)=>routeNucleosomeProgress(new Request(origin+path,init),env);

test("Remodelers is a protected tab with a fixed return path, including a direct visit",async()=>{
  const locked=await (await route("/remodelers")).text();
  assert.match(locked,/action="\/api\/nucleosome-auth\?view=remodelers"/);
  assert.doesNotMatch(locked,/id="explorer"/);
  for(const path of ["/api/remodeler-dyads","/api/remodeler-reference"]) {
    assert.equal((await route(path)).status,401);
    assert.equal(await routeNucleosomeProgress(new Request("https://bitz.bioengineering.workers.dev"+path),env),null);
  }
  assert.equal((await route("/api/remodeler-dyads",{method:"PUT"})).status,401);
  const login=await route("/api/nucleosome-auth?view=remodelers",{method:"POST",headers:{Origin:origin},body:new URLSearchParams({password:"unit-only"})});
  assert.equal(login.headers.get("location"),"/remodelers");
  const headers={Cookie:login.headers.get("set-cookie").split(";")[0]};
  const page=await route("/remodelers",{headers});
  const html=await page.text();
  assert.match(html,/data-workspace="remodelers"/);
  assert.match(html,/id="tab-remodelers" href="\/remodelers" aria-current="page"/);
  assert.match(html,/data-v="hs".*Human/);
  assert.match(html,/data-v="dm".*Drosophila/);
  assert.doesNotMatch(html,/histones unspecified/);
  for(const key of ["matchMode","matchSpan","rankBy","mapCt","rankRows","evidence","controlKey","extraCsv"])
    assert.ok(html.includes('id="'+key+'"'));
  assert.doesNotMatch(html,/include ct series|includect|id="ct"|\$\("ct"\)/i);
  assert.match(html,/id="enzymes"/);
  assert.match(html,/<details id="visualLegend">/);
  const items=html.match(/<dl class="legend-list">([\s\S]*?)<\/dl>/)[1];
  assert.equal((items.match(/<dt>/g)||[]).length,9);
  for(const label of ["Chromosome","Blue gene bars","Pale green band","Green circle",
    "Red-orange square","Ticks and arrows","Signed gap","Zoom and click","Row filters"]){
    assert.ok(items.includes(label+"</dt>"));
  }
  for(const id of ["keyChr","keyGenes","keyBand","keyGaps","keyRows"])
    assert.ok(items.includes('id="'+id+'"'));
  for(const path of ["/","/nucleosome","/remodelers","/experiment-design","/pilot-explorer","/unwrap-pilot","/endeavors"]){
    const signedOut=await (await route(path)).text();
    assert.ok(!signedOut.includes(SPARK_TITLE));
    assert.match(signedOut,/type="password"/);
  }
  for(const view of [html,await (await route("/",{headers})).text()]){
    assert.ok(view.includes('<div class="brand"><span>'+SPARK_TITLE+'</span>'));
    assert.ok(view.includes('<span class="header-note">PLAYSPACE : EXPLORATORY VISUALIZATION</span>'));
  }
  assert.match(page.headers.get("cache-control"),/no-store/);
  assert.doesNotMatch(html,/id="atlas-data">\{"/);
  assert.equal((await route("/api/remodeler-dyads",{headers,method:"PUT"})).status,401);
});

test("data publication checks the signed workflow identity and the precise content",async()=>{
  const repository="sparkmbxtr/nucleosome",ref="refs/heads/codex/nucleosome-c-sync";
  const c={iss:"https://token.actions.githubusercontent.com",aud:"remodeler-dyads",repository,
    repository_id:"1439578026",repository_owner_id:"324419950",repository_visibility:"private",ref,
    workflow_ref:repository+"/.github/workflows/publish-remodeler-dyads.yml@"+ref,
    runner_environment:"github-hosted",event_name:"push",iat:100,exp:400};
  assert.ok(dyadWriterClaims(c,101));
  for (const change of [{repository_visibility:"public"},{aud:"nucleosome-progress"},{ref:"refs/heads/main"},{workflow_ref:"other"}])
    assert.equal(dyadWriterClaims({...c,...change},101),false);
  let stored;
  const store={putPilotChunk:async(_k,_f,_i,v)=>{stored=v;return true;},readPilotChunk:async()=>stored};
  const pub={publisher:()=>true,revision:hash("correct")};
  const put=body=>routeRemodelerData(new Request(origin+"/api/remodeler-dyads",{method:"PUT",body,headers:{"content-length":String(body.length)}}),
    {CONTEXT_LOG:{getByName:()=>store}},pub);
  assert.equal((await put("wrong")).status,409);
  assert.equal((await put("correct")).status,200);
});

function fixtureTracks(){
  const names=["50","100","high50","high100"].map(x=>"Ct_dN_"+x);
  names.push("ctdn_50","ctdn_100",...names.map(n=>n.replace("Ct_dN","mock")),"extra_1","extra_2");
  for(const set of ["hs","sc"]) {
    for(const n of ["chd1","isw1a","isw1b","isw2"])names.push(n+"_"+set+"_lowad_3h",n+"_"+set+"_lowad");
    names.push("mock_"+set+"_lowad_control");
    if(set==="sc")names.push("rsc_sc_lowad","rsc_scz_lowad_3h");
    names.push("scino80_"+set+"_lowad_3h","scino80_"+set+"_lowad");
  }
  return names.map(path=>({path:path+".bed",coords:{I:path.startsWith("mock")?[90,111]:[104]}}));
}

test("reference for each gap is the row's remodeler, even where another mock is closer to the centre",()=>{
  const tracks=fixtureTracks();
  const {catalog,pair,nearest,bounds}=dyadModel({tracks,lengths:{I:1000}});
  assert.equal(catalog.length,28);
  assert.deepEqual(catalog.filter(t=>t.mock===null).map(t=>t.i),[4,5,33]);
  assert.equal(nearest([90,110],100),90);
  assert.equal(nearest([],100),null);
  for(const row of catalog){
    const t=pair(row,"I",100);
    assert.equal(t.delta,row.mock===null?null:7);
    if(row.set==="sc")assert.equal(t.mock,31);
    if(row.set==="hs")assert.equal(t.mock,20);
    assert.equal(pair(row,"II",111).delta,null);
  }
  assert.deepEqual(bounds("I",5,147),{start:1,end:147,w:147});
  assert.deepEqual(bounds("I",1000,147),{start:854,end:1000,w:147});
});


test("chromosome matches use full spans, preserve ties and track membership, and never chain",()=>{
  const tracks=fixtureTracks();
  const {catalog,scan,rankHits}=dyadModel({tracks,lengths:{I:1000}});
  assert.equal(new Set(catalog.map(t=>t.bit)).size,28);
  tracks[0].coords.I=[100,200,300,400];
  tracks[1].coords.I=[102,205,310,402];
  tracks[6].coords.I=[100,209,309,400];
  tracks[7].coords.I=[103,199,305,401];
  const rows=catalog.slice(0,2);
  const hits=scan(rows,"","all",5).hits;
  assert.deepEqual(hits.map(h=>[h.p,h.span,h.lo,h.hi]),[[100,2,0,1],[200,5,6,9],[400,2,0,1]]);
  assert.deepEqual(rankHits(hits,"span").map(h=>[h.p,h.rank]),[[100,1],[400,1],[200,3]]);
  assert.equal(rankHits(hits,"far")[0].p,200);
  assert.equal(rankHits(hits,"near")[0].p,100);
  assert.equal(scan(rows,"far","all",5).hits.length,1);
  assert.equal(scan(rows,"near","all",5).hits.length,2);
  assert.equal(scan(rows,"","all",0).hits.length,0);
  assert.equal(scan(rows,"","all",10).hits.length,4);
  assert.deepEqual(scan([],"","overlap",2).hits,[]);
  assert.throws(()=>scan(rows,"","all",11));
  // 100, 102, 106 form two overlapping windows at 5 bp. There is no 3-way match.
  tracks[32].coords.I=[106];
  const rsc=catalog.find(t=>t.i===32);
  const three=[...rows,rsc];
  assert.equal(scan(three,"","all",5).hits.length,0);
  const both=scan(three,"","each",5).hits;
  assert.equal(both.length,1);
  assert.deepEqual([both[0].start,both[0].end,both[0].mask],[102,106,rows[1].bit|rsc.bit]);
  assert.equal(scan(three,"","overlap",5).hits.length,4);
});

test("shared controls require opt-in and unassigned or missing calls never count as zero",()=>{
  const tracks=fixtureTracks();
  const {catalog,scan}=dyadModel({tracks,lengths:{I:1000}});
  const shared=catalog.filter(t=>t.pairing==="shared"),unpaired=catalog.filter(t=>!t.mock);
  assert.equal(shared.length,21);
  const one=scan(shared,"","all",0).hits[0];
  assert.deepEqual([one.n,one.paired,one.lo,one.hi],[21,0,null,null]);
  assert.equal(scan(shared,"far","all",0).hits.length,0);
  assert.equal(scan(shared,"far","all",0,null,true).hits[0].paired,21);
  assert.equal(scan(unpaired,"","all",0,null,true).hits[0].paired,0);
  assert.equal(scan(unpaired,"near","any",0,null,true).hits.length,0);
  tracks[6].coords.I=[];
  const h=scan(catalog,"matched","all",0).hits[0];
  assert.deepEqual([h.n,h.paired,h.lo,h.hi],[4,3,7,7]);
  assert.equal(scan(catalog,"far","all",0).hits.length,0);
});


test("individual leaders use only that enzyme's tracks and preserve genome-wide ties",()=>{
  const tracks=fixtureTracks();
  const {catalog,leaders,rankHits,scan}=dyadModel({tracks,lengths:{I:2000}});
  const names=[...new Set(catalog.map(t=>t.name))];
  for (const t of catalog) {
    const centre=140+names.indexOf(t.name)*150;
    tracks[t.i].coords.I=[centre,centre+50];
  }
  const singles=leaders(5);
  assert.equal(singles.length,names.length);
  for (const [i,{rows,best}] of singles.entries()) {
    assert.deepEqual(best.map(h=>h.p),[140+i*150,190+i*150]);
    assert.ok(best.every(h=>h.n===rows.length&&h.rank===1));
    assert.ok(rows.every(t=>t.name===names[i]));
  }
  assert.equal(scan(catalog,"","each",5).hits.length,0);
  const a=rankHits(scan(catalog,"","overlap",5).hits,"span",true);
  assert.equal(a[0].n,6);
  assert.equal(a[2].n,4);
});

test("non-overlap keeps the strongest interval, allows adjacent windows and never hides raw results",()=>{
  const {rankHits}=dyadModel({tracks:fixtureTracks(),lengths:{I:300,II:300}});
  const entry=(start,n,c="I")=>({c,start,end:start+5,p:start+2,span:5,n,paired:0});
  const list=[entry(24,7),entry(20,8),entry(21,9),entry(27,8),entry(21,9,"II")];
  const reduced=rankHits(list.slice(),"span",true);
  assert.deepEqual(reduced.map(h=>[h.c,h.start,h.rank,h.index]),[["I",21,1,0],["II",21,1,1],["I",27,3,2]]);
  assert.equal(rankHits(list.slice(),"span",false).length,5);
});

test("histone scope keeps all six Ct tracks together without inferring an 8 h mock",()=>{
  const {catalog,leaders}=dyadModel({tracks:fixtureTracks(),lengths:{I:2000}});
  const dm=catalog.filter(t=>t.histone==="dm");
  assert.deepEqual(dm.map(t=>t.i),[0,1,2,3,4,5]);
  assert.ok(dm.every(t=>t.name==="CtINO80ΔN"&&t.histoneName==="Drosophila"));
  assert.deepEqual(dm.map(t=>t.mock),[6,7,8,9,null,null]);
  for(const [hist,n] of [["dm",6],["hs",10],["sc",12],["",28]]){
    const rows=leaders(5,true,hist).flatMap(r=>r.rows);
    assert.equal(rows.length,n);
    assert.ok(rows.every(t=>!hist||hist===t.histone));
  }
});

test("per-enzyme scoring respects chosen rows, assigned controls, ranking and ties",()=>{
  const tracks=fixtureTracks();
  const {catalog,leaders,scan,rankHits,reverseScan,checkOrder}=dyadModel({tracks,lengths:{I:800}});
  const selection=catalog.slice(0,2);
  tracks[0].coords.I=[100,200,300];tracks[1].coords.I=[100,202,302];
  tracks[6].coords.I=[100,215,315];tracks[7].coords.I=[100,222,322];
  const options={selection,mode:"all",span:5,shared:false,filter:"",rank:"far"};
  assert.deepEqual(leaders(5,true,"dm",options)[0].best.map(h=>h.p),[200,300]);
  assert.deepEqual(leaders(5,true,"dm",{...options,rank:"near"})[0].best.map(h=>h.p),[100]);
  const check=reverseScan(selection,options);
  const ranked=rankHits(scan(selection,"","all",5).hits,"far",true);
  assert.equal(checkOrder(check,ranked,"far",true),true);
  ranked[0].rank=3;
  assert.equal(checkOrder(check,ranked,"far",true),false);
});

test("atlas menus keep global ties, exact coordinates, alternative windows and unranked bookmarks distinct",()=>{
  const {atlasOrder,annotation}=dyadModel({tracks:fixtureTracks(),lengths:{I:800,II:800},
    genes:{I:[[115,150,"+","A","A"],[121,170,"-","B","B"]]}});
  const loci=[{id:"a",c:"I",p:110,span:null},{id:"b",c:"I",p:120,span:3},
    {id:"c",c:"II",p:110,span:2},{id:"d",c:"I",p:311,span:1}];
  const hit=(c,p,rank)=>({c,p,start:p-1,end:p+1,rank});
  const hits=[hit("II",110,4),hit("I",120,4),hit("I",120,9),hit("I",111,10)];
  const {ranked,other,covering}=atlasOrder(loci,hits);
  assert.deepEqual([...ranked.keys()],["c","b"]);
  assert.equal(ranked.get("b"),hits[1]);
  assert.deepEqual(other.map(l=>l.id),["a","d"]);
  assert.equal(covering.get("a"),hits[3]);
  assert.equal(covering.has("d"),false);
  assert.match(annotation(loci[0]),/Chd1 reference.*Intergenic.*A and B/);
  assert.match(annotation(loci[1]),/Drosophila.*lies in A/);
  assert.deepEqual(atlasOrder(loci,[]).other,loci);
});

const mtRange={min:500,max:1000,side:"both",order:"far",target:0};
test("MT checks every eligible condition and all in-band calls without hiding nearer controls",()=>{
  const tracks=fixtureTracks();
  tracks[0].coords.I=[2500];tracks[1].coords.I=[2501];
  tracks[6].coords.I=[1499,1500,2000,2001,2502,3000,3500,3501];
  tracks[7].coords.I=[3001];
  const {catalog,mtScan}=dyadModel({tracks,lengths:{I:5000}});
  const find=(options={},span=1)=>mtScan(catalog.slice(0,2),"all",span,false,{...mtRange,...options});
  assert.equal(find({},0).hits.length,0);
  const [h]=find().hits;
  assert.deepEqual([h.n,h.p,h.span,h.lo,h.hi,h.mt.closer,h.mt.controls],[2,2500,1,500,1000,1,2]);
  assert.deepEqual(h.mt.pairs[0].choices.map(x=>x.delta),[-1000,1000,-500,500]);
  assert.equal(h.mt.pairs[0].closest,2502);
  assert.equal(find({nearestOnly:true}).hits.length,0);
  assert.equal(find({side:"left"}).hits.length,0);
  assert.equal(find({side:"right"}).hits[0].mt.pairs[0].choices[0].m,3500);
  assert.equal(find({order:"target",target:510}).hits[0].mt.pairs[0].choices[0].m,2000);
  for(const params of [{min:NaN},{min:1001},{max:10001},{min:1.5},{order:"target",target:499}])
    assert.equal(find(params).invalid,true);
  tracks[7].coords.I=[];
  assert.equal(find().hits.length,0);
});

test("MT scores the worst contributing gap or target error, with ties and coverage first",()=>{
  const tracks=fixtureTracks();
  for(const i of [0,1])tracks[i].coords.I=[2000,6000,10000,14000];
  tracks[2].coords.I=[14000];
  tracks[6].coords.I=[3000,6800,10800,14500];
  tracks[7].coords.I=[2700,6800,10800,14500];
  tracks[8].coords.I=[14500];
  const {catalog,mtScan,rankHits}=dyadModel({tracks,lengths:{I:18000}});
  const find=opts=>rankHits(mtScan(catalog.slice(0,3),"overlap",0,false,{...mtRange,...opts}).hits,"far");
  assert.deepEqual(find({}).map(h=>[h.p,h.rank]),[[14000,1],[6000,2],[10000,2],[2000,4]]);
  assert.deepEqual(find({order:"target",target:700}).map(h=>h.mt.worst),[200,100,100,300]);
  assert.equal(find({order:"target",target:600})[1].p,6000);
});

test("MT shared controls require opt-in and isolation uses the complete centred insert",()=>{
  const tracks=fixtureTracks();
  for(const i of [23,24])tracks[i].coords.I=[2000];
  tracks[31].coords.I=[1322,1323,2676,2677];
  const {catalog,mtScan}=dyadModel({tracks,lengths:{I:4000}});
  const group=catalog.filter(t=>[4,23,24].includes(t.i));
  const find=(opts={},shared=true)=>mtScan(group,"all",0,shared,{...mtRange,...opts}).hits;
  assert.equal(find({},false).length,0);
  const [h]=find({fit:true});
  assert.equal(h.n,2);assert.equal(h.mt.controls,1);
  assert.deepEqual(h.mt.pairs[0].choices.map(v=>v.delta),[-677,676]);
  assert.equal(find({isolated:true}).length,0);
  tracks[31].coords.I=[2676];
  assert.equal(find({isolated:true}).length,1);
  tracks[24].coords.I.push(2749);
  assert.equal(find({isolated:true}).length,0);
  tracks[24].coords.I[1]=2750;
  assert.equal(find({isolated:true}).length,1);
  for(const i of [23,24])tracks[i].coords.I=[700];
  tracks[31].coords.I=[1250];
  assert.equal(find({fit:true}).length,0);
});

test("visible MT pairs cover the Cartesian product once per track, including zero and both edges",()=>{
  const tracks=fixtureTracks();
  tracks[0].coords.I=[99,100,150,200,201];
  tracks[6].coords.I=[99,100,120,150,180,200,201];
  const {catalog,windowPairs}=dyadModel({tracks,lengths:{I:800}});
  const find=opts=>windowPairs([catalog[0]],"I",{start:100,end:200,w:101},{min:0,max:101,side:"both",...opts});
  const all=find({});
  assert.equal(all.total,15);
  assert.equal(all.dyads,3);
  const pages=[0,4,8,12].flatMap(i=>all.page(i,4));
  assert.deepEqual(pages.map(r=>[r.d,r.m]),[100,150,200].flatMap(d=>[100,120,150,180,200].map(m=>[d,m])));
  assert.equal(find({max:0}).total,3);
  assert.equal(find({min:100}).total,2);
  assert.equal(find({min:101}).total,0);
  assert.equal(find({side:"left"}).total,6);
  assert.equal(find({side:"right"}).total,6);
  assert.equal(find({nearestOnly:true}).total,3);
  assert.equal(find({min:20,max:20,nearestOnly:true}).total,0);
  assert.equal(find({max:102}).valid,false);
});

test("visible MT pairs respect shared control opt-in, aligned track masks and full chromosome lengths",()=>{
  const tracks=fixtureTracks();
  tracks[23].coords.I=[100,5000];tracks[24].coords.I=[100,6000];
  tracks[31].coords.I=[100,15001];
  const {catalog,windowPairs,scan}=dyadModel({tracks,lengths:{I:15001}});
  const rows=catalog.filter(t=>[23,24,4].includes(t.i));
  const options={min:0,max:15001,side:"both",shared:true};
  const query=(opts,aligned)=>windowPairs(rows,"I",{start:1,end:15001,w:15001},{...options,...opts},aligned);
  assert.equal(query({shared:false}).total,0);
  assert.equal(query({}).total,8);
  assert.equal(query({min:14901}).total,2);
  const aligned=scan(rows,"","overlap",0,null,true).hits;
  assert.equal(query({},aligned).total,4);
  assert.deepEqual(query({max:0},aligned).page(0,3).map(t=>t.i),[24,23]);
});

test("one location ranks dyad support independently of controls and counts each condition once",()=>{
  const tracks=fixtureTracks();
  tracks[0].coords.I=[1000,1050,2100];tracks[1].coords.I=[1000,2102];tracks[2].coords.I=[1002];tracks[4].coords.I=[1000];
  tracks[6].coords.I=[1500,1503,1510];tracks[7].coords.I=[1501];tracks[8].coords.I=[1512];
  const {catalog,windowPairs}=dyadModel({tracks,lengths:{I:3000}});
  const find=(anchor={},options={})=>windowPairs(catalog.filter(t=>[0,1,2,4].includes(t.i)),"I",{start:1,end:3000,w:3000},
    {min:0,max:3000,side:"both",anchor:{centre:2000,dyadTol:0,mockTol:0,...anchor},...options});
  const exact=find();
  assert.equal(exact.reference.ds.values[0],1000);
  assert.equal(exact.reference.d,1000);
  assert.equal(exact.reference.support,3);
  assert.equal(exact.reference.conditions,1);
  assert.deepEqual(exact.page(0,20).map(r=>[r.i,r.d,r.m]),[[0,1000,1500],[1,1000,null],[4,1000,null]]);
  const wider=find({mockTol:1,mock:1500});
  assert.equal(wider.reference.conditions,2);
  assert.equal(wider.reference.support,3);
  const none=find({mock:1500},{min:0,max:0});
  assert.equal(none.reference.conditions,0);
  assert.deepEqual(none.page(0,20).map(r=>r.d),[1000,1000,1000]);
  const all=find({dyad:1000,mock:1500,dyadTol:50,mockTol:12});
  assert.equal(all.reference.support,4);
  assert.equal(all.reference.conditions,3);
  assert.equal(all.reference.ms.counts.get(1500),3);
  assert.deepEqual(all.page(0,20).map(r=>r.d),[1000,1000,1002,1000]);
  assert.equal(find({dyad:1000,dyadTol:1}).reference.support,3);
  assert.equal(find({dyad:1000,dyadTol:2}).reference.support,4);
});

test("one location keeps the selected dyad separate and reports shared Chd1 support",()=>{
  const tracks=fixtureTracks();
  tracks[23].coords.I=[1000,1263];tracks[24].coords.I=[1000];tracks[31].coords.I=[1557];
  const {catalog,windowPairs}=dyadModel({tracks,lengths:{I:3000}});
  const find=shared=>windowPairs(catalog.filter(t=>[23,24].includes(t.i)),"I",{start:1,end:3000,w:3000},
    {min:0,max:3000,shared,side:"both",anchor:{centre:1000,dyadTol:0,mockTol:0}});
  assert.equal(find(false).reference.support,2);
  assert.equal(find(false).reference.conditions,0);
  assert.equal(find(true).reference.controls,1);
  assert.deepEqual(find(true).page(0,20).map(r=>[r.d,r.m]),[[1000,1557],[1000,1557]]);
});
