// Runs inside the same serialized SQLite transaction as session issue/revocation.
// Only the public open/closed label is included on the sign-in form.
export function labPolicy(sql,event,now=Date.now()){
 const run=(q,...args)=>sql.exec(q,...args);
 const first=(q,...args)=>run(q,...args).toArray()[0];
 run("CREATE TABLE IF NOT EXISTS lab_policy(singleton INTEGER PRIMARY KEY,mode TEXT,epoch INTEGER)");
 run("INSERT OR IGNORE INTO lab_policy VALUES(1,'open',0)");
 run("CREATE TABLE IF NOT EXISTS lab_credential_tags(tag TEXT PRIMARY KEY,retired INTEGER NOT NULL)");
 run("CREATE TABLE IF NOT EXISTS lab_guest_marker(singleton INTEGER PRIMARY KEY,tag TEXT NOT NULL,proof TEXT NOT NULL,key_id TEXT NOT NULL)");
 run("CREATE TABLE IF NOT EXISTS lab_owner_marker(singleton INTEGER PRIMARY KEY,proof TEXT NOT NULL)");
 const owner=first("SELECT proof FROM lab_owner_marker WHERE singleton=1");
 const state=()=>first("SELECT mode,epoch FROM lab_policy WHERE singleton=1");
 const current=state();
 const {op,tag}=event;
 const valid=typeof tag==="string"&&/^[a-f0-9]{64}$/.test(tag);
 const retired=valid&&!!first("SELECT 1 FROM lab_credential_tags WHERE tag=? AND retired=1",tag);
 const keyId=event.keyId;
 const managed=typeof keyId==="string"&&/^[a-f0-9]{64}$/.test(keyId);
 const saved=managed?first("SELECT tag,proof FROM lab_guest_marker WHERE singleton=1 AND key_id=?",keyId):null;
 const matches=()=>!!saved&&saved.tag===tag&&saved.proof===event.proof;
 if(op==="lab-state")return {...current,separate:!!owner,available:managed?!!saved:valid&&!retired};
 if(op==="lab-owner-match")return !!owner&&owner.proof===event.proof;
 if(op==="lab-match")return managed&&valid&&!retired&&matches();
 if(op==="lab-admit"){
  if(current.mode!=="open"||!valid||retired||(managed&&!matches()))return false;
  run("INSERT OR IGNORE INTO lab_credential_tags VALUES(?,0)",tag);
  return true;
 }
 // The signed one-time GitHub job cannot open the lab, change the owner or issue sessions.
 if(op==="lab-prepare-once"||op==="lab-read-once"||op==="lab-apply-once"){
  if(!managed || current.mode==="stopped")return null;
  run("CREATE TABLE IF NOT EXISTS lab_dec23_once(singleton INTEGER PRIMARY KEY,epoch INTEGER,expires INTEGER,spki TEXT,pkcs TEXT)");
  const pending=first("SELECT * FROM lab_dec23_once WHERE singleton=1");
  if(op==="lab-prepare-once"){
   if(pending && !pending.pkcs)return null;
   if(pending && pending.expires>now && pending.epoch===current.epoch)return pending.spki;
   run("INSERT OR REPLACE INTO lab_dec23_once VALUES(1,?,?,?,?)",current.epoch,now+1800000,event.spki,event.pkcs);
   return event.spki;
  }
  if(!pending?.pkcs || pending.expires<=now || pending.epoch!==current.epoch)return null;
  if(op==="lab-read-once")return {key:pending.pkcs,epoch:pending.epoch,spki:pending.spki};
  if(event.epoch!==current.epoch||pending.spki!==event.spki||!valid||retired||
     typeof event.proof!=="string"||!/^[a-f0-9]{64}$/.test(event.proof))return null;
  run("UPDATE lab_credential_tags SET retired=1");
  run("INSERT OR REPLACE INTO lab_guest_marker VALUES(1,?,?,?)",tag,event.proof,keyId);
  run("INSERT OR REPLACE INTO lab_credential_tags VALUES(?,0)",tag);
  run("UPDATE monitor_sessions SET ended=?,reason='revoked' WHERE kind='lab' AND ended IS NULL",now);
  run("UPDATE lab_policy SET epoch=epoch+1 WHERE singleton=1");
  run("UPDATE lab_dec23_once SET pkcs=NULL,spki=NULL,expires=0");
  return state();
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
 if(op==="lab-save"){
  if(current.mode!=="owner"||event.epoch!==current.epoch||!managed||!valid||retired||
     typeof event.proof!=="string"||!/^[a-f0-9]{64}$/.test(event.proof))return null;
  if(saved?.tag===tag)return null;
  run("UPDATE lab_credential_tags SET retired=1");
  run("INSERT OR REPLACE INTO lab_guest_marker VALUES(1,?,?,?)",tag,event.proof,keyId);
  run("INSERT OR REPLACE INTO lab_credential_tags VALUES(?,0)",tag);
  run("UPDATE lab_policy SET epoch=epoch+1 WHERE singleton=1");
  return state();
 }
 if(op==="lab-stop"||op==="lab-disable"){
  if(event.epoch!==current.epoch||current.mode==="stopped")return null;
  if(op==="lab-disable"&&current.mode!=="open")return null;
  if(valid)run("INSERT OR IGNORE INTO lab_credential_tags VALUES(?,1)",tag);
  run("UPDATE lab_credential_tags SET retired=1");
  run("DELETE FROM lab_guest_marker");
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
