export const LAB_GUEST_LIMIT=5;
// Runs inside the same serialized SQLite transaction as session issue/revocation.
// Only the public open/closed label is included on the sign-in form.
export function labPolicy(sql,event,now=Date.now()){
 const run=(q,...args)=>sql.exec(q,...args);
 const first=(q,...args)=>run(q,...args).toArray()[0];
 run("CREATE TABLE IF NOT EXISTS lab_policy(singleton INTEGER PRIMARY KEY,mode TEXT,epoch INTEGER)");
 run("INSERT OR IGNORE INTO lab_policy VALUES(1,'open',0)");
 run("CREATE TABLE IF NOT EXISTS lab_credential_tags(tag TEXT PRIMARY KEY,retired INTEGER NOT NULL)");
 run("CREATE TABLE IF NOT EXISTS lab_guest_marker(singleton INTEGER PRIMARY KEY,tag TEXT NOT NULL,proof TEXT NOT NULL,key_id TEXT NOT NULL)");
 // Slots can be reused. Password numbers in the login history cannot.
 run("CREATE TABLE IF NOT EXISTS lab_guest_slots(slot INTEGER PRIMARY KEY,number INTEGER UNIQUE NOT NULL)");
 if(!first("SELECT 1 FROM lab_guest_slots LIMIT 1")){
  const previous=run("SELECT singleton FROM lab_guest_marker ORDER BY singleton").toArray();
  previous.forEach(({singleton},i)=>run("INSERT INTO lab_guest_slots VALUES(?,?)",i+1,singleton));
 }
 run("CREATE TABLE IF NOT EXISTS lab_password_counter(id INTEGER PRIMARY KEY,last_number INTEGER NOT NULL)");
 if(!first("SELECT 1 FROM lab_password_counter WHERE id=1")){
  run("INSERT INTO lab_password_counter SELECT 1,COALESCE(MAX(singleton),0) FROM lab_guest_marker");
  // Only active sessions predate this change with an unambiguous managed password.
  if(first("SELECT 1 FROM lab_guest_marker WHERE singleton=1"))
   run("INSERT OR IGNORE INTO lab_login_method SELECT id,1 FROM monitor_sessions WHERE kind='lab' AND ended IS NULL AND expires>?",now);
 }
 run("CREATE TABLE IF NOT EXISTS lab_owner_marker(singleton INTEGER PRIMARY KEY,proof TEXT NOT NULL)");
 const owner=first("SELECT proof FROM lab_owner_marker WHERE singleton=1");
 const state=()=>first("SELECT mode,epoch FROM lab_policy WHERE singleton=1");
 const current=state();
 const {op,tag}=event;
 const valid=typeof tag==="string"&&/^[a-f0-9]{64}$/.test(tag);
 const retired=valid&&!!first("SELECT 1 FROM lab_credential_tags WHERE tag=? AND retired=1",tag);
 const keyId=event.keyId;
 const managed=typeof keyId==="string"&&/^[a-f0-9]{64}$/.test(keyId);
 // Keep the original marker as password 1. Never recycle numbers in the login history.
 const entries=managed?run("SELECT singleton AS number,tag,proof,slot FROM lab_guest_marker LEFT JOIN lab_guest_slots ON number=singleton WHERE key_id=? ORDER BY singleton",keyId).toArray():[];
 const saved=entries[0];
 const match=valid&&!retired&&entries.find(row=>row.tag===tag&&row.proof===event.proof);
 if(op==="lab-state")return {...current,separate:!!owner,available:managed?!!saved:valid&&!retired,
    ...(managed?{guestNumbers:entries.map(row=>row.number),guestSlots:entries.map(row=>row.slot)}:{})};
 if(op==="lab-owner-match")return !!owner&&owner.proof===event.proof;
 if(op==="lab-match")return !!match;
 if(op==="lab-admit"){
  if(current.mode!=="open"||!valid||retired||(managed&&!match))return false;
  run("INSERT OR IGNORE INTO lab_credential_tags VALUES(?,0)",tag);
  return managed?{number:match.number}:true;
 }
 // Recheck the active owner session in the same transaction as the access change.
 const actor=first("SELECT kind FROM monitor_sessions WHERE digest=? AND ended IS NULL AND expires>?",event.digest,now);
 // One-time migration while sharing is off. Never fall back to the main
 // account on a failed credential check or a missing signing key.
 if(op==="lab-owner-set"){
  if(owner||actor?.kind!=="main"||current.mode!=="owner"||event.epoch!==current.epoch||
     !valid||retired||first("SELECT 1 FROM lab_guest_marker WHERE tag=?",tag)||
     typeof event.proof!=="string"||!/^[a-f0-9]{64}$/.test(event.proof))return null;
  run("INSERT INTO lab_owner_marker VALUES(1,?)",event.proof);
  run("INSERT OR REPLACE INTO lab_credential_tags VALUES(?,1)",tag);
  run("UPDATE lab_policy SET epoch=epoch+1 WHERE singleton=1");
  return state();
 }
 if(actor?.kind!==(owner?"lab-owner":"main"))return null;
 if(op==="lab-remove"){
  const entry=entries.find(row=>row.number===event.number);
  if(!entry||current.mode!=="open"||event.epoch!==current.epoch)return null;
  run("INSERT OR REPLACE INTO lab_credential_tags VALUES(?,1)",entry.tag);
  run("DELETE FROM lab_guest_marker WHERE singleton=?",entry.number);
  run("DELETE FROM lab_guest_slots WHERE number=?",entry.number);
  run("UPDATE monitor_sessions SET ended=?,reason='revoked' WHERE kind='lab' AND ended IS NULL AND (id IN (SELECT session_id FROM lab_login_method WHERE number=?) OR id NOT IN (SELECT session_id FROM lab_login_method))",now,entry.number);
  if(entries.length===1)run("UPDATE lab_policy SET mode='owner',epoch=epoch+1 WHERE singleton=1");
  return state();
 }
 if(op==="lab-save"){
  const add=event.additional===true;
  if(current.mode!==(add?"open":"owner")||event.epoch!==current.epoch||!managed||!valid||retired||
     typeof event.proof!=="string"||!/^[a-f0-9]{64}$/.test(event.proof))return null;
  const slot=add?event.slot:1;
  if(add&&(!saved||entries.length>=LAB_GUEST_LIMIT||entries.map(row=>row.number).join(",")!==event.existing||
     !Number.isInteger(slot)||slot<1||slot>LAB_GUEST_LIMIT||entries.some(row=>row.slot===slot)))return null;
  if(first("SELECT 1 FROM lab_guest_marker WHERE tag=?",tag))return null;
  if(!add){
   run("UPDATE lab_credential_tags SET retired=1");
   run("DELETE FROM lab_guest_marker");
   run("DELETE FROM lab_guest_slots");
  }
  run("UPDATE lab_password_counter SET last_number=last_number+1 WHERE id=1");
  run("INSERT INTO lab_guest_marker SELECT last_number,?,?,? FROM lab_password_counter WHERE id=1",tag,event.proof,keyId);
  run("INSERT INTO lab_guest_slots SELECT ?,last_number FROM lab_password_counter WHERE id=1",slot);
  run("INSERT OR REPLACE INTO lab_credential_tags VALUES(?,0)",tag);
  if(!add)run("UPDATE lab_policy SET epoch=epoch+1 WHERE singleton=1");
  return state();
 }
 if(op==="lab-stop"||op==="lab-disable"){
  if(event.epoch!==current.epoch||current.mode==="stopped")return null;
  if(op==="lab-disable"&&current.mode!=="open")return null;
  if(valid)run("INSERT OR IGNORE INTO lab_credential_tags VALUES(?,1)",tag);
  run("UPDATE lab_credential_tags SET retired=1");
  run("DELETE FROM lab_guest_marker");
  run("DELETE FROM lab_guest_slots");
  run("UPDATE monitor_sessions SET ended=?,reason='revoked' WHERE kind='lab' AND ended IS NULL",now);
  if(current.mode!=="stopped")run("UPDATE lab_policy SET mode=?,epoch=epoch+1 WHERE singleton=1",op==="lab-disable"?"owner":"stopped");
 }else{
  if(event.epoch!==current.epoch)return null;
  if(op==="lab-private"&&current.mode==="stopped"){
   run("UPDATE lab_policy SET mode='owner' WHERE singleton=1");
  }else if(op==="lab-open"&&current.mode==="owner"&&(managed?!!saved:valid&&!retired)){
   if(!managed)run("INSERT OR IGNORE INTO lab_credential_tags VALUES(?,0)",tag);
   run("UPDATE lab_policy SET mode='open' WHERE singleton=1");
  }else return null;
 }
 return state();
}
// Credentials never enter the registry. A private key authenticates exact
// input, while the separate rotation marker retires case/spacing variants.
async function keyed(secret,context,value){
 const enc=new TextEncoder();
 const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const mac=await crypto.subtle.sign("HMAC",key,enc.encode(context+":"+value));
 return Array.from(new Uint8Array(mac),n=>n.toString(16).padStart(2,"0")).join("");
}
export async function labTag(env,phrase=env.LAB_PASSWORD){
 if(!phrase?.trim()||!env.DASHBOARD_SESSION_SECRET)return null;
 const canonical=phrase.normalize("NFKC").replace(/[\p{Cf}\p{Z}\s]/gu,"").toLowerCase();
 return canonical?keyed(env.DASHBOARD_SESSION_SECRET,"spark-lab-rotation-v1",canonical):null;
}
export function managedLab(env){
 return !env.LAB_PASSWORD&&typeof env.LAB_GUEST_KEY==="string"&&/^[a-f0-9]{64}$/.test(env.LAB_GUEST_KEY);
}
export async function labKeyId(env){
 return managedLab(env)?keyed(env.LAB_GUEST_KEY,"spark-lab-key-v1","id"):null;
}
export async function labCandidate(env,phrase){
 if(!managedLab(env))return null;
 return {keyId:await labKeyId(env),tag:await labTag(env,phrase),
  proof:await keyed(env.LAB_GUEST_KEY,"spark-lab-exact-v1",phrase)};
}

export async function ownerProof(env,value){
 if(typeof value!=="string"||!value.trim()||value.length>256||!env.DASHBOARD_SESSION_SECRET||
    (value!==value.toLowerCase()&&value!==value.toUpperCase()))return null;
 return keyed(env.DASHBOARD_SESSION_SECRET,"spark-lab-credential-v1",value.toLowerCase());
}
