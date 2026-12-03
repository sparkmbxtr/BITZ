const IDS=["initial_scout_exact_601_2pN","initial_scout_matched_control_2pN","initial_scout_exact_601_5pN","initial_scout_matched_control_5pN","initial_scout_exact_601_12pN","initial_scout_matched_control_12pN"];
export function validateForceScouts(value,observedAt){
  const reject=()=>{throw Error("Exploratory force scouts rejected")};
  if(!value||value.version!==1||value.partition!=="exploratory"||value.dt_fs!==1||value.sample_interval_steps!==20
    ||value.opening_labels_unvalidated!==true||value.physical_validation_complete!==false||value.heldout_released!==false||value.refinement_released!==false
    ||!Array.isArray(value.runs)||value.runs.length!==6||!Number.isFinite(Date.parse(observedAt)))reject();
  const runs=IDS.map(id=>{
    const matches=value.runs.filter(r=>r?.id===id),r=matches[0];
    if(matches.length!==1||r.cap!==100000||!Number.isInteger(r.step)||r.step<0||r.step>100000||r.step%20
      ||!Number.isInteger(r.samples)||!["queued","running","completed","stopped"].includes(r.status)||![true,false,null].includes(r.guards_pass))reject();
    if(r.status==="queued"){
      if(r.step!==0||r.samples!==0||r.guards_pass!==null||r.recorded_at!==null||r.stop_reason!==null)reject();
    }else{
      if(r.samples!==r.step/20+1||typeof r.guards_pass!=="boolean"||typeof r.recorded_at!=="string"||r.recorded_at.length>40
        ||!Number.isFinite(Date.parse(r.recorded_at))||Date.parse(r.recorded_at)>Date.parse(observedAt))reject();
      if(r.status==="stopped"){
        if(!["guard","controller","resource","integrity"].includes(r.stop_reason)||(r.stop_reason==="guard")!==!r.guards_pass)reject();
      }else if(!r.guards_pass||r.stop_reason!==null||(r.status==="completed"&&r.step!==100000)||(r.status==="running"&&r.step===100000))reject();
    }
    return {id,cap:100000,step:r.step,status:r.status,samples:r.samples,guards_pass:r.guards_pass,recorded_at:r.recorded_at,stop_reason:r.stop_reason};
  });
  if(runs.filter(r=>r.status==="running").length>1)reject();
  for(let i=1;i<runs.length;i++)if(runs[i].status!=="queued"&&runs.slice(0,i).some(r=>r.status!=="completed"))reject();
  return {version:1,partition:"exploratory",dt_fs:1,sample_interval_steps:20,opening_labels_unvalidated:true,physical_validation_complete:false,heldout_released:false,refinement_released:false,runs};
}
export function forceScoutPresentation(value){
  if(!value?.runs)return {rows:[],summary:"Awaiting force scouts"};
  const labels={queued:"Queued",running:"Running",completed:"Complete",stopped:"Stopped · incomplete"};
  const counts={queued:0,running:0,completed:0,stopped:0};value.runs.forEach(r=>counts[r.status]++);
  return {summary:[counts.running&&counts.running+" running",counts.completed&&counts.completed+" complete",counts.queued&&counts.queued+" queued",counts.stopped&&counts.stopped+" incomplete"].filter(Boolean).join(" · "),rows:value.runs.map(r=>({...r,name:(r.id.includes("matched_control")?"Matched":"601")+" · "+r.id.match(/_(\d+)pN$/)[1]+" pN",short_name:(r.id.includes("matched_control")?"Ctrl":"601")+" "+r.id.match(/_(\d+)pN$/)[1]+"pN",label:labels[r.status],short_label:labels[r.status],percent:r.step/1000,time_ps:r.step/1000,duration_ps:100}))};
}
export const FORCE_SCOUT_CSS=String.raw`
#content .calibration-grid.force-scout-grid{grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}
#content .calibration-grid.force-scout-grid .calibration-name{font-size:12px}
#content[data-layout-density="2"] .force-scout-grid,#content[data-layout-density="3"] .force-scout-grid{gap:8px}
@media(max-width:900px){#content .calibration-grid.force-scout-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:520px){#content .calibration-grid.force-scout-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-height:500px) and (min-width:701px){#content[data-has-force-scouts="true"] #calibration-runs{grid-template-columns:repeat(4,minmax(0,1fr))}}
#content[data-has-force-scouts="true"] .progress-pane{grid-template-rows:max-content max-content max-content}
#content .scout-name-short,#content .calibration-name-short{display:none}
@media(max-width:1100px),(max-height:780px){
 #content[data-has-force-scouts="true"] .stage-details{display:none!important}
 #content[data-has-force-scouts="true"] .completed-runs{height:clamp(110px,23dvh,218px)}
 #content .force-scout-grid .scout-name-full{display:none}
 #content .force-scout-grid .scout-name-short{display:inline}
 #content .force-scout-grid .calibration-name,#content .force-scout-grid .calibration-stats{font-size:12px!important}
 #content .force-scout-grid .calibration-run-title{gap:1px}
 #content #force-scout-panel .calibration-body{padding:4px 6px}
 #content .calibration-grid.force-scout-grid{gap:5px 8px}
}
@media(max-width:1100px),(max-height:780px){
 #content[data-has-force-scouts="true"] #calibration-panel .calibration-name-full{display:none}
 #content[data-has-force-scouts="true"] #calibration-panel .calibration-name-short{display:inline}
 #content[data-has-force-scouts="true"] #calibration-panel .calibration-run-state,#content[data-has-force-scouts="true"] #calibration-panel .calibration-note{display:none}
 #content[data-has-force-scouts="true"] #calibration-panel .calibration-name,#content[data-has-force-scouts="true"] #calibration-panel .calibration-stats{font-size:12px!important}
 #content[data-has-force-scouts="true"] #calibration-panel .panel-hint{display:inline;font-size:12px}
 #content[data-has-force-scouts="true"] #calibration-panel .panel-title{font-size:0}
 #content[data-has-force-scouts="true"] #calibration-panel .panel-title::after{content:"Calibration · 100 ps";font-size:12px}
}
@media(max-height:500px) and (min-width:701px){
 #content[data-has-force-scouts="true"] #force-scout-panel .calibration-run-state,#content[data-has-force-scouts="true"] #force-scout-panel .calibration-note{display:none}
 #content[data-has-force-scouts="true"] #force-scout-panel .panel-hint{display:inline;font-size:12px}
}
`;

