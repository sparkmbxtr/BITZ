const barCSS=`body[data-workspace] .session-bar{display:grid;grid-template-columns:minmax(0,1fr) max-content;gap:8px;align-items:center;width:100%;max-width:2000px;margin:auto;padding:0 var(--workspace-gutter)}
body[data-workspace] .session-bar nav.workspace-tabs{padding:0;margin:0}
body[data-workspace] .session-links{display:flex;gap:5px;align-items:center}
body[data-workspace] .session-links button{font:600 12px/1.2 system-ui,sans-serif;cursor:pointer;background:#1a2934;color:#d7e3ea;border:1px solid #536372;border-radius:6px;min-height:29px;padding:5px 10px;white-space:nowrap;letter-spacing:normal}
body[data-workspace] .session-links button[aria-haspopup]{background:#12443f;color:#c5fff3;border-color:#427f7f}
body[data-workspace] .session-links button:hover{filter:brightness(1.3)}
@media(max-width:1210px){body[data-workspace] .session-bar nav.workspace-tabs{grid-template-columns:repeat(6,minmax(0,1fr))}
body[data-workspace] .session-bar .workspace-tab{padding:3px 1px;letter-spacing:0;font:600 12px/1.1 system-ui,sans-serif;white-space:normal}}
@media(max-width:760px){body[data-workspace] .session-bar nav.workspace-tabs{grid-template-columns:repeat(3,minmax(0,1fr))}
body[data-workspace] .session-bar{padding:0 5px;gap:4px}body[data-workspace] .session-links{flex-direction:column;align-items:stretch}
body[data-workspace] .session-links button{padding:4px;font-size:11px}
body[data-workspace] .session-bar .workspace-tab{font-size:clamp(10px,2.7vw,12px);overflow-wrap:anywhere}}
@media print{.session-bar{display:none!important}}`;

function accountBar(id) {
  const button=document.getElementById("end-here");
  button.onclick=async()=>{
    button.disabled=true;
    try{
      const r=await fetch("/api/nucleosome-auth",{method:"DELETE",cache:"no-store"});
      if(!r.ok)throw Error();
      location.replace(location.pathname);
    }catch{button.disabled=false; button.textContent="Retry sign out";}
  };
  async function check(){
    if(document.hidden)return;
    try{
      const r=await fetch("/api/nucleosome-auth?view=current",{cache:"no-store"});
      if(r.ok && (await r.json()).id!==id) location.replace(location.pathname);
    }catch{/* Retry when connectivity returns. */}
  }
  window.addEventListener("pageshow",e=>{if(e.persisted)check();});
  document.addEventListener("visibilitychange",check);
  setInterval(check,60000);
}

