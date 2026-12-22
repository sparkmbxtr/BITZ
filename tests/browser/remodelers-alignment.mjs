// Exercise the actual explorer and change handlers with synthetic dyad calls.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {gzipSync} from "node:zlib";
import {REMODELERS_HTML} from "../../worker/remodelers-page.mjs";

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||"playwright-core");
const names=["50","100","high50","high100"].map(x=>"Ct_dN_"+x);
names.push("ctdn_50","ctdn_100",...names.map(n=>n.replace("Ct_dN","mock")),"extra_1","extra_2");
for(const set of ["hs","sc"]){
  for(const n of ["chd1","isw1a","isw1b","isw2"])names.push(n+"_"+set+"_lowad_3h",n+"_"+set+"_lowad");
  names.push("mock_"+set+"_lowad_control");
  if(set==="sc")names.push("rsc_sc_lowad","rsc_scz_lowad_3h");
  names.push("scino80_"+set+"_lowad_3h","scino80_"+set+"_lowad");
}
const tracks=names.map((path,i)=>({path:path+".bed",coords:{I:[1000+25*i]}}));
for(let i=0;i<6;i++)tracks[i].coords.I=[1000+i,3000+(i<3?0:10*i)];
const data={v:1,lengths:{I:5000},genes:{I:[]},tracks,loci:[{id:"A",c:"I",p:1001,name:"Intergenic",span:3,page:1}]};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
try{
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.route("**/*",route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==="/remodelers")return route.fulfill({contentType:"text/html",body:REMODELERS_HTML});
    if(path==="/api/remodeler-dyads")return route.fulfill({contentType:"application/octet-stream",body:gzipSync(JSON.stringify(data))});
    return route.fulfill({status:404});
  });
  await page.goto("http://localhost/remodelers");
  const $=q=>page.locator(q);
  await $("#lanes .lane").first().waitFor();
  await $('#hist [data-v="dm"]').click();
  assert.equal(await $("#lanes .lane").count(),6);
  await $("#matchSpan").selectOption("0");
  assert.equal(await $("#span").inputValue(),"0");
  assert.equal(await $("#lanes .lane").count(),3);
  assert.deepEqual(await $("#lanes .lane .teal").allTextContents(),["3,000","3,000","3,000"]);
  await $("#extraRows").check();
  assert.equal(await $("#lanes .contextRow").count(),3);
  await $("#matchMode").selectOption("all");
  assert.equal(await $("#lanes .lane").count(),0);
  assert.equal(await $("#axis svg").count(),0);
  assert.equal(await $("#reading").textContent(),"");
  assert.ok(await $("#save").isDisabled());
  await $("#matchSpan").selectOption("5");
  assert.equal(await $("#lanes .support").count(),6);
  await $("#screen > summary").click();
  await $("#screenSet").selectOption("4");
  await $("#span").selectOption("0");
  assert.equal(await $("#matchSpan").inputValue(),"0");
  assert.equal(await $("#lanes .lane").count(),0);
  await $("#span").selectOption("3");
  assert.equal(await $("#lanes .support").count(),4);
  assert.equal(await $("#locus").inputValue(),"A");
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
