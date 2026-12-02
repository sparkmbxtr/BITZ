import test from "node:test";
import assert from "node:assert/strict";
import {validateCalibrationData,calibrationPresentation} from "../worker/nucleosome-calibration.mjs";
import {validateActivities} from "../worker/nucleosome-controls.mjs";
import {validateSnapshot,publicSnapshot} from "../worker/nucleosome-progress.mjs";
import {INITIAL_SNAPSHOT} from "../worker/nucleosome-snapshot.mjs";
import {createFittedLayout} from "../worker/nucleosome-fit-layout.mjs";

const at="2026-01-02T12:00:00.000Z";
const ids=["exact_601_0pN","exact_601_12pN","matched_control_0pN","matched_control_12pN"];
function fixture(){
  const queued=id=>({id,cap:100000,step:0,status:"queued",samples:0,guards_pass:null,recorded_at:null,stop_reason:null});
  const runs=ids.map(queued);
  Object.assign(runs[0],{step:10000,status:"stopped",samples:501,guards_pass:true,recorded_at:at,stop_reason:"controller"});
  Object.assign(runs[1],{step:2400,status:"running",samples:121,guards_pass:true,recorded_at:at});
  return {version:1,partition:"calibration",dt_fs:1,sample_interval_steps:20,runs};
}
test("a controller-censored predecessor stays incomplete alongside the next active unit",()=>{
  const value=validateCalibrationData(fixture(),at),view=calibrationPresentation(value);
  assert.equal(view.complete,0);assert.equal(view.rows[0].status,"stopped");
  assert.equal(view.rows[0].label,"Stopped · incomplete");assert.equal(view.rows[0].percent,10);
  assert.equal(view.rows[1].percent,2.4);assert.equal(view.rows[2].percent,0);
  assert.match(view.summary,/1 running/);assert.match(view.summary,/2 queued/);assert.match(view.summary,/1 incomplete/);
});
test("queued rows cannot invent saved samples or guards",()=>{
  for(const patch of [{step:20},{samples:1},{guards_pass:true},{recorded_at:at},{stop_reason:"controller"}]){
    const value=fixture();Object.assign(value.runs[2],patch);assert.throws(()=>validateCalibrationData(value,at));
  }
});
test("a queued continuation retains the original stopped evidence and both display labels",()=>{
  const input=fixture();input.runs[0].resume_queued=true;
  const value=validateCalibrationData(input,at),view=calibrationPresentation(value);
  assert.deepEqual(value,input);assert.equal(view.complete,0);
  assert.equal(view.rows[0].status,"stopped");assert.equal(view.rows[0].percent,10);
  assert.equal(view.rows[0].label,"Stopped · incomplete · resume queued");
  assert.equal(view.rows[0].short_label,"Incomplete · queued");
  assert.match(view.summary,/1 incomplete/);assert.match(view.summary,/1 resume queued/);
  assert.equal(view.rows[1].label,"Running");assert.equal(view.rows[2].label,"Queued");
});
test("resume queued requires a boolean and an incomplete passing-guard controller stop",()=>{
  for(const flag of [null,"true",1,{}]){
    const value=fixture();value.runs[0].resume_queued=flag;
    assert.throws(()=>validateCalibrationData(value,at));
  }
  for(const patch of [{status:"running",stop_reason:null},{status:"completed",step:100000,samples:5001,stop_reason:null},
    {status:"queued",step:0,samples:0,guards_pass:null,recorded_at:null,stop_reason:null},
    {stop_reason:"guard",guards_pass:false},{step:100000,samples:5001}]){
    const value=fixture();Object.assign(value.runs[0],patch,{resume_queued:true});
    assert.throws(()=>validateCalibrationData(value,at));
  }
});
test("exact four IDs and the original 100000-step cap are required",()=>{
  for(const mutate of [v=>v.runs.pop(),v=>v.runs[0].id="other",v=>v.runs[2].id=v.runs[1].id,v=>v.runs[1].cap=200000]){
    const value=fixture();mutate(value);assert.throws(()=>validateCalibrationData(value,at));
  }
});
test("sample counts, guard boundaries and timestamps are checked",()=>{
  for(const patch of [{step:2401},{step:-20},{step:100020},{samples:120},{recorded_at:"invalid"},{recorded_at:"2026-01-03T00:00:00Z"},{guards_pass:false}]){
    const value=fixture();Object.assign(value.runs[1],patch);assert.throws(()=>validateCalibrationData(value,at));
  }
});
test("a guard stop and a passing-guard controller stop have distinct evidence",()=>{
  const value=fixture();value.runs[0].stop_reason="guard";assert.throws(()=>validateCalibrationData(value,at));
  value.runs[0].guards_pass=false;assert.equal(validateCalibrationData(value,at).runs[0].stop_reason,"guard");
});
test("one unit at a time, in the recorded order",()=>{
  const value=fixture();Object.assign(value.runs[2],{status:"running",samples:1,guards_pass:true,recorded_at:at});
  assert.throws(()=>validateCalibrationData(value,at));
  Object.assign(value.runs[1],{status:"queued",step:0,samples:0,guards_pass:null,recorded_at:null});
  assert.throws(()=>validateCalibrationData(value,at));
});
function resumedFixture(active=0){
  const value=fixture();
  value.runs.forEach(row=>Object.assign(row,{step:100000,status:"completed",samples:5001,guards_pass:true,recorded_at:at,stop_reason:null}));
  Object.assign(value.runs[active],{step:20000,status:"running",samples:1001});
  return value;
}
function separateContinuationFixture(){
  const value=resumedFixture();
  Object.assign(value.runs[0],{step:1200,status:"stopped",samples:61,stop_reason:"controller"});
  value.continuation={id:ids[0],cap:100000,step:20000,status:"running",samples:1001,
    guards_pass:true,recorded_at:at,stop_reason:null,checkpoint_step:1000};
  return value;
}
test("the current continuation drives the bar while the original stopped attempt stays exact",()=>{
  const input=separateContinuationFixture(),original=structuredClone(input);
  const value=validateCalibrationData(input,at),view=calibrationPresentation(value);
  assert.deepEqual(input,original);assert.deepEqual(value,original);
  assert.deepEqual(value.runs[0],original.runs[0]);
  assert.deepEqual(view.rows[0].original_attempt,original.runs[0]);
  assert.equal(view.rows[0].status,"running");assert.equal(view.rows[0].label,"Running · continued");
  assert.equal(view.rows[0].short_label,"Running");assert.equal(view.rows[0].percent,20);
  assert.equal(view.rows[0].samples,1001);assert.equal(view.complete,3);
  assert.equal(view.summary,"1 running · 3 complete");
  assert.match(view.rows[0].history,/checkpoint 1,000; original attempt stopped at 1,200 steps \(61 samples; guards passed/);
  const embedded=Function("return ("+calibrationPresentation.toString()+")")();
  assert.deepEqual(embedded(value),view);
});
test("continuation metadata requires the exact passing controller-stopped parent",()=>{
  for(const patch of [{id:ids[1]},{id:"other"},{checkpoint_step:0},{checkpoint_step:2000},
    {checkpoint_step:1020},{step:980,samples:50},{resume_queued:true},
    {status:"queued",step:0,samples:0,guards_pass:null,recorded_at:null},
    {recorded_at:"2026-01-02T11:00:00Z"},{samples:1000},{guards_pass:false},
    {recorded_at:"2026-01-03T00:00:00Z"},{cap:200000}]){
    const value=separateContinuationFixture();Object.assign(value.continuation,patch);
    assert.throws(()=>validateCalibrationData(value,at));
  }
  for(const patch of [{stop_reason:"guard",guards_pass:false},{resume_queued:true},
    {status:"completed",step:100000,samples:5001,stop_reason:null}]){
    const value=separateContinuationFixture();Object.assign(value.runs[0],patch);
    assert.throws(()=>validateCalibrationData(value,at));
  }
});
test("a separate continuation cannot create a second active unit or skip a queued unit",()=>{
  for(const row of [{status:"running",step:2000,samples:101,guards_pass:true,recorded_at:at,stop_reason:null},
    {status:"queued",step:0,samples:0,guards_pass:null,recorded_at:null,stop_reason:null}]){
    const value=separateContinuationFixture();Object.assign(value.runs[2],row);
    assert.throws(()=>validateCalibrationData(value,at));
  }
});
test("a new continuation stop remains incomplete and requires its own stop evidence",()=>{
  const input=separateContinuationFixture();
  Object.assign(input.continuation,{status:"stopped",stop_reason:"guard",guards_pass:false});
  const view=calibrationPresentation(validateCalibrationData(input,at));
  assert.equal(view.rows[0].label,"Stopped · incomplete · continued");
  assert.match(view.summary,/1 incomplete/);assert.equal(view.complete,3);
  input.continuation.guards_pass=true;assert.throws(()=>validateCalibrationData(input,at));
});
test("continuation completion needs saved cap evidence and retains the stopped parent",()=>{
  const input=separateContinuationFixture();input.continuation.status="completed";
  assert.throws(()=>validateCalibrationData(input,at));
  Object.assign(input.continuation,{step:100000,samples:5001});
  const value=validateCalibrationData(input,at),view=calibrationPresentation(value);
  assert.equal(view.complete,4);assert.equal(view.rows[0].label,"Complete · continued");
  assert.equal(value.runs[0].status,"stopped");assert.equal(value.runs[0].step,1200);
});
test("separate continuation survives validation, storage and protected response unchanged",()=>{
  const base=structuredClone(INITIAL_SNAPSHOT),calibration=separateContinuationFixture();
  calibration.runs.forEach(r=>r.recorded_at=base.information_updated_at);
  calibration.continuation.recorded_at=base.information_updated_at;
  const old=validateSnapshot(base);
  base.activities=[{label:"Calibration",detail:"Synthetic continuation.",state:"active",calibration_data:calibration}];
  const snapshot=validateSnapshot(base),response=publicSnapshot(snapshot,"automatic",Date.parse(base.information_updated_at));
  assert.deepEqual(response.activities,base.activities);assert.deepEqual(snapshot.activities,base.activities);
  for(const key of ["jobs","controls","stages","history","daily_progress_samples"])
    assert.deepEqual(snapshot[key],old[key]);
  base.activities[0].state="blocked";assert.throws(()=>validateSnapshot(base));
  base.activities[0].state="complete";assert.throws(()=>validateSnapshot(base));
});
test("a recorded earlier unit can resume after later units have completed",()=>{
  for(const active of [0,1,2]){
    const input=resumedFixture(active),value=validateCalibrationData(input,at),view=calibrationPresentation(value);
    assert.deepEqual(value,input);assert.equal(view.complete,3);
    assert.equal(view.rows[active].label,"Running");assert.equal(view.rows[active].percent,20);
    assert.match(view.summary,/1 running/);assert.match(view.summary,/3 complete/);
  }
});
test("a continuation cannot relax pending-unit order",()=>{
  const value=resumedFixture();
  Object.assign(value.runs[1],{step:0,status:"queued",samples:0,guards_pass:null,recorded_at:null});
  assert.throws(()=>validateCalibrationData(value,at));
});
test("recorded continuations still permit only one active unit",()=>{
  const value=resumedFixture();Object.assign(value.runs[2],{step:40000,status:"running",samples:2001});
  assert.throws(()=>validateCalibrationData(value,at));
});
test("an actually running continuation cannot retain a resume queued label",()=>{
  const value=resumedFixture();value.runs[0].resume_queued=true;
  assert.throws(()=>validateCalibrationData(value,at));
});
test("saved completion cannot turn a stopped run into a successful run",()=>{
  const value=fixture();Object.assign(value.runs[0],{step:100000,samples:5001});
  const view=calibrationPresentation(validateCalibrationData(value,at));
  assert.equal(view.rows[0].percent,100);assert.equal(view.rows[0].label,"Stopped · incomplete");assert.equal(view.complete,0);
  value.runs[1].step=100000;value.runs[1].samples=5001;assert.throws(()=>validateCalibrationData(value,at));
});
test("near-complete running progress remains below 100 percent",()=>{
  const value=fixture();value.runs[1].step=99980;value.runs[1].samples=5000;
  assert.equal(calibrationPresentation(validateCalibrationData(value,at)).rows[1].percent,99.98);
});
test("nested progress round-trips through the original publisher-compared activities",()=>{
  const base=structuredClone(INITIAL_SNAPSHOT),calibration=fixture();
  calibration.runs[0].resume_queued=true;
  calibration.runs.filter(r=>r.recorded_at).forEach(r=>r.recorded_at=base.information_updated_at);
  const old=validateSnapshot(base);base.activities=[{label:"Calibration",detail:"Synthetic saved progress.",state:"active",calibration_data:calibration}];
  const snapshot=validateSnapshot(base),response=publicSnapshot(snapshot,"automatic",Date.parse(base.information_updated_at));
  assert.deepEqual(response.activities,base.activities);assert.deepEqual(snapshot.jobs,old.jobs);
  assert.deepEqual(snapshot.stages,old.stages);assert.deepEqual(snapshot.history,old.history);
  assert.deepEqual(snapshot.daily_progress_samples,old.daily_progress_samples);
});
test("legacy activities remain exact and duplicate calibration payloads are rejected",()=>{
  const old=[{label:"Other work",detail:"Synthetic legacy activity.",state:"blocked"}];
  assert.deepEqual(validateActivities(old,at),old);
  const activity={label:"Calibration",detail:"Synthetic progress.",state:"active",calibration_data:fixture()};
  assert.throws(()=>validateActivities([activity,activity],at));
  assert.throws(()=>validateActivities([{...activity,state:"complete"}],at));
});
test("the embedded presentation function has no external dependencies",()=>{
  const embedded=Function("return ("+calibrationPresentation.toString()+")")();
  assert.deepEqual(embedded(fixture()),calibrationPresentation(fixture()));
  assert.equal(embedded(null).rows.length,0);
});
test("phone and short-screen layouts use one compact viewport",()=>{
  for(const [width,height,compact] of [[320,568,true],[390,844,true],[844,390,true],[1024,768,true],[1440,900,false],[3840,2160,false]]){
    const root={dataset:{},style:{setProperty(){}},hidden:false};
    const doc={querySelectorAll(){return[]},getElementById(){return root}};
    const win={innerWidth:width,innerHeight:height,addEventListener(){},requestAnimationFrame(){}};
    const layout=createFittedLayout(doc,win,()=>{});const config=layout.configuration();
    assert.equal(root.dataset.layout,"single");assert.equal(config.compact,compact);
  }
});
