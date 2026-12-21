import { DatabaseSync } from "node:sqlite";
import { MonitorLogins } from "../worker/monitor-logins.mjs";
export function testRegistry(){
  const db=new DatabaseSync(":memory:");
  const store=new MonitorLogins({exec(q,...args){
    const stmt=db.prepare(q);
    if(q.startsWith("SELECT"))return {toArray:()=>stmt.all(...args)};
    stmt.run(...args);return {toArray:()=>[]};
  }});
  return {monitorLoginEvent:e=>store.apply(e),db};
}
