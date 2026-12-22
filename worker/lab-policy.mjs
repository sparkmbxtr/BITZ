// Runs inside the same serialized SQLite transaction as session issue/revocation.
// Only the public open/closed label is included on the sign-in form.
export function labPolicy(sql,event,now=Date.now()){
 const run=(q,...args)=>sql.exec(q,...args);
 const first=(q,...args)=>run(q,...args).toArray()[0];
 run("CREATE TABLE IF NOT EXISTS lab_policy(singleton INTEGER PRIMARY KEY,mode TEXT,epoch INTEGER)");
 run("INSERT OR IGNORE INTO lab_policy VALUES(1,'open',0)");
 run("CREATE TABLE IF NOT EXISTS lab_credential_tags(tag TEXT PRIMARY KEY,retired INTEGER NOT NULL)");
 const state=()=>first("SELECT mode,epoch FROM lab_policy WHERE singleton=1");
 const current=state();
 const {op,tag}=event;
 const valid=typeof tag==="string"&&/^[a-f0-9]{64}$/.test(tag);
 const retired=valid&&!!first("SELECT 1 FROM lab_credential_tags WHERE tag=? AND retired=1",tag);
 if(op==="lab-state")return {...current,available:valid&&!retired};
 if(op==="lab-admit"){
  if(current.mode!=="open"||!valid||retired)return false;
  run("INSERT OR IGNORE INTO lab_credential_tags VALUES(?,0)",tag);
  return true;
 }
 // Only the server-side viewer password handler can set viewerStop. Recheck
 // the active row and generation inside the transaction that closes the lab.
 const actor=first("SELECT kind FROM monitor_sessions WHERE digest=? AND ended IS NULL AND expires>?",event.digest,now);
 if(event.viewerStop){
  if(op!=="lab-stop"||actor?.kind!=="lab"||current.mode!=="open"||event.epoch!==current.epoch||!valid||retired)return null;
 }else if(actor?.kind!=="main")return null;
 if(op==="lab-stop"||op==="lab-disable"){
  if(event.epoch!==current.epoch||current.mode==="stopped")return null;
  if(op==="lab-disable"&&current.mode!=="open")return null;
  if(valid)run("INSERT OR IGNORE INTO lab_credential_tags VALUES(?,1)",tag);
  run("UPDATE lab_credential_tags SET retired=1");
  run("UPDATE monitor_sessions SET ended=?,reason='revoked' WHERE kind='lab' AND ended IS NULL",now);
  if(current.mode!=="stopped")run("UPDATE lab_policy SET mode=?,epoch=epoch+1 WHERE singleton=1",op==="lab-disable"?"owner":"stopped");
 }else{
  if(event.epoch!==current.epoch)return null;
  if(op==="lab-private"&&current.mode==="stopped"){
   run("UPDATE lab_policy SET mode='owner' WHERE singleton=1");
  }else if(op==="lab-open"&&current.mode==="owner"&&valid&&!retired){
   run("INSERT OR IGNORE INTO lab_credential_tags VALUES(?,0)",tag);
   run("UPDATE lab_policy SET mode='open' WHERE singleton=1");
  }else return null;
 }
 return state();
}
// Persist only a keyed rotation marker in private storage. Both secrets stay in Worker bindings.
export async function labTag(env){
 if(!env.LAB_PASSWORD?.trim()||!env.DASHBOARD_SESSION_SECRET)return null;
 const enc=new TextEncoder();
 const key=await crypto.subtle.importKey("raw",enc.encode(env.DASHBOARD_SESSION_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const canonical=env.LAB_PASSWORD.normalize("NFKC").replace(/[\p{Cf}\p{Z}\s]/gu,"").toLowerCase();
 const tag=await crypto.subtle.sign("HMAC",key,enc.encode("spark-lab-rotation-v1:"+canonical));
 return Array.from(new Uint8Array(tag),n=>n.toString(16).padStart(2,"0")).join("");
}
