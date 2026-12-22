// Only the SPARK host serves these routes. The model never enters the public assets directory.
import {monitorIdentity,loginPage,labSession,monitorSession} from "./nucleosome-auth.mjs";
import {trackLogin,deviceLabel} from "./monitor-logins.mjs";
import {withLoginControls} from "./monitor-login-panel.mjs";
const expected="aecb88e3420d522b7b5aaccdf2d5ea0930b023db7b6f0aa84587548f12d122ed";
const headers={"Cache-Control":"private, no-store, max-age=0","CDN-Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"same-origin","X-Frame-Options":"DENY","Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
const response=(body,status=200,extra={})=>new Response(body,{status,headers:{...headers,"Content-Type":"text/html; charset=utf-8",...extra}});
const redirect=path=>response(null,303,{Location:path});
async function identity(request,env){
 const owner=await monitorIdentity(request,env);
 if(owner?.owner)return owner;
 if(!env.LAB_PASSWORD)return null;
 const token=await labSession.identify(request,env.DASHBOARD_SESSION_SECRET);
 if(!token||token.legacy)return null;
 const current=await trackLogin(env,{...token,op:"visit",device:deviceLabel(request)});
 return current?.lab?{...current,...token}:null;
}
function consolePage(self,ready,guest){
 return withLoginControls(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SPARK · Lab access</title><style>
 body{margin:0;background:#10181f;color:#eef6f5;font:16px/1.6 system-ui}main{max-width:760px;margin:6vh auto;padding:20px}a{color:#ade4d7;margin-right:12px}section{border:1px solid #496463;border-radius:14px;padding:20px;margin-top:24px}input{width:100%;margin-bottom:20px}button{color:white;background:#235946;padding:10px;border:0;border-radius:6px;cursor:pointer}small{color:#9bcfc4}
 </style></head><body data-workspace><main><nav class="workspace-tabs"><a href="/">SPARK</a><a href="/lab">Viewer</a></nav>
 <section><small>OWNER ACCESS</small><h1>Transformation Lab</h1>
 <p>${ready?'<a href="/lab">Open the model</a> <a href="/lab/model.glb">Download GLB</a>':'Install the private model package to activate the viewer.'}</p>
 <p>${guest?'Guest secret configured.':'Guest access is off. Set LAB_PASSWORD as a Cloudflare secret on the spark Worker.'}</p>
 <p>Use Logins to end one session or all lab guests. The viewer checks access every two seconds. Previously copied files cannot be recalled.</p>
 <details ${ready?'':'open'}><summary>Install private model</summary><p>Only the package matching this release is accepted.</p>
 <form enctype="multipart/form-data" method="post" action="/lab/install"><input name="package" type="file" accept=".lab" required><button>Install package</button></form></details></section></main></body></html>`,self);
}
export async function routeLab(request,env){
 const url=new URL(request.url),path=url.pathname;
 if(url.hostname!=="spark.bioengineering.workers.dev"||!(path==="/lab"||path.startsWith("/lab/")))return null;
 const page=path==="/lab"||path==="/lab/"||path==="/lab/owner";
 try{
  const post=request.method==="POST";
  if(post? !["/lab/logout","/lab/install"].includes(path):!["GET","HEAD"].includes(request.method))return response("Method not allowed",405);
  if(post&&request.headers.get("origin")!==url.origin)return response("Forbidden",403);
  const self=await identity(request,env);
  if(!self)return page?response(loginPage(request)):response("Sign in required",401);
  if(path==="/lab/session")return response(JSON.stringify({id:self.id,owner:self.owner}),200,{"Content-Type":"application/json"});
  if(path==="/lab/logout"&&post){
   await trackLogin(env,{op:"logout",digest:self.digest});
   return response(null,204,{"Set-Cookie":monitorSession.expiredCookie()});
  }
  if(!self.owner&&path!=="/lab"&&path!=="/lab/")return response("Forbidden",403);
  const store=env.CONTEXT_LOG.getByName("nucleosome-progress");
  if(path==="/lab/install"&&post){
   const size=Number(request.headers.get("content-length"));
   if(!size||size>900000)return response("Invalid package size",413);
   const file=(await request.formData()).get("package");
   if(!file?.arrayBuffer)return response("File required",400);
   const data=await file.arrayBuffer();
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),n=>n.toString(16).padStart(2,"0")).join("");
   if(hash!==expected)return response("Package does not match this release.",400);
   if(!(await identity(request,env))?.owner)return response("Sign in again",401);
   await store.installLab(expected,data);
   return redirect("/lab");
  }
  if(path==="/lab/owner")return response(consolePage(self,await store.hasLab(expected),!!env.LAB_PASSWORD));
  const glb=path==="/lab/model.glb";
  if(!glb&&!page)return response("Not found",404);
  const data=await store.readLab(expected);
  if(!data)return self.owner?redirect("/lab/owner"):response("Model installation pending.",503);
  const split=new DataView(data).getUint32(0,true)+4;
  const bytes=glb?data.slice(split):data.slice(4,split);
  return response(request.method==="HEAD"?null:new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),200,glb?{"Content-Type":"model/gltf-binary","Content-Disposition":'attachment; filename="Transformation.glb"'}:{});
 }catch{return response("Private viewer temporarily unavailable.",503)}
}
