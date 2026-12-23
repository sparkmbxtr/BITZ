import { ownerProof, labTag, labCandidate, labKeyId } from "./lab-policy.mjs";
import { deviceLabel, trackLogin } from "./monitor-logins.mjs";
import { passwordVerifierReady, scopedDashboardSession, verifyPassword } from "../lib/dashboard-auth.ts";
import { ADDITIONAL_ENROLLMENT, verifyExtraMonitorPassword, guestConfigured, addGuestAccess } from "./monitor-extra-password.mjs";

export const monitorSession = scopedDashboardSession("__Host-spark_nucleosome_week", "spark-nucleosome-week-v1", 7);
const headers = { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin" };
// Shared cookie name replaces the previous browser login. Distinct scopes prevent a lab
// guest from obtaining any monitor, pilot or dashboard authorization.
export const labSession = scopedDashboardSession("__Host-spark_nucleosome_week", "spark-lab-only-v1", 1/3);
const labOwnerSession = scopedDashboardSession("__Host-spark_nucleosome_week", "spark-lab-owner-v1", 7);
async function priorSession(request,secret){
 return await monitorSession.identify(request,secret)||await labSession.identify(request,secret)||await labOwnerSession.identify(request,secret);
}
export async function labOwnerIdentity(request,env){
 if(new URL(request.url).hostname!=="spark.bioengineering.workers.dev"||!env.DASHBOARD_SESSION_SECRET)return null;
 const token=await labOwnerSession.identify(request,env.DASHBOARD_SESSION_SECRET);
 if(!token||token.legacy)return null;
 const active=await trackLogin(env,{...token,op:"visit",device:deviceLabel(request)});
 return active?.labOwner?{...token,...active,owner:true}:null;
}
export async function matchesLabOwner(env,password){
 const proof=await ownerProof(env,password);
 return !!proof&&await trackLogin(env,{op:"lab-owner-match",proof})===true;
}
export const monitorPasswordCasePolicy = "saved-lowercase-or-uppercase-v1";

export async function verifyMonitorPassword(supplied, hash) {
  if (typeof supplied !== "string") return false;
  const password = supplied.normalize("NFKC").replace(/[\p{Cf}\p{Z}\s]/gu, "");
  if (!password || password.length > 256) return false;
  // The existing verifier may have been saved from either keyboard case.
  // Keep the verifier private and check each spelling instead of forcing an
  // uppercase input against a possibly lowercase saved verifier.
  const variants = [...new Set([password, password.toUpperCase(), password.toLowerCase()])];
  const matches = await Promise.all(variants.map(value => verifyPassword(value, hash)));
  return matches.some(Boolean);
}

function configuration(env) {
  const hash = env.NUCLEOSOME_PASSWORD_HASH || env.DASHBOARD_PASSWORD_HASH || "";
  const secret = env.DASHBOARD_SESSION_SECRET || "";
  // Reuse the existing framework's verifier and signing key. The monitor must
  // not add a new key-length policy that rejects an already configured device.
  const verifierReady = typeof hash === "string" && passwordVerifierReady(hash);
  const signingReady = typeof secret === "string" && secret.length > 0;
  return { hash, secret, verifierReady, signingReady, configured: verifierReady && signingReady };
}

export async function monitorIdentity(request, env) {
  const config=configuration(env);
  if(!config.configured)return null;
  const token=await monitorSession.identify(request,config.secret);
  if(!token)return null;
  const active=await trackLogin(env,{...token,op:"visit",device:deviceLabel(request)});
  return active && !active.lab && !active.labOwner ? {...token,...active} : null;
}

export async function monitorAuthorized(request,env) {
  try {return Boolean(await monitorIdentity(request,env));} catch {return false;}
}

export async function manageLogins(request,env){
  const reply=(data,status=200)=>Response.json(data,{headers,status});
  try {
    const self=await monitorIdentity(request,env)||await labOwnerIdentity(request,env);
    if(!self)return reply({error:"Sign in again."},401);
    if(!self.owner)return reply({error:"Access denied."},403);
    const act=(op,fields={})=>trackLogin(env,{op,digest:self.digest,...fields});
    if(request.method==="GET"){
      const rows=await act("list");
      return rows ? reply({rows,guestReady:self.labOwner||await guestConfigured(env)}) : reply({error:"Sign in again."},401);
    }
    if(request.method!=="POST")return reply({error:"Method not allowed."},405);
    if(request.headers.get("origin")!==new URL(request.url).origin)return reply({error:"Origin rejected."},403);
    if(request.headers.get("content-type")?.split(";",1)[0]!=="application/json")return reply({error:"JSON required."},415);
    if(!await act("attempt"))return reply({error:"Wait a minute before trying again."},429);
    const body=await readLoginFields(request,"application/json");
    if(!body || typeof body.target!=="string" || (!["others","add-guest","lab-guests"].includes(body.target) && !/^[a-f0-9-]{36}$/.test(body.target)))
      return reply({error:"Select a session."},400);
    if(body.target===self.id)return reply({error:"Use Sign out to end this session."},400);
    if(!(self.labOwner?await matchesLabOwner(env,body.password):await verifyMonitorPassword(body.password,configuration(env).hash)))
      return reply({error:"Access password not accepted."},403);
    if(body.target==="add-guest"){
      if(self.labOwner)return reply({error:"Access denied."},403);
      if(await guestConfigured(env))return reply({error:"Guest access is already configured."},409);
      if(typeof body.guest!=="string" || !body.guest.trim() || body.guest.length>256
        || await verifyMonitorPassword(body.guest,configuration(env).hash)
        || await matchesLabOwner(env,body.guest)
        || await verifyExtraMonitorPassword(body.guest,env))
        return reply({error:"Choose a separate guest password."},400);
      const current=await monitorIdentity(request,env);
      if(!current?.owner)return reply({error:"Sign in again."},401);
      return await addGuestAccess(env,body.guest) ? reply({created:true}) : reply({error:"Guest access was not changed."},409);
    }
    return await act("end",{target:body.target}) ? reply({ended:true}) : reply({error:"That session is no longer active."},409);
  }catch{return reply({error:"Login records unavailable."},503);}
}

export const LAB_RELEASE="32788574411d207b1f07703e3430020e1cc94305d6a857c80ac0df432210dfbd";
const PREVIOUS_LAB_RELEASE="05a0935a7e94975e56b15b55dd29897460374a969e8450b9c54ceb34153352b3";
// Keep the installed version available while the owner uploads the updated private viewer.
async function installedLab(env){
  const store=env.CONTEXT_LOG?.getByName("nucleosome-progress");
  for(const revision of [LAB_RELEASE,PREVIOUS_LAB_RELEASE]){
    if(await store?.hasLab?.(revision))return revision;
  }
  return null;
}
export async function readLabStatus(env){
  const tag=await labTag(env);
  const state=await trackLogin(env,{op:"lab-state",tag,keyId:await labKeyId(env)});
  if(!state)throw Error("Unavailable");
  const revision=await installedLab(env),ready=!!revision;
  return {...state,revision,ready,enabled:state.mode==="open"&&ready&&state.available};
}
export function accessLabel(state){
 return state?.enabled?"Access Status: Restricted":"Access Status: PAGE REMOVED";
}
export async function passwordPage(request,env){
 let state=null;
 try{state=await readLabStatus(env)}catch{/* A model outage must not disrupt SPARK. */}
 return loginPage(request,true,state);
}
export function loginPage(request, configured = true, state=null, controls="") {
  const path = new URL(request.url).pathname;
  const labPage=path==="/lab"||path.startsWith("/lab/");
  const panelTitle = labPage ? "Transformation Lab" : path === "/remodelers" ? "Remodelers vs mock" : "";
  const action = path==="/lab/owner"?"/api/nucleosome-auth?view=lab-owner":labPage ? "/api/nucleosome-auth?view=lab" : path === "/remodelers" ? "/api/nucleosome-auth?view=remodelers" :
    path === "/endeavors" ? "/api/nucleosome-auth?view=endeavors" : "/api/nucleosome-auth";
  const incorrect = new URL(request.url).searchParams.get("login") === "incorrect";
  const refresh = new URL(request.url).searchParams.get("login") === "refresh";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="same-origin"><title>SPARK BMC-LMU · Monitor access</title><style>
  *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#101216;color:#e6e9ee;font:15px ui-monospace,SFMono-Regular,monospace;padding:24px}main{width:min(100%,420px);border:1px solid #343a43;border-radius:12px;padding:32px}h1{font-size:20px;line-height:1.5}p{color:#a8b0bd;line-height:1.6}label{display:block;margin:24px 0 8px}input,button{font:inherit;width:100%;padding:13px;border:1px solid #46505e;border-radius:6px}input{background:#191d24;color:#fff;font-size:16px;min-width:0}input::placeholder{font-size:clamp(11px,3.55vw,15px);color:#c6d8d1;opacity:1}@media(max-width:410px){body{padding:12px}main{padding:18px}}button{margin-top:16px;background:#86c99a;color:#102018;cursor:pointer}.error{color:#efb38a}small{display:block;color:#a8b0bd;margin-top:20px;line-height:1.6}
  </style></head><body><main>${panelTitle ? `<p>SPARK BMC-LMU</p><h1>${panelTitle}</h1><p>Enter the access password.</p>` : ""}
  ${!configured ? '<p class="error">Access configuration is unavailable. Please contact the page owner.</p>' : `${incorrect ? '<p class="error" role="alert">Password not accepted. Please try again.</p>' : refresh ? '<p class="error" role="alert">The login page has been refreshed. Please enter the password again.</p>' : ''}<form action="${action}" method="post">${panelTitle ? '<label for="password">Password</label>' : ""}<input id="password"${panelTitle ? "" : ' aria-label="Password"'} name="password" type="password" autocomplete="current-password" required maxlength="256" placeholder="${accessLabel(state)}" autofocus><button type="submit">${labPage?"Open lab":"Sign in"}</button></form>`}
  ${controls}
  <script>
  const syncStatus=async()=>{
    if(document.hidden)return;
    const current=document.getElementById("password");if(!current)return;
    try{
      const r=await fetch(location.pathname,{cache:"no-store",headers:{"X-Access-State":"1"}});
      if(!r.ok||!r.headers.get("content-type")?.includes("application/json"))throw Error();
      const value=await r.json();current.placeholder=value.label;
    }catch{/* Keep the last confirmed state while disconnected. */}
  };
  setInterval(syncStatus,10000);document.addEventListener("visibilitychange",syncStatus);
  </script></main></body></html>`;
}

export async function routeMonitorAuth(request, env) {
  const config = configuration(env);
  const reply = (body, status = 200, extra = {}) => Response.json(body, { status, headers: { ...headers, ...extra } });
  if(request.method==="GET" && new URL(request.url).searchParams.get("view")==="current"){
    try{return reply({id:(await monitorIdentity(request,env)||await labOwnerIdentity(request,env))?.id||null});}
    catch{return reply({error:"Unavailable"},503);}
  }
  if (request.method === "GET") return reply({ configured: config.configured, authorized: await monitorAuthorized(request, env), session_days: 7,
    password_verifier_ready: config.verifierReady, session_signing_ready: config.signingReady,
    password_case_policy: monitorPasswordCasePolicy,
    password_verifier_scope: env.NUCLEOSOME_PASSWORD_HASH ? "monitor" : "dashboard_legacy",
    form_referrer_policy: "same-origin" });
  if (!["POST", "DELETE"].includes(request.method)) return reply({ error: "Method not allowed" }, 405, { Allow: "GET, POST, DELETE" });
  const type = request.headers.get("content-type")?.split(";", 1)[0].trim();
  // Accept a fixed view name, never a redirect URL supplied by the browser.
  const view = new URL(request.url).searchParams.get("view");
  const destination = view==="lab-owner"?"/lab/owner":view==="lab" ? "/lab" : view === "remodelers" ? "/remodelers" : view === "endeavors" ? "/endeavors" : "/";
  // Preserve the strict origin check. Old pages sent no-referrer, which makes
  // browser form navigations serialize Origin as null. Refresh those forms
  // onto the corrected same-origin page without granting any session.
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    if (request.method === "POST" && type === "application/x-www-form-urlencoded") {
      return new Response(null, { status: 303, headers: { ...headers, Location: destination + "?login=refresh" } });
    }
    return reply({ error: "Origin rejected" }, 403);
  }
  if(request.method==="DELETE"){
    try{
      const self=await monitorIdentity(request,env)||await labOwnerIdentity(request,env);
      if(self)await trackLogin(env,{op:"logout",digest:self.digest});
    }catch{return reply({error:"Could not sign out. Try again."},503);}
    return reply({locked:true},200,{"Set-Cookie":monitorSession.expiredCookie()});
  }
  if (!config.configured) return reply({ error: "Access configuration unavailable" }, 503);
  if (Number(request.headers.get("content-length")) > 2048) return reply({ error: "Request too large" }, 413);
  if (!["application/json", "application/x-www-form-urlencoded"].includes(type)) return reply({ error: "Form or JSON required" }, 415);
  const fields = await readLoginFields(request,type);
  if(!fields)return reply({error:"Invalid request"},400);
  const {password}=fields;
  const kind=await verifyMonitorPassword(password,config.hash) ? "main"
    : await verifyExtraMonitorPassword(password,env) ? "additional"
    : await verifyExtraMonitorPassword(password,env,ADDITIONAL_ENROLLMENT) ? "guest" : null;
  const labHost=new URL(request.url).hostname==="spark.bioengineering.workers.dev";
  if(!kind && labHost && typeof password==="string" && password.length<=256){
    const sha=async s=>new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)));
    const bucket=Array.from(await sha(config.secret+"|lab|"+(request.headers.get("CF-Connecting-IP")||"unknown"))).join("-");
    if(!await trackLogin(env,{op:"lab-limit",digest:bucket}))return reply({error:"Too many attempts. Try later."},429);
    const proof=await ownerProof(env,password);
    if(proof&&await trackLogin(env,{op:"lab-owner-match",proof})===true){
      const {cookie,digest,expires}=await labOwnerSession.issue(config.secret);
      const old=await priorSession(request,config.secret);
      if(!await trackLogin(env,{op:"start",kind:"lab-owner",digest,expires,proof,previous:old?.digest||null,device:deviceLabel(request)}))
        return reply({error:"Sign-in unavailable"},503);
      await trackLogin(env,{op:"lab-success",digest:bucket});
      const location=view==="lab-owner"?"/lab/owner":"/lab";
      return type==="application/json"?reply({authorized:false,lab:true,destination:location},200,{"Set-Cookie":cookie})
        :new Response(null,{status:303,headers:{...headers,"Set-Cookie":cookie,Location:location}});
    }
    const candidate=await labCandidate(env,password);
    let matched=false;
    if(candidate)matched=await trackLogin(env,{op:"lab-match",...candidate})===true;
    else if(typeof env.LAB_PASSWORD==="string"&&env.LAB_PASSWORD.trim()){
      const a=await sha(password),b=await sha(env.LAB_PASSWORD);
      let delta=0;for(let i=0;i<32;i++)delta|=a[i]^b[i];
      matched=delta===0;
    }
    if(matched){
      await trackLogin(env,{op:"lab-success",digest:bucket});
      const access=await readLabStatus(env);
      if(!access.enabled)return type==="application/json"?reply({error:"Access closed."},403):new Response(null,{status:303,headers:{...headers,Location:view==="lab"||view==="lab-owner"?"/lab":"/"}});
      const {cookie,digest,expires}=await labSession.issue(config.secret);
      const old=await priorSession(request,config.secret);
      if(!await trackLogin(env,{op:"start",kind:"lab",...(candidate??{tag:await labTag(env)}),digest,expires,previous:old?.digest||null,device:deviceLabel(request)}))return type==="application/json"?reply({error:"Lab access is closed."},403):new Response(null,{status:303,headers:{...headers,Location:view==="lab"||view==="lab-owner"?"/lab":"/"}});
      return type==="application/json"?reply({authorized:false,lab:true,destination:"/lab"},200,{"Set-Cookie":cookie})
        :new Response(null,{status:303,headers:{...headers,"Set-Cookie":cookie,Location:"/lab"}});
    }
  }
  if(!kind||(labHost&&(view==="lab"||view==="lab-owner")&&(await readLabStatus(env)).separate)){
    return type === "application/json" ? reply({ error: "Password not accepted" }, 401)
      : new Response(null, { status: 303, headers: { ...headers, Location: destination + "?login=incorrect" } });
  }
  const {cookie,digest,expires}=await monitorSession.issue(config.secret);
  const prior=await priorSession(request,config.secret);
  try{
    if(!await trackLogin(env,{op:"start",kind,digest,expires,previous:prior?.digest||null,device:deviceLabel(request)}))
      return reply({error:"Sign-in unavailable"},503);
  }catch{return reply({error:"Sign-in unavailable"},503);}
  let landing=destination;
  if(kind!=="main"&&(view==="lab"||view==="lab-owner"))landing="/";
  if(kind==="main"&&labHost&&!view&&type!=="application/json"){
    try{const state=await readLabStatus(env);if(state.ready&&!state.separate)landing="/lab"}catch{/* Preserve the monitor if the model is unavailable. */}
  }
  return type === "application/json" ? reply({ authorized: true, session_days: 7 }, 200, { "Set-Cookie": cookie })
    : new Response(null, { status: 303, headers: { ...headers, "Set-Cookie": cookie, Location: landing } });
}

async function readLoginFields(request,type) {
  try {
    const reader = request.body?.getReader();
    let length = 0;
    const chunks = [];
    if (!reader) throw new Error("Missing body");
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 2048) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    const raw = new TextDecoder().decode(bytes);
    return type === "application/json" ? JSON.parse(raw) : {password:new URLSearchParams(raw).get("password")};
  } catch { return null; }
}
