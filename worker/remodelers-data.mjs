import { monitorAuthorized } from "./nucleosome-auth.mjs";
import { allowedProgressClaims, verifyGithubWriter } from "./nucleosome-oidc.mjs";

// Only the digest of the reviewed, compressed file belongs in the public tree.
// Reuse the private publisher identity, scoped to a different workflow and audience.
const revision = "7a9a1dd9130bb406bf56811b99933ced6b235d8effb8ee2257cf639cc64b75ba";
const file = "dyads.json.gz";
const maxSize = 1024 * 1024;
const headers = { "Cache-Control":"private, no-store", "CDN-Cache-Control":"no-store", "X-Content-Type-Options":"nosniff", "X-Robots-Tag":"noindex, nofollow" };
const json = (body,status) => Response.json(body,{status,headers});
export function dyadWriterClaims(c, now) {
  const root = "sparkmbxtr/nucleosome/.github/workflows/";
  const ref = "@refs/heads/codex/nucleosome-c-sync";
  return c.aud === "remodeler-dyads" && c.event_name === "push"
    && c.workflow_ref === root + "publish-remodeler-dyads.yml" + ref
    && allowedProgressClaims({...c, aud:"nucleosome-progress", workflow_ref:root+"publish-nucleosome-progress.yml"+ref},now);
}

async function digest(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
}
export async function routeRemodelerData(request, env, options={}) {
  const writing = request.method === "PUT";
  if (!writing && !["GET","HEAD"].includes(request.method)) return json({error:"Method not allowed"},405);
  const permitted = writing ? await (options.publisher ?? (r=>verifyGithubWriter(r,dyadWriterClaims)))(request)
    : await monitorAuthorized(request,env);
  if (!permitted) return json({error:"Access required"},401);
  const store = env.CONTEXT_LOG?.getByName("remodeler-dyads");
  const sha = options.revision ?? revision;
  if (!store) return json({error:"Storage unavailable"},503);
  try {
    if (writing) {
      const n = Number(request.headers.get("content-length"));
      if (!Number.isSafeInteger(n) || n < 1 || n > maxSize) return json({error:"Invalid size"},413);
      const data = await request.arrayBuffer();
      if (data.byteLength !== n || await digest(data) !== sha) return json({error:"Unexpected dataset"},409);
      if (!await store.putPilotChunk(sha,file,0,data)) throw new Error("Write failed");
    }
    const saved = await store.readPilotChunk(sha,file,0);
    if (!saved || await digest(saved) !== sha) return json({error:"Dataset unavailable"},503);
    if (writing) return json({verified:sha},200);
    return new Response(request.method==="HEAD" ? null : saved,
      {headers:{...headers,"Content-Type":"application/octet-stream"}});
  } catch { return json({error:"Storage unavailable"},503); }
}

// Fetch the entire public reference without passing any selected loci or track metadata upstream.
export async function routeReference(request,env) {
  if (request.method!=="GET") return json({error:"Method not allowed"},405);
  if (!await monitorAuthorized(request,env)) return json({error:"Access required"},401);
  try {
    const upstream=await fetch("https://hgdownload.soe.ucsc.edu/goldenPath/sacCer3/bigZips/sacCer3.2bit",
      {cf:{cacheEverything:true,cacheTtl:86400},signal:AbortSignal.timeout(20000)});
    if (!upstream.ok) throw new Error();
    const body=await upstream.arrayBuffer();
    if (await digest(body)!=="b061b22fdce3cb82c24d85101bc6eae98d23ea7194c1888c966b5446dd7909ab") throw new Error();
    return new Response(body,{headers:{...headers,"Content-Type":"application/octet-stream"}});
  } catch {return json({error:"Reference unavailable"},503);}
}