const panel=`<style>
:host{display:contents}*{box-sizing:border-box}
dialog{background:#f9fbfc;color:#153342;border:1px solid #b1c7ce;border-radius:15px;box-shadow:0 25px 100px #00111866;width:min(760px,96vw);max-width:96vw;padding:0;font:14px/1.45 system-ui,sans-serif}
dialog::backdrop{background:#061421ac}
section{max-height:min(86dvh,780px);display:flex;flex-direction:column}
header,footer,.buttons,.row,.top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
header{background:#103344;padding:15px 20px;color:white}
h2,h3,p{margin:0}h2{font-size:19px;letter-spacing:-.3px}h3{font-size:14px;margin:12px 0 3px;color:#0b625c}
button,input{font:inherit;border:1px solid #bdcfd5;padding:7px 12px;border-radius:7px;color:inherit;background:white}
button{font-weight:600;cursor:pointer;font-size:13px}button:hover{background:#eef6fa}
button:focus-visible,input:focus-visible{outline:2px solid #16a7b6;outline-offset:1px}
button:disabled{opacity:.55;cursor:progress}header button{color:#eafaff;background:transparent;border-color:#5a7a86}header button:hover{background:#245366}
#refresh,.right{margin-left:auto}#content{overflow:auto;min-height:65px;padding:12px 20px 14px}
p,small{font-size:12px;color:#476271}small{display:block;font-variant-numeric:tabular-nums;margin-top:3px}
.row{border-bottom:1px solid #d5e0e4;padding:12px 0}.row:last-child{border:0}
.info{flex:1;min-width:170px}.tag{border-radius:4px;padding:2px 6px;font-size:11px;line-height:1.55;background:#e4efef;color:#17615c;font-weight:650}
.past{color:#506875}.danger{color:#a03928;border-color:#e0b3a5}.danger:hover{background:#fff0eb}
footer{padding:12px 20px;background:#eef4f7;border-top:1px solid #cedce3}
#msg{color:#8f2f24;flex:1;font-size:13px}form{width:100%;display:grid;gap:9px}
[hidden]{display:none!important}
input{flex:1;min-width:120px;width:100%;font-size:16px}
#confirm{background:#a53a27;color:white;border:1px solid #a53a27}
@media(max-width:500px){#content,footer,header{padding:10px 12px}.row{align-items:flex-start}.top{gap:4px}#msg{flex-basis:100%}.buttons{gap:6px}.buttons input{flex-basis:100%}}
@media print{dialog{display:none}}
</style>
<dialog aria-labelledby="name"><section>
<header><h2 id="name">Logins</h2><button id="refresh">Refresh</button><button id="close">Close</button></header>
<div id="content"><p>Successful sign-ins over 30 days · Berlin time. Devices are identified by their browser. Lab guest sessions last eight hours. Monitor sessions last up to seven days.</p>
<div id="rows"></div></div>
<footer>
<form id="prompt" hidden>
<label for="pw" id="question">Access password</label>
<input id="newGuest" type="password" maxlength="256" placeholder="New guest password" aria-label="New guest password" autocomplete="new-password" hidden>
<div class="buttons"><input id="pw" type="password" maxlength="256" autocomplete="off" placeholder="Access password" required>
<button id="cancel" type="button">Cancel</button><button id="confirm">End session</button></div>
</form>
<div role="status" id="msg"></div>
<button type="button" id="addGuest" hidden>Add guest password</button>
<button class="danger right" id="all" type="button">End all other sessions</button>
</footer></section></dialog>`;

