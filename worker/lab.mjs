import { labelEntrances } from './lab-entrances.mjs';
import { publishLab } from "./lab-release.mjs";
// Only the SPARK host serves these routes. The model never enters the public assets directory.
import {ADDITIONAL_ENROLLMENT,verifyExtraMonitorPassword} from "./monitor-extra-password.mjs";
import {LAB_GUEST_LIMIT,ownerProof,labTag,managedLab,labKeyId,labCandidate} from "./lab-policy.mjs";
import {labOwnerIdentity,matchesLabOwner,verifyMonitorPassword,LAB_RELEASE,readLabStatus,accessLabel,monitorIdentity,loginPage,labSession,monitorSession} from "./nucleosome-auth.mjs";
import {trackLogin,deviceLabel} from "./monitor-logins.mjs";
import {withLoginControls} from "./monitor-login-panel.mjs";
const expected=LAB_RELEASE;
const headers={"Cache-Control":"private, no-store, max-age=0","CDN-Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"same-origin","X-Frame-Options":"DENY","Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'self' wss://spark.bioengineering.workers.dev; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
const response=(body,status=200,extra={})=>new Response(body,{status,headers:{...headers,"Content-Type":"text/html; charset=utf-8",...extra}});
const redirect=path=>response(null,303,{Location:path});
async function identity(request,env,state){
 const owner=state.separate?await labOwnerIdentity(request,env):await monitorIdentity(request,env);
 if(owner?.owner)return owner;
 if(!env.LAB_PASSWORD&&!managedLab(env))return null;
 const token=await labSession.identify(request,env.DASHBOARD_SESSION_SECRET);
 if(!token||token.legacy)return null;
 const current=await trackLogin(env,{...token,op:"visit",device:deviceLabel(request)});
 return current?.lab?{...current,...token}:null;
}
async function readStopForm(request){
 if(request.headers.get("content-type")?.split(";",1)[0]!=="application/x-www-form-urlencoded")return null;
 if(!request.body)return new URLSearchParams();
 const reader=request.body.getReader(),buffer=new Uint8Array(4096);
 let n=0;
 while(true){
  const {done,value}=await reader.read();
  if(done)break;
  if(n+value.length>buffer.length){await reader.cancel();return null;}
  buffer.set(value,n);n+=value.length;
 }
 return new URLSearchParams(new TextDecoder().decode(buffer.subarray(0,n)));
}
function confirmOwnerAction(op,state,status=200,message=""){
 const stop=op==="lab-stop";
 const title=stop?"Stop lab":"Disable all privileged access";
 const effect=stop?"This closes the lab for everyone, including you, until you reopen it.":"This signs out all lab guests and disables all guest passwords. You stay signed in.";
 return response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
 <meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} · SPARK</title>
 <style>
 *{box-sizing:border-box}body{margin:0;padding:16px;background:#10181f;color:#eef6f5;font:16px/1.5 system-ui}
 main{max-width:460px;margin:8vh auto;border:1px solid #496463;border-radius:14px;padding:24px}
 h1{font-size:24px;line-height:1.2;margin:12px 0}small,a{color:#ade4d7}
 input,button,a{font:inherit;border-radius:7px;padding:12px}input{width:100%;margin:6px 0 20px;background:#0b141a;border:1px solid #70908e;color:white}
 footer{display:flex;gap:12px;align-items:center;flex-wrap:wrap}a{text-align:center;background:#253841}button{border:none;background:#ad3434;color:white;font-weight:600;cursor:pointer;flex:auto}
 [role=alert]{color:#ffb5a7}
 </style></head><body><main><small>SPARK / TRANSFORMATION LAB</small>
 <h1>${title}?</h1><p>${effect} You will need a new guest phrase to restore shared access.</p>
 ${message?'<p role="alert">'+message+'</p>':""}
 <form method="post" action="/lab/${stop?"stop":"disable"}" autocomplete="off">
 <input type="hidden" name="epoch" value="${state.epoch}">
 <label for="phrase">${state.separate?"Lab":"SPARK"} owner access phrase</label>
 <input id="phrase" name="password" type="password" required autofocus autocomplete="off" autocapitalize="off" spellcheck="false">
 <footer><a href="/lab/owner">Cancel</a><button type="submit">${stop?"Stop lab for everyone":"Disable guest access"}</button></footer>
 </form></main></body></html>`,status);
}
async function ownerShutdown(request,env,state,self,op){
 const form=await readStopForm(request);
 if(!form)return response("Invalid form",400);
 if(!form.has("password"))return confirmOwnerAction(op,state);
 if(form.get("epoch")!==String(state.epoch))return response("Access changed. Return to the owner console.",409);
 const digest="owner-shutdown:"+self.digest;
 if(!await trackLogin(env,{op:"lab-limit",digest}))
  return confirmOwnerAction(op,state,429,"Too many attempts. Try again in 15 minutes.");
 const hash=env.NUCLEOSOME_PASSWORD_HASH||env.DASHBOARD_PASSWORD_HASH||"";
 if(form.getAll("password").length!==1||!(state.separate?await matchesLabOwner(env,form.get("password")):await verifyMonitorPassword(form.get("password"),hash)))
  return confirmOwnerAction(op,state,403,"Access phrase not accepted. No changes were made.");
 await trackLogin(env,{op:"lab-success",digest});
 const result=await trackLogin(env,{op,epoch:state.epoch,digest:self.digest,tag:await labTag(env)});
 return result?redirect("/lab/owner"):response("Access changed. Return to the owner console.",409);
}
function guestSetup(state,managed){
 if(!managed)return state.available?"Access secret configured.":"Guest access is off.";
 const adding=state.mode==="open";
 const numbers=state.guestNumbers??[];
 const owner=state.separate?"Lab":"SPARK";
 if(state.mode==="stopped"||(adding&&!numbers.length))return "Guest access is off.";
 const editor=slot=>`<details ${state.available?"":"open"}><summary>${adding?"Slot "+slot+" · Empty · Add guest phrase":(state.available?"Replace":"Set")+" lab guest phrase"}</summary>
 <form action="/lab/${adding?"add":"save"}" method="post" autocomplete="off">
 ${adding?`<input type="hidden" name="existing" value="${numbers.join(",")}"><input type="hidden" name="slot" value="${slot}">`:""}
 <input type="hidden" name="epoch" value="${state.epoch}">
 <label>${owner} owner access phrase<input type="password" name="password" autocomplete="off" required maxlength="256"></label>
 <label>New lab guest phrase<input type="password" name="guest" autocomplete="new-password" autocapitalize="off" required maxlength="256"></label>
 <label>Repeat guest phrase<input type="password" name="repeat" autocomplete="new-password" autocapitalize="off" required maxlength="256"></label>
 <button>${adding?"Add guest password":"Save phrase and keep access off"}</button></form></details>`;
 if(!adding)return `<p>${state.available?"Guest phrase saved. Guest access is still off.":"Guest access is off. Save a new phrase before enabling it."}</p>`+editor(1);
 const occupied=(slot,n)=>`<details><summary>Slot ${slot} · Password ${n} · Remove</summary>
 <form action="/lab/remove" method="post" autocomplete="off">
 <input type="hidden" name="epoch" value="${state.epoch}">
 <input type="hidden" name="number" value="${n}">
 <p>${numbers.length===1?"This is the last guest password. Only the owner will have access.":"Other guest passwords and their sessions will stay active."} Removed passwords cannot be reused.</p>
 <label>${owner} owner access phrase<input name="password" type="password" autocomplete="off" required maxlength="256"></label>
 <button style="background:#ad3434">Remove Password ${n}</button></form></details>`;
 return `<h2>Guest passwords</h2><p>${numbers.length} of ${LAB_GUEST_LIMIT} slots in use. Empty slots grant no access.</p>
 ${Array.from({length:LAB_GUEST_LIMIT},(_,i)=>{
  const slot=i+1,n=numbers[state.guestSlots.indexOf(slot)];
  return n?occupied(slot,n):editor(slot);
 }).join("")}
 <p>Logins shows the password number. Removing a password signs out everyone who used it.</p>`;
}
function migrateOwner(state){
 if(state.separate||state.mode!=="owner")return "";
 return `<details><summary>Set a separate lab owner password</summary>
 <p>This permanently removes lab access from existing SPARK logins. Guest access stays off. Use all lowercase or all uppercase to sign in.</p>
 <form action="/lab/owner-key" method="post" autocomplete="off">
 <input type="hidden" name="epoch" value="${state.epoch}">
 <label for="currentMain">Current SPARK password</label>
 <input id="currentMain" type="password" name="password" autocomplete="off" required maxlength="256">
 <label for="newOwner">New lab owner password</label>
 <input id="newOwner" type="password" name="guest" autocomplete="new-password" autocapitalize="off" required maxlength="256">
 <label for="repeatOwner">Repeat lab owner password</label>
 <input id="repeatOwner" type="password" name="repeat" autocomplete="new-password" autocapitalize="off" required maxlength="256">
 <button>Separate lab owner login</button></form></details>`;
}
async function savePhrase(request,env,state,self,migrate=false,action="save"){
 const add=action==="add",remove=action==="remove";
 if(!self.owner||(migrate?state.separate:!managedLab(env))||state.mode!==((add||remove)?"open":"owner"))return response("Forbidden",403);
 const form=await readStopForm(request);
 const fields=remove?["password","epoch","number"]:["password","guest","repeat","epoch",...(add?["existing","slot"]:[])];
 if(!form||fields.some(k=>form.getAll(k).length!==1))return response("Invalid form",400);
 if(form.get("epoch")!==String(state.epoch))return response("Refresh the owner page.",409);
 const digest="owner-shutdown:"+self.digest;
 if(!await trackLogin(env,{op:"lab-limit",digest}))return response("Try again later.",429);
 const hash=env.NUCLEOSOME_PASSWORD_HASH||env.DASHBOARD_PASSWORD_HASH||"";
 if(!(state.separate?await matchesLabOwner(env,form.get("password")):await verifyMonitorPassword(form.get("password"),hash)))return response("Owner phrase not accepted.",403);
 await trackLogin(env,{op:"lab-success",digest});
 if(remove){
  const number=Number(form.get("number"));
  if(!state.guestNumbers?.includes(number))return response("Refresh the owner page.",409);
  const result=await trackLogin(env,{op:"lab-remove",digest:self.digest,epoch:state.epoch,keyId:await labKeyId(env),number});
  return result?redirect("/lab/owner"):response("Access changed. Refresh the owner page.",409);
 }
 const next=form.get("guest");
 if(next!==form.get("repeat")||!next.trim()||next.length>256||await verifyMonitorPassword(next,hash)||
    await verifyExtraMonitorPassword(next,env)||await verifyExtraMonitorPassword(next,env,ADDITIONAL_ENROLLMENT))
   return response("Enter a distinct password twice.",400);
 if(migrate){
  const proof=await ownerProof(env,next);
  if(!proof||await verifyExtraMonitorPassword(next.toUpperCase(),env,ADDITIONAL_ENROLLMENT)||
     await verifyExtraMonitorPassword(next.toLowerCase(),env,ADDITIONAL_ENROLLMENT))return response("Choose a separate password using all lowercase or all uppercase.",400);
  const updated=await trackLogin(env,{op:"lab-owner-set",epoch:state.epoch,digest:self.digest,proof,tag:await labTag(env,next)});
  if(!updated)return response("Access unchanged. Refresh the owner page.",409);
  await trackLogin(env,{op:"logout",digest:self.digest});
  return response(null,303,{"Location":"/lab/owner","Set-Cookie":monitorSession.expiredCookie()});
 }
 const saved=await trackLogin(env,{op:"lab-save",additional:add,existing:form.get("existing"),slot:Number(form.get("slot")),digest:self.digest,epoch:state.epoch,...await labCandidate(env,next)});
 return saved?redirect("/lab/owner"):response("Phrase unchanged. Refresh the owner page and choose an unused phrase.",409);
}
function controls(state){
 const button=(op,title,color="#326c54")=>`<form method="post" action="/lab/${op}"><input type="hidden" name="epoch" value="${state.epoch}"><button style="width:100%;margin:12px 0;padding:14px;background:${color};color:white;font-weight:bold">${title}</button></form>`;
 if(state.mode==="stopped")return "<p>The model is closed. Prior access passwords remain disabled.</p>"+button("private","Reopen for me only");
 const revoke=state.mode==="open"?button("disable","Disable all privileged access","#98411f")+"<p>Ends all lab guest sessions and disables all guest passwords. Your owner session stays active.</p>":"";
 return revoke+button("stop","Stop lab","#ad3434")+(state.mode==="owner"?(state.available&&state.ready?button("open","Enable the new password"):"<p>Only you can open the model.</p>"):"");
}
function consolePage(self,state,managed){
 const {ready}=state;
 const stopped=state.mode==="stopped";
 return withLoginControls(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SPARK · Lab access</title><style>
 body{margin:0;background:#10181f;color:#eef6f5;font:16px/1.6 system-ui}main{max-width:760px;margin:6vh auto;padding:20px}a{color:#ade4d7;margin-right:12px}section{border:1px solid #496463;border-radius:14px;padding:20px;margin-top:24px}input{width:100%;margin-bottom:20px}input[type=password]{box-sizing:border-box;font:inherit;padding:10px;border:1px solid #70908e;border-radius:6px;color:white;background:#0b141a}details{margin:16px 0}summary{cursor:pointer}details form{margin-top:16px}button{color:white;background:#235946;padding:10px;border:0;border-radius:6px;cursor:pointer}small{color:#9bcfc4}
 </style></head><body data-workspace><main><nav class="workspace-tabs"><a href="/">SPARK</a>${stopped?"":'<a href="/lab">Viewer</a>'}</nav>
 <section><small>OWNER ACCESS</small><h1>Transformation Lab</h1>${controls(state)}
 <p>${stopped?"":ready?'<a href="/lab">Open the model</a> <a href="/lab/model.glb">Download GLB</a>':'Install the private model package to activate the viewer.'}</p>
 ${migrateOwner(state)}${guestSetup(state,managed)}
 <p>Use Logins to end an individual session. Both shutdown controls require your ${state.separate?"Lab":"SPARK"} owner access phrase. Stop lab closes the viewer for everyone. The viewer checks access every two seconds. Previously copied files cannot be recalled.</p>
 <details ${stopped?"hidden":state.revision===expected?'':'open'}><summary>Install private model</summary><p>Only the current release package is accepted.</p>
 <form enctype="multipart/form-data" method="post" action="/lab/install"><input name="package" type="file" accept=".lab" required><button>Install package</button></form></details></section></main></body></html>`,self,{adminPage:true});
}
export async function routeLab(request,env){
 const url=new URL(request.url),path=url.pathname;
 if(url.hostname!=="spark.bioengineering.workers.dev"||!(path==="/lab"||path.startsWith("/lab/")))return null;
 const page=path==="/lab"||path==="/lab/"||path==="/lab/owner";
 try{
  if(path==="/lab/releases")return await publishLab(request,env);
  const post=request.method==="POST";
  if(post? !["/lab/owner-key","/lab/save","/lab/add","/lab/remove","/lab/logout","/lab/install","/lab/stop","/lab/disable","/lab/private","/lab/open"].includes(path):!["GET","HEAD"].includes(request.method))return response("Method not allowed",405);
  if(post&&request.headers.get("origin")!==url.origin)return response("Forbidden",403);
  const state=await readLabStatus(env);
  if(page&&!post&&request.headers.get("X-Access-State")==="1")return response(JSON.stringify({label:accessLabel(state)}),200,{"Content-Type":"application/json"});
  const self=await identity(request,env,state);
  if(!self&&state.separate&&path==="/lab/owner"&&!post){
   // Keep the main session manager accessible without granting any lab permissions.
   const main=await monitorIdentity(request,env);
   if(main?.owner){
    const controls='<nav class="workspace-tabs"><a style="color:#ade4d7" href="/">SPARK</a></nav>';
    return response(withLoginControls(loginPage(request,true,state,controls).replace("<body>","<body data-workspace>"),main,{adminPage:true}));
   }
  }
  if(!self)return page?response(loginPage(request,true,state)):response("Sign in required",401);
  const store=env.CONTEXT_LOG.getByName("nucleosome-progress");
  if(post&&path==="/lab/owner-key")return await savePhrase(request,env,state,self,true);
  if(post&&["/lab/save","/lab/add","/lab/remove"].includes(path))return await savePhrase(request,env,state,self,false,path.slice(5));
  if(post&&["/lab/stop","/lab/disable","/lab/private","/lab/open"].includes(path)){
   if(!self.owner)return response("Forbidden",403);
   const op="lab-"+path.slice(5);
   if(op==="lab-stop"||op==="lab-disable")return await ownerShutdown(request,env,state,self,op);
   const epoch=Number((await request.formData()).get("epoch")??-1);
   const result=await trackLogin(env,{op,epoch,digest:self.digest,tag:await labTag(env),keyId:await labKeyId(env)});
   if(!result)return response("Access unchanged. Refresh the password page.",409);
   return redirect("/lab/owner");
  }
  if(path==="/lab/logout"&&post){
   await trackLogin(env,{op:"logout",digest:self.digest});
   return response(null,303,{"Location":"/lab","Set-Cookie":monitorSession.expiredCookie()});
  }
  if(path==="/lab/owner")return self.owner?response(consolePage(self,state,managedLab(env))):response("Forbidden",403);
  if(state.mode==="stopped"||(!self.owner&&!state.enabled)){
   return page?response(loginPage(request,true,state,self.owner?'<a href="/lab/owner" style="color:#ade4d7">Admin</a>':"")):response("Access closed.",403);
  }
  if(path==="/lab/session")return response(JSON.stringify({id:self.id,owner:self.owner,epoch:state.epoch}),200,{"Content-Type":"application/json"});
  if(path==="/lab/live"){
   if(request.headers.get("Origin")!==url.origin||request.headers.get("Upgrade")?.toLowerCase()!=="websocket")return response("Forbidden",403);
   return store.fetch(new Request(url,{headers:{Upgrade:"websocket","X-Lab-Digest":self.digest}}));
  }
  if(!self.owner&&path!=="/lab"&&path!=="/lab/")return response("Forbidden",403);
  if(path==="/lab/install"&&post){
   const size=Number(request.headers.get("content-length"));
   if(size>900000||!request.body)return response("Invalid package size",413);
   const reader=request.body.getReader(),chunks=[];
   let total=0;
   while(true){
    const {value,done}=await reader.read();
    if(done)break;
    total+=value.byteLength;
    if(total>900000){await reader.cancel();return response("Invalid package size",413);}
    chunks.push(value);
   }
   const upload=new Response(new Blob(chunks),{headers:{"Content-Type":request.headers.get("Content-Type")||""}});
   const file=(await upload.formData()).get("package");
   if(!file?.arrayBuffer)return response("File required",400);
   const data=await file.arrayBuffer();
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),n=>n.toString(16).padStart(2,"0")).join("");
   if(hash!==expected)return response("Package does not match this release.",400);
   if(!(await identity(request,env,await readLabStatus(env)))?.owner)return response("Sign in again",401);
   await store.installLab(expected,data);
   return redirect("/lab");
  }
  const glb=path==="/lab/model.glb";
  if(!glb&&!page)return response("Not found",404);
  const data=state.ready?await store.readLab(state.revision,self.digest,glb,state.epoch):null;
  if(!data&&state.ready)return response('Access closed.',403);
  if(!data)return self.owner?redirect("/lab/owner"):response("Model installation pending.",503);
  const split=new DataView(data).getUint32(0,true)+4;
  const bytes=glb?data.slice(split):data.slice(4,split);
  const stream=request.method==="HEAD"?null:new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  if(glb)return response(stream,200,{"Content-Type":"model/gltf-binary","Content-Disposition":'attachment; filename="Transformation.glb"'});
  if(!stream)return response(null);
  const html=await new Response(stream).text();
  const byline='<span class="byline"><strong>';
  return response(labelEntrances(html.replace(byline+'1223261444</strong>',byline+'1225261555</strong>')));
 }catch{return response("Private viewer temporarily unavailable.",503)}
}
