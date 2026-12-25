// Access tokens stay in the HttpOnly cookie. The private database uses a digest,
// and the owner panel sees a different, non-authorizing public row ID.
import {labPolicy} from "./lab-policy.mjs";
const day=86400000;
export class MonitorLogins {
  constructor(sql) {
    this.sql=sql;
    sql.exec(`CREATE TABLE IF NOT EXISTS monitor_sessions (
      digest TEXT PRIMARY KEY, id TEXT UNIQUE NOT NULL, kind TEXT NOT NULL, device TEXT NOT NULL,
      started INTEGER NOT NULL, seen INTEGER NOT NULL, expires INTEGER NOT NULL,
      ended INTEGER, reason TEXT, attempts INTEGER DEFAULT 0, reset_at INTEGER DEFAULT 0)`);
    sql.exec("CREATE TABLE IF NOT EXISTS monitor_session_policy (id INTEGER PRIMARY KEY, legacy_cutoff INTEGER NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS lab_login_method(session_id TEXT PRIMARY KEY NOT NULL,number INTEGER NOT NULL)");
  }
  apply(e,now=Date.now()) {
    const exec=(statement,...args)=>this.sql.exec(statement,...args);
    const get=(statement,...args)=>exec(statement,...args).toArray()[0];
    const find=()=>get("SELECT * FROM monitor_sessions WHERE digest=?",e.digest);
    if(e.op==="lab-limit"||e.op==="lab-success"){
      exec("CREATE TABLE IF NOT EXISTS lab_limits(bucket TEXT PRIMARY KEY, attempts INTEGER, until_ms INTEGER)");
      exec("DELETE FROM lab_limits WHERE until_ms<=?",now);
      if(e.op==="lab-success"){exec("DELETE FROM lab_limits WHERE bucket=?",e.digest);return true;}
      exec("INSERT INTO lab_limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1",e.digest,now+900000);
      return get("SELECT attempts FROM lab_limits WHERE bucket=?",e.digest).attempts<=8;
    }
    if(["lab-owner-set","lab-owner-match","lab-state","lab-save","lab-remove","lab-match","lab-disable","lab-stop","lab-private","lab-open"].includes(e.op))return labPolicy(this.sql,e,now);
    let r=find();
    const prune=()=>{
      exec("DELETE FROM monitor_sessions WHERE started < ?",now-30*day);
      exec("DELETE FROM lab_login_method WHERE session_id NOT IN (SELECT id FROM monitor_sessions)");
    };
    const insert=(kind)=>{
      prune();
      exec(`INSERT INTO monitor_sessions(digest,id,kind,device,started,seen,expires)
        VALUES(?,?,?,?,?,?,?)`,e.digest,crypto.randomUUID(),kind,e.device,kind==="lab"?now:e.expires-7*day,now,e.expires);
      r=find();
    };
    if(e.op==="start"){
      if(r || !["main","additional","guest","lab","lab-owner"].includes(e.kind) || e.expires<=now)return null;
      const admission=e.kind==="lab"?labPolicy(this.sql,{op:"lab-admit",tag:e.tag,keyId:e.keyId,proof:e.proof},now):true;
      if(!admission)return null;
      if(e.kind==="lab-owner"&&!labPolicy(this.sql,{op:"lab-owner-match",proof:e.proof},now))return null;
      insert(e.kind);
      if(admission.number)exec("INSERT INTO lab_login_method VALUES(?,?)",r.id,admission.number);
      if(e.previous && e.previous!==e.digest)
        exec("UPDATE monitor_sessions SET ended=?,reason='replaced' WHERE digest=? AND ended IS NULL AND expires>?",now,e.previous,now);
    }
    if(!r && e.legacy && e.op==="visit" && e.expires>now){
      const cutoff=get("SELECT legacy_cutoff FROM monitor_session_policy WHERE id=1")?.legacy_cutoff || 0;
      if(e.expires-7*day<=cutoff)return null;
      insert("legacy"); // An old cookie never proves which password was used.
    }
    if(!r || r.ended!==null || r.expires<=now)return null;
    if(e.op==="logout"){
      exec("UPDATE monitor_sessions SET ended=?,reason='signed out' WHERE digest=?",now,e.digest);
      return true;
    }
    if(e.op==="visit" || e.op==="start"){
      if(now-r.seen>=60000)exec("UPDATE monitor_sessions SET seen=? WHERE digest=?",now,e.digest);
      return {id:r.id,owner:r.kind==="main",...(r.kind==="lab-owner"?{labOwner:true}:{}),...(r.kind==="lab"?{lab:true}:{})};
    }
    const labOnly=r.kind==="lab-owner";
    if(!labOnly&&r.kind!=="main")return null;
    const separate=labPolicy(this.sql,{op:"lab-state"},now).separate;
    // The filter is a fixed SQL fragment, never request input.
    const scope=labOnly?"kind IN ('lab','lab-owner')":separate?"kind NOT IN ('lab','lab-owner')":"1";
    if(e.op==="list"){
      prune();
      return exec("SELECT id,kind,device,started,seen,expires,ended,reason,number FROM monitor_sessions LEFT JOIN lab_login_method ON session_id=id WHERE "+scope+" ORDER BY started DESC,id DESC").toArray()
        .map(({number,...row})=>({...row,...(number?{labPasswordNumber:number}:{}),current:row.id===r.id,state:row.reason || (row.expires<=now?"expired":"active")}));
    }
    if(e.op==="attempt"){
      if(r.reset_at>now && r.attempts>=5)return false;
      const reset=r.reset_at<=now;
      exec("UPDATE monitor_sessions SET attempts=?,reset_at=? WHERE digest=?",reset?1:r.attempts+1,reset?now+60000:r.reset_at,e.digest);
      return true;
    }
    if(e.op==="end"){
      if(e.target===r.id)return null;
      if(e.target==="lab-guests"){
        if(separate&&!labOnly)return null;
        exec("UPDATE monitor_sessions SET ended=?,reason='revoked' WHERE kind='lab' AND ended IS NULL AND expires>?",now,now);
      }else if(e.target==="others"){
        if(!labOnly)exec("INSERT OR REPLACE INTO monitor_session_policy(id,legacy_cutoff) VALUES(1,?)",now);
        exec("UPDATE monitor_sessions SET ended=?,reason='revoked' WHERE "+scope+" AND id<>? AND ended IS NULL AND expires>?",now,r.id,now);
      }else{
        const target=get("SELECT id FROM monitor_sessions WHERE "+scope+" AND id=? AND ended IS NULL AND expires>?",e.target,now);
        if(!target)return null;
        exec("UPDATE monitor_sessions SET ended=?,reason='revoked' WHERE id=?",now,e.target);
      }
      exec("UPDATE monitor_sessions SET attempts=0,reset_at=0 WHERE digest=?",e.digest);
      return true;
    }
    return null;
  }
}

export function deviceLabel(req) {
  const ua=req.headers.get("User-Agent")||"";
  const browser=/Edg[AiOS]*\//.test(ua)?"Edge":/Firefox|FxiOS/.test(ua)?"Firefox":/Chrome|CriOS/.test(ua)?"Chrome":
    /Safari/.test(ua)?"Safari":"Browser";
  const os=/iPhone/.test(ua)?"iPhone":/iPad/.test(ua)?"iPad":/Android/.test(ua)?"Android":
    /Windows/.test(ua)?"Windows":/Macintosh/.test(ua)?"macOS":/Linux/.test(ua)?"Linux":"Unknown device";
  return browser+" · "+os;
}
export async function trackLogin(env,entry){
  const registry=env.MONITOR_LOGINS || env.CONTEXT_LOG?.getByName("nucleosome-progress");
  if(!registry)throw new Error("Session registry unavailable");
  return registry.monitorLoginEvent(entry);
}
