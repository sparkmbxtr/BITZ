import { verifyGithubWriter } from "./nucleosome-oidc.mjs";
import { LAB_RELEASE, readLabStatus } from "./nucleosome-auth.mjs";

const repository = "sparkmbxtr/transformation-lab";
const ref = "refs/heads/main";
const workflow = repository + "/.github/workflows/release.yml@" + ref;
const maxBytes = 900000;

export function allowedLabRelease(c, now = Math.floor(Date.now() / 1000)) {
  return c.iss === "https://token.actions.githubusercontent.com"
    && c.aud === "spark-lab-release-" + LAB_RELEASE
    && c.repository === repository && c.repository_id === "1508411169"
    && c.repository_owner_id === "324419950" && c.repository_visibility === "private"
    && c.ref === ref && c.ref_type === "branch" && c.workflow_ref === workflow
    && (!c.job_workflow_ref || c.job_workflow_ref === workflow)
    && c.runner_environment === "github-hosted"
    && ["push","workflow_dispatch"].includes(c.event_name)
    && Number.isFinite(c.iat) && Number.isFinite(c.exp)
    && c.iat >= now - 900 && c.iat <= now + 60 && c.exp > now
    && c.exp > c.iat && c.exp - c.iat <= 900
    && (c.nbf === undefined || (Number.isFinite(c.nbf) && c.nbf <= now + 60));
}

const reply = (status, body = {}) => Response.json(body, {status, headers:{"Cache-Control":"no-store"}});
export async function publishLab(request, env) {
  if (request.method !== "POST") return reply(405);
  if (request.headers.has("origin") || request.headers.has("cookie")) return reply(403);
  if (!await verifyGithubWriter(request, allowedLabRelease)) return reply(401);
  if (request.headers.get("content-type") !== "application/octet-stream") return reply(415);
  const size = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(size) || size <= 0 || size > maxBytes || !request.body) return reply(413);
  const bytes = new Uint8Array(size);
  const reader = request.body.getReader();
  let length = 0;
  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    if (value.byteLength > size - length) {
      await reader.cancel();
      return reply(413);
    }
    bytes.set(value, length);
    length += value.byteLength;
  }
  if (length !== size) return reply(400);
  const sha = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const revision = Array.from(sha, v => v.toString(16).padStart(2, "0")).join("");
  if (revision !== LAB_RELEASE) return reply(409);
  const status = await readLabStatus(env);
  if (status.mode === "stopped") return reply(403);
  const store = env.CONTEXT_LOG.getByName("nucleosome-progress");
  if (status.revision !== revision) await store.installLab(revision, bytes.buffer);
  const current = await readLabStatus(env);
  return current.revision === revision && current.mode !== "stopped"
    ? reply(200, {installed: revision}) : reply(503);
}

import {labKeyId,labCandidate} from "./lab-policy.mjs";
import {trackLogin} from "./monitor-logins.mjs";
import {matchesLabOwner,verifyMonitorPassword} from "./nucleosome-auth.mjs";
import {verifyExtraMonitorPassword,ADDITIONAL_ENROLLMENT} from "./monitor-extra-password.mjs";
const hex = raw=>Array.from(new Uint8Array(raw),v=>v.toString(16).padStart(2,"0")).join("");
const fromHex = str=>Uint8Array.from(str.match(/../g),p=>parseInt(p,16));
const sealedDigest = "5177d6f8e63a9fbd2398bd9fad58d6e8fc7efc7f8d3a12a61460784a3e9734ba";
const signedWorkflow = "5e6a519dda871504c587f1c1279c4234b28d5ac8";
export async function rotateOnce(request,env){
 if(request.method!=="POST"||request.headers.has("origin")||request.headers.has("cookie"))return reply(403);
 const size=Number(request.headers.get("content-length")||0);
 if(size!==0&&size!==512)return reply(400);
 const action=size?"apply":"prepare";
 const task=repository+"/.github/workflows/guest-once.yml@"+ref;
 const allowed=c=>c.actor_id==="324419950" && c.workflow_ref===task && (!c.job_workflow_ref||c.job_workflow_ref===task)
   && c.aud==="spark-lab-guest-once-"+action && c.event_name===(size?"workflow_dispatch":"push")
   && (!size || (c.workflow_sha===signedWorkflow && c.sha===signedWorkflow))
   && allowedLabRelease({...c,workflow_ref:workflow,job_workflow_ref:workflow,aud:"spark-lab-release-"+LAB_RELEASE});
 if(!await verifyGithubWriter(request,allowed))return reply(401);
 const keyId=await labKeyId(env);
 if(!keyId)return reply(409);
 const spec={name:"RSA-OAEP",hash:"SHA-256"};
 if(!size){
   if(sealedDigest!=="PENDING")return reply(403);
   const pair=await crypto.subtle.generateKey({...spec,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,["encrypt","decrypt"]);
   const spki=hex(await crypto.subtle.exportKey("spki",pair.publicKey));
   const pkcs=hex(await crypto.subtle.exportKey("pkcs8",pair.privateKey));
   const publicKey=await trackLogin(env,{op:"lab-prepare-once",keyId,spki,pkcs});
   return publicKey?reply(200,{publicKey}):reply(409);
 }
 const message=await request.text();
 if(!/^[a-f0-9]{512}$/.test(message)||hex(await crypto.subtle.digest("SHA-256",fromHex(message)))!==sealedDigest)return reply(403);
 const pending=await trackLogin(env,{op:"lab-read-once",keyId});
 if(!pending)return reply(409);
 const key=await crypto.subtle.importKey("pkcs8",fromHex(pending.key),spec,false,["decrypt"]);
 const phrase=new TextDecoder("utf-8",{fatal:true}).decode(await crypto.subtle.decrypt({name:"RSA-OAEP"},key,fromHex(message)));
 if(!phrase.trim()||phrase.length>256||await matchesLabOwner(env,phrase)||
  await verifyMonitorPassword(phrase,env.NUCLEOSOME_PASSWORD_HASH||env.DASHBOARD_PASSWORD_HASH||"")||
  await verifyExtraMonitorPassword(phrase,env)||await verifyExtraMonitorPassword(phrase,env,ADDITIONAL_ENROLLMENT))return reply(422);
 const candidate=await labCandidate(env,phrase);
 const result=await trackLogin(env,{op:"lab-apply-once",epoch:pending.epoch,spki:pending.spki,...candidate});
 if(!result || !await trackLogin(env,{op:"lab-match",...await labCandidate(env,phrase)}))return reply(409);
 return reply(200,{verified:true,mode:result.mode});
}