function ownerDialog(markup){
  const host=document.createElement("div");
  host.style.display="contents";
  document.body.append(host);
  const root=host.attachShadow({mode:"open"});
  root.innerHTML=markup;
  const $=id=>root.getElementById(id);
  const dlg=root.querySelector("dialog");
  const dates=new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit",timeZone:"Europe/Berlin"});
  const fmt=t=>dates.format(t);
  const endpoint="/api/nucleosome-logins";
  const method={"lab-owner":"Lab owner",lab:"Lab guest",main:"Main",additional:"Additional",guest:"Guest",legacy:"Earlier login"};
  const add=(parent,tag,text,cls="")=>{
    const el=document.createElement(tag);el.className=cls;el.textContent=text;parent.append(el);return el;
  };
  let target="",revision=0,canEnroll=false;
  function reset(){
    target="";$("pw").value="";$("newGuest").value="";$("newGuest").required=false;$("newGuest").hidden=true;
    $("addGuest").hidden=!canEnroll;$("prompt").hidden=true;$("all").hidden=false;$("msg").textContent="";
  }
  function ask(value,description){
    reset();target=value;$("addGuest").hidden=true;$("all").hidden=true;
    $("question").textContent=description+" Enter your access password to confirm.";
    $("confirm").textContent=value==="others"?"End all others":"End session";
    $("prompt").hidden=false;$("pw").focus();
  }
  function draw(rows){
    $("rows").replaceChildren();
    for(const active of [true,false]){
      const group=rows.filter(r=>(r.state==="active")===active);
      if(!group.length)continue;
      add($("rows"),"h3",(active?"Active":"Ended")+" · "+group.length);
      for(const row of group){
        const line=add($("rows"),"div","","row"+(active?"":" past"));
        const info=add(line,"div","","info"), title=add(info,"div","","top");
        add(title,"b",row.device);
        add(title,"span",row.kind==="lab"&&row.labPasswordNumber
          ?"Lab guest · Password "+row.labPasswordNumber:method[row.kind],"tag");
        if(row.current)add(title,"span","This browser","tag");
        add(info,"small","Signed in "+fmt(row.started)+" · Last seen "+fmt(row.seen));
        if(!active)add(info,"small",row.state[0].toUpperCase()+row.state.slice(1)+" "+fmt(row.ended||row.expires));
        if(active && !row.current){
          add(line,"button","End session","danger").onclick=()=>ask(row.id,"End "+row.device+" from "+fmt(row.started)+"?");
        }
      }
    }
  }
  async function load(){
    const seq=++revision;reset();$("msg").textContent="Loading…";
    try{
      const r=await fetch(endpoint,{cache:"no-store"});
      if(r.status===401 || r.status===403){location.replace(location.pathname);return;}
      if(!r.ok)throw Error();
      const data=await r.json();
      if(seq===revision){canEnroll=data.guestReady===false;$("addGuest").hidden=!canEnroll;draw(data.rows);$("msg").textContent="";}
    }catch{if(seq===revision)$("msg").textContent="Unable to load sessions. Try Refresh.";}
  }
  document.getElementById("show-logins").onclick=()=>{dlg.showModal();load();};
  $("refresh").onclick=load;
  $("close").onclick=()=>dlg.close();
  dlg.onclose=()=>{revision++;reset();$("rows").replaceChildren();};
  $("cancel").onclick=reset;
  $("addGuest").onclick=()=>{
    ask("add-guest","Create one guest password for all tabs.");
    $("newGuest").hidden=false;$("newGuest").required=true;
    $("confirm").textContent="Save guest password";$("newGuest").focus();
  };
  $("all").onclick=()=>ask("others","End every session except this browser?");
  $("prompt").onsubmit=async e=>{
    e.preventDefault();
    if(!target||$("confirm").disabled)return;
    const adding=target==="add-guest";
    const body=JSON.stringify({target,password:$("pw").value,guest:adding?$("newGuest").value:undefined});
    $("newGuest").value="";
    $("pw").value="";$("confirm").disabled=true;
    try{
      const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body,cache:"no-store"});
      if(!r.ok){$("msg").textContent=(await r.json()).error||"Try again.";$("pw").focus();return;}
      await load();
      if(!$("msg").textContent)$("msg").textContent=adding?"Guest access saved.":"Access ended.";
    }catch{$("msg").textContent="Could not confirm. Refresh the list.";}
    finally{$("confirm").disabled=false;}
  };
}

export function withLoginControls(html,identity,{adminPage=false}={}){
  const manage=identity.owner && adminPage;
  const adminButton=manage?'<button id="show-logins" type="button" aria-haspopup="dialog">Logins</button>':
    '<button id="show-logins" type="button" onclick="location.assign(&quot;/lab/owner&quot;)">Admin</button>';
  const tools='<div class="session-links">'+(identity.owner?adminButton:'')+
    '<button type="button" id="end-here">Sign out</button></div></div>';
  const scripts='<script type="module">('+accountBar.toString()+')('+JSON.stringify(identity.id)+');'+
    (manage?'('+ownerDialog.toString()+')('+JSON.stringify(panel)+');':'')+'</script>';
  return html.replace("</head>",()=>'<style>'+barCSS+'</style></head>')
    .replace('<nav class="workspace-tabs"','<div class="session-bar"><nav class="workspace-tabs"')
    .replace("</nav>",()=>"</nav>"+tools).replace("</body>",()=>scripts+"</body>");
}
