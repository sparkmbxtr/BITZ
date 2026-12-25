export async function startExplorer(makeModel,readDNA) {
  const $=id=>document.getElementById(id);
  const fmt=n=>n==null?"—":n.toLocaleString("en-US");
  const sign=d=>d==null?"—":(d>0?"+":d<0?"−":"")+fmt(Math.abs(d));
  const esc=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const offline=$("atlas-data");
  const unpack=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
  let supplied=null;
  async function get(kind) {
    if(supplied || offline) return unpack((supplied||JSON.parse(offline.textContent))[kind]);
    const r=await fetch("/api/remodeler-"+kind,{cache:"no-store"});
    if(!r.ok)throw new Error(r.status===401?"Sign in again to open the protected tracks.":"The protected file is unavailable.");
    return new Uint8Array(await r.arrayBuffer());
  }
  async function init() {
    const bytes=await get("dyads");
    const plain=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const data=await new Response(plain).json();
    if(data.v!==1||data.tracks.length!==36)throw new Error("Unrecognised dataset");
    display(data);
  }
  function display(data) {
    const {catalog,lower,nearest,pair,bounds,scan,windowPairs,mtScan,rankHits,leaders,reverseScan,checkOrder,atlasOrder,annotation}=makeModel(data);
    const {genes,tracks,lengths,loci}=data;
    const sheets=loci.filter(l=>l.page).sort((a,b)=>a.page-b.page);
    const atlas=[...sheets,...loci.filter(l=>!l.page)];
    const all=[...new Set(catalog.map(t=>t.name))];
    let enabled=null, chosen=new Set(catalog.map(r=>r.i)), hist="";
    let c=atlas[0].c, p=atlas[0].p, selected=0, shown=[], seq=null, refStatus="Loading sacCer3…";
    let view, width, locus;
    const chr=k=>k==="Mito"?"chrM":"chr"+k;
    const label=(k,q)=>chr(k)+" · "+fmt(q);
    const setName=t=>t.histoneName+" · "+(t.set==="scz"?"scz":t.histone);
    const name=t=>t.name+" · "+(t.set==="Ct"?"Drosophila":t.set)+" · "+t.condition;
    const histones=rows=>[...new Set(rows.map(t=>t.histoneName))];
    const sampleHistones=i=>catalog.find(t=>t.i===i)?.histoneName ??
      (i===10||i===11?"Unassigned":catalog.find(t=>t.mock===i)?.histoneName+" (label)");
    const control=t=>t.pairing==="matched"?"4 h label match":t.pairing==="shared"?"shared "+t.set+" mock · provisional":"no assigned mock";
    const core=(k,d)=>d==null||!seq?"":seq(k,d-73,d+73);
    const base=()=>c+"_"+p;
    const spot=q=>q==null?"—":(q<view.start?"← ":q>view.end?"→ ":"")+fmt(q);
    const f=(min,max,n)=>Math.max(min,Math.min(max,n));
    const opt=(v,s)=>'<option value="'+esc(v)+'">'+esc(s)+'</option>';
    $("chrom").innerHTML=Object.keys(lengths).map(x=>opt(x,chr(x))).join("");
    $("enzymes").innerHTML=['All',...all].map(n=>'<button data-name="'+n+'" aria-pressed="true">'+n+'</button>').join("");
    $("choices").innerHTML=catalog.map(t=>'<label><input type="checkbox" checked value="'+t.i+'"><span>'+esc(name(t))+'<small>'+control(t)+'</small></span></label>').join("");
    $("inventory").innerHTML=tracks.map((t,i)=>'<div><b>'+fmt(Object.values(t.coords).reduce((n,a)=>n+a.length,0))+' calls</b><code>'+esc(t.path)+'</code><button data-bed="'+i+'">BED</button></div>').join("");
    $("source").textContent="36 BED/RDS pairs  ·  "+fmt(tracks.reduce((n,t)=>n+Object.values(t.coords).reduce((a,r)=>a+r.length,0),0))+" calls  ·  16 nuclear chromosomes + chrM  ·  6,692 SGD gene records  ·  UCSC sacCer3, sgdGene and sgdToName  ·  21 Dec 2026";
    $("load").hidden=true;$("explorer").hidden=false;
    function go(k,q,reset=false) {
      if(!Object.hasOwn(lengths,k)||!Number.isInteger(q)||q<1||q>lengths[k]) {
        $("error").textContent="Choose a coordinate from 1 to "+fmt(lengths[k]||lengths[c])+" on the selected chromosome.";
        $("error").hidden=false;return;
      }
      $("error").hidden=true;emptyAlignment=false;c=k;p=q;
      if(reset&&!inMt())$("zoom").value="2000";
      render();
    }
    function jump(id){const l=loci.find(x=>x.id===id);if(l)go(l.c,l.p,true);}
    function search(evt) {
      evt.preventDefault();
      const q=$("query").value.trim().toUpperCase().replaceAll(",","");
      if(loci.some(x=>x.id===q))return jump(q);
      const m=q.match(/^(?:(?:CHR)?([IVXM]+)\s*[:\s]\s*)?(\d+)$/);
      if(m)return go(m[1]==="M"?"Mito":m[1]||c,Number(m[2]),true);
      for(const [k,list] of Object.entries(genes)){
        const hit=list.find(g=>g[3].toUpperCase()===q||g[4].toUpperCase()===q);
        if(hit)return go(k,Math.floor((hit[0]+hit[1])/2),true);
      }
      $("error").hidden=false;$("error").textContent="Try a gene symbol, an ORF, a candidate ID, or a coordinate such as chrIV:500000.";
    }
    function inGroup(t) {
      return (!enabled || enabled.has(t.name)) && (!hist || t.histone===hist);
    }
    const useMock=t=>t.pairing==="matched"||(t.pairing==="shared"&&$("evidence").value==="shared");
    function compare(t) {
      const v=$("filter").value;
      if(v==="near"||v==="far")return useMock(t) && t.delta!==null && (v==="near"?Math.abs(t.delta)<=5:Math.abs(t.delta)>5);
      return !v||t.pairing===v;
    }
    function svg(w,h,html){
      return '<svg viewBox="0 0 '+w+' '+h+'" width="100%" height="'+h+'" preserveAspectRatio="none" aria-hidden="true">'+html+'</svg>';
    }
    function text(x,y,value,cls="",a="middle"){
      return '<text x="'+x+'" y="'+y+'" class="'+cls+'" text-anchor="'+a+'">'+esc(value)+'</text>';
    }
    function point(v){return (v-view.start+0.5)*width/view.w;}
    function rect(x,y,w,h,cls){return '<rect x="'+x+'" y="'+y+'" width="'+Math.max(.4,w)+'" height="'+h+'" class="'+cls+'"/>';}
    // Genome-wide ranking is independent of the current cursor and zoom.
    let mapCache="",rankCache="",mapped=[],eligible=[],byChrom={},here=[],currentHit=null,chosenHit=null;
    let matchPage=0,ctSubset=null,hoverBins=new Map(),paintedChrom="";
    const pageSize=8;
    const atlasNames=new Map(loci.map(l=>[l.c+"_"+l.p,l.id]));
    const headerName=i=>tracks[i].path.split("/").pop().split("_nucleR")[0];
    const shortGap=h=>h.lo===null?"—":h.lo===h.hi?fmt(h.lo):fmt(h.lo)+"–"+fmt(h.hi);
    const contains=(h,t)=>!!(h && (h.mask&t.bit));
    function geneAt(h){
      if(h.gene!==undefined)return h.gene;
      h.gene=genes[h.c].filter(g=>g[0]<=h.p&&h.p<=g[1]).map(g=>g[4]).join(" / ")||"Intergenic";
      return h.gene;
    }
    function hitLabel(h) {
      return [atlasNames.get(h.c+"_"+h.p),geneAt(h),label(h.c,h.p)].filter(Boolean).join(" · ");
    }
    function hitNote(h){
      return "#"+fmt(h.rank)+" · "+hitLabel(h)+" · "+h.n+"/"+eligible.length+" conditions · "+h.span+" bp span · |Δ| "+shortGap(h)+(h.lo===null?"":" bp");
    }
    const distinct=()=>$("distinct").value==="yes";
    const enzymesFor=h=>[...new Set(eligible.filter(t=>contains(h,t)).map(t=>t.name))];
    // Keep the inspection choice separate from the reproducible genome-wide rank.
    let mt=null,mtSaved=null,mtInvalid=false,inspecting=null;
    const mtChoices=new Map();
    function mtLabel(){
      if(mtInvalid)return "Check MT range";
      return mt.order==="target"?"Target "+fmt(mt.target)+" bp":"Farthest in range";
    }
    // The local view filters visible centres without moving the chosen base.
    let localPairs=false,gapWidth=0,gapKey="",gapOffset=0,gapSelected="",gapResults;
    const gapSize=32;
    const inMt=()=>localPairs||!!mt;
    const dnaCentre=()=>localPairs&&single?(gapResults?.reference?.d??p):p;
    const picked=t=>localPairs?t.pairKey===gapSelected:t.i===selected;
    let single=true,refDyad=null,refMock=null,refBase="",manualEvidence=false;
    const countLabel=(n,noun)=>fmt(n)+" "+noun+(n===1?"":"s");
    function clearReference(){
      refDyad=null;refMock=null;gapKey="";
    }
    function anchorMenu(id,choices,coordinate,suffix){
      const select=$(id);
      const option=x=>opt(x,fmt(x)+suffix(x)+" · "+fmt(choices.counts.get(x)??(id==="dyadAnchor"?gapResults.reference.support:gapResults.reference.conditions))+" cond.");
      const html=(coordinate!==null&&!choices.counts.has(coordinate)?option(coordinate):"")+
        choices.values.map(option).join("");
      if(select.lastMenu!==html){
        select.innerHTML=html||opt("","No call in range");
        select.lastMenu=html;
      }
      select.disabled=!html;
      select.value=coordinate===null?"":String(coordinate);
    }
    function showReference(ref){
      $("mtSingle").setAttribute("aria-pressed",String(single));
      $("mtEvery").setAttribute("aria-pressed",String(!single));
      $("mtTolerances").hidden=!single;
      $("mtSupport").textContent="";
      if(!single)return;
      for(const id of ["dyad","mock"]){
        const value=+$(id+"Tolerance").value;
        $(id+"TolValue").textContent="±"+value+" bp";
        $(id+"Tolerance").setAttribute("aria-valuetext","±"+value+" bp");
      }
      if(!ref){
        $("dyadAnchor").disabled=$("mockAnchor").disabled=true;
        return;
      }
      refDyad=ref.d;refMock=ref.m;
      anchorMenu("dyadAnchor",ref.ds,ref.d,()=>"");
      anchorMenu("mockAnchor",ref.ms,ref.m,x=>" ("+sign(x-ref.d)+")");
      $("mtSupport").textContent=ref.d===null?"No dyad in view":
        label(c,ref.d)+" · "+countLabel(ref.support,"condition")+" at this dyad · "+
        ref.conditions+" with matching mock · "+countLabel(ref.controls,"distinct mock track");
    }
    function chooseSingle(on){
      if(on===single)return;
      const row=shown.find(picked);
      single=on;clearReference();
      if(on&&row){refDyad=row.d;refMock=row.m;}
      redrawPairs();
    }
    $("mtSingle").onclick=()=>chooseSingle(true);
    $("mtEvery").onclick=()=>chooseSingle(false);
    function setGap(a,b){
      $("windowMin").value=String(a);$("windowMax").value=String(b);
    }
    function gapSettings(){
      if(gapWidth!==view.w){
        if(refDyad!==null&&(refDyad<view.start||refDyad>view.end))clearReference();
        if(refMock!==null&&(refMock<view.start||refMock>view.end))refMock=null;
        const low=$("windowMin").valueAsNumber,high=$("windowMax").valueAsNumber;
        const a=Number.isInteger(low)&&low>=0&&low<view.w?low:0;
        const b=!gapWidth||high===gapWidth||!Number.isInteger(high)?view.w:Math.min(high,view.w);
        setGap(a,b);gapWidth=view.w;
        for(const id of ["windowMin","windowMax","gapLow","gapHigh"])$(id).max=String(view.w);
        $("gapEnd").textContent=fmt(view.w)+" bp";
        $("gapBand").disabled=view.w<1000;
      }
      const min=$("windowMin").valueAsNumber,max=$("windowMax").valueAsNumber;
      const lo=f(0,view.w,min||0),hi=f(lo,view.w,Number.isFinite(max)?max:view.w);
      $("gapLow").value=String(lo);$("gapHigh").value=String(hi);
      $("gapLow").setAttribute("aria-valuetext",fmt(lo)+" bp");
      $("gapHigh").setAttribute("aria-valuetext",fmt(hi)+" bp");
      $("gapTrack").style.setProperty("--lo",100*lo/view.w+"%");
      $("gapTrack").style.setProperty("--hi",100*hi/view.w+"%");
      $("gapLow").style.zIndex=hi===view.w&&lo===hi?"1":"";
      return {min,max,side:$("gapSide").value,nearestOnly:$("gapNearest").checked,shared:$("evidence").value==="shared"};
    }
    function gapRows(rows){
      const params=gapSettings(),aligned=$("gapAligned").checked;
      const baseKey=c+"_"+p;
      if(refBase!==baseKey){clearReference();refBase=baseKey;}
      if(single)params.anchor={centre:p,dyad:refDyad,mock:refMock,
        dyadTol:+$("dyadTolerance").value,mockTol:+$("mockTolerance").value};
      const key=JSON.stringify([rankCache,c,p,view.start,view.end,params,aligned]);
      if(key!==gapKey){
        gapResults=windowPairs(rows,c,view,params,aligned?here:null);
        gapOffset=0;gapKey=key;
      }
      const {total,dyads,valid,scope,reference}=gapResults;
      showReference(reference);
      const page=gapResults.page(gapOffset,gapSize);
      if(!page.some(picked))gapSelected=page[0]?.pairKey??"";
      selected=page.find(picked)?.i??null;
      $("gapPages").hidden=total<=gapSize;
      $("gapJump").max=String(Math.max(1,Math.ceil(total/gapSize)));
      $("gapJump").value=String(1+gapOffset/gapSize);
      $("gapPage").textContent=fmt(gapOffset+1)+"–"+fmt(gapOffset+page.length)+" of "+fmt(total);
      $("gapPrev").disabled=!gapOffset;$("gapNext").disabled=gapOffset+page.length>=total;
      $("gapCount").classList.toggle("mtWarn",!valid||!total||!scope.length);
      $("gapCount").textContent=!valid?"Choose whole bp from 0 to "+fmt(view.w)+", minimum ≤ maximum.":
        single&&!total?"No supporting dyad here. Choose a location or widen the dyad tolerance.":
        !scope.length?(rows.some(t=>t.pairing==="shared")?"Shared mocks are off. Choose Include shared above.":"No assigned control in the selected tracks."):
        single&&reference.conditions===0?"No mock in range · dyad support unchanged":
        single?"Mock comparison · "+(params.min===params.max?"exactly "+fmt(params.min):fmt(params.min)+"–"+fmt(params.max))+" bp":
        !total?"No pairs in this distance range.":
        fmt(total)+(total===1?" pair":" pairs")+" · "+fmt(dyads)+(dyads===1?" dyad call":" dyad calls")+" · "+
        (params.min===params.max?"exactly "+fmt(params.min):fmt(params.min)+"–"+fmt(params.max))+" bp";
      $("gapInfo").textContent=
        (aligned?"Aligned conditions · span ≤"+$("matchSpan").value+" bp":single?"Ranked by dyad agreement":"All visible dyads")+
        " · "+scope.length+"/"+rows.length+" tracks with enabled controls"+(scope.some(t=>t.pairing==="shared")?" · Shared controls are provisional":"")+
        " · Positional screen only. January read counts pending.";
      $("mtExport").disabled=!total;$("mtPlot").disabled=false;
      $("mtExport").textContent=single?"Location CSV":total>gapSize?"Page CSV":"Window CSV";
      return page;
    }
    function redrawPairs(){
      const available=catalog.filter(inGroup);
      renderRows(available,available.filter(t=>chosen.has(t.i)),true);
    }
    $("gapJump").onchange=()=>{
      const page=f(1,Math.ceil(gapResults.total/gapSize),Math.round(+$("gapJump").value));
      gapOffset=(page-1)*gapSize;redrawPairs();
    };
    $("gapPrev").onclick=()=>{gapOffset-=gapSize;redrawPairs();};
    $("gapNext").onclick=()=>{gapOffset+=gapSize;redrawPairs();};
    $("gapAll").onclick=()=>{refMock=null;setGap(0,view.w);redrawPairs();};
    $("gapBand").onclick=()=>{refMock=null;setGap(500,1000);redrawPairs();};
    $("mtWindow").oninput=e=>{
      const id=e.target.id;
      if(id==="gapJump")return;
      if(id==="dyadAnchor"){refDyad=+e.target.value;refMock=null;}
      if(id==="mockAnchor")refMock=+e.target.value;
      if(id==="gapAligned")clearReference();
      if(["gapLow","gapHigh","gapSide","gapNearest","windowMin","windowMax"].includes(id))refMock=null;
      if(id==="gapLow"||id==="gapHigh"){
        const a=+$("gapLow").value,b=+$("gapHigh").value;
        if(id==="gapLow")setGap(Math.min(a,b),b);
        else setGap(a,Math.max(a,b));
      }
      redrawPairs();
    };
    // Track clicks move the closer handle. With coincident handles the click
    // direction decides which endpoint to move, leaving exact gaps reversible.
    $("gapTrack").onpointerdown=e=>{
      if(e.target.tagName==="INPUT")return;
      const box=$("gapTrack").getBoundingClientRect();
      const value=f(0,view.w,Math.round((e.clientX-box.left-9)*view.w/(box.width-18)));
      const a=+$("gapLow").value,b=+$("gapHigh").value;
      refMock=null;
      setGap(value<(a+b)/2?value:a,value<(a+b)/2?b:value);redrawPairs();
    };
    function mtParams(){
      const isolated=$("mtIsolate").checked;
      const fit=$("mtFit");
      if(isolated&&!fit.disabled){fit.dataset.previous=String(fit.checked);fit.checked=true;}
      if(!isolated&&fit.disabled)fit.checked=fit.dataset.previous==="true";
      fit.disabled=isolated;
      $("mtTargetLabel").hidden=$("mtOrder").value!=="target";
      return {min:$("mtMin").valueAsNumber,max:$("mtMax").valueAsNumber,
        order:$("mtOrder").value,target:$("mtOrder").value==="target"?$("mtTarget").valueAsNumber:0,
        side:$("mtSide").value,nearestOnly:$("mtNearest").checked,
        fit:isolated||$("mtFit").checked,isolated};
    }
    function mtUpdate(){
      if(mt)mt=mtParams();
      refresh();
    }
    function mtMode(on,rank=false){
      if(on===inMt()&&rank===!!mt)return;
      if(on){
        if(!inMt()){
          leaveCt();mtSaved={};single=true;clearReference();manualEvidence=false;
          for(const id of ["rankBy","matchSpan","filter","matchMode","evidence"])mtSaved[id]=$(id).value;
          $("filter").value="";$("matchSpan").value="0";$("matchMode").value="overlap";
          $("audit").open=false;
        }
        if(mt&&!rank){
          const row=shown.find(picked);
          single=true;clearReference();refBase=c+"_"+p;
          if(row?.mtRow){refDyad=row.d;refMock=row.m;}
          gapWidth=0;setGap(0,0);$("gapSide").value="both";
          $("gapNearest").checked=$("gapAligned").checked=false;
        }
        localPairs=!rank;mt=rank?mtParams():null;
        $("rankBy").value=rank?"far":"span";
        if(localPairs)emptyAlignment=false;
      }else{
        mt=null;localPairs=false;
        for(const [id,value] of Object.entries(mtSaved))$(id).value=value;
        mtSaved=null;gapKey="";gapResults=null;
      }
      $("mtToggle").setAttribute("aria-expanded",String(on));
      $("mtToggle").textContent=on?"Exit MT pairs":"MT pairs";
      $("mtOptions").hidden=!on;$("mtSearch").hidden=!rank;$("mtWindow").hidden=!localPairs;
      $("mtLocal").setAttribute("aria-pressed",String(localPairs));
      $("mtGlobal").setAttribute("aria-pressed",String(rank));
      $("mtIntro").textContent=rank?"Genome-wide search · each dyad needs an assigned mock in range":
        localPairs?"Compare conditions at one DNA location · adjust either track tolerance below":"Display dyad–mock combinations in the current window";
      $("rankBy").parentElement.hidden=$("filter").parentElement.hidden=on;
      $("audit").hidden=$("screen").hidden=on;
      $("mapCsv").textContent=rank?"MT pairs CSV":"Export matches";
      $("mtExport").textContent="MT pairs CSV";
      $("mtPlot").textContent=localPairs?"Track tolerances ↓":"Show alignment ↓";
    }
    function openMt(){
      mtMode(true);render();
      $(window.innerWidth<740?"mtWindow":"mtBar").scrollIntoView({block:"start"});
    }
    $("mtToggle").onclick=()=>{if(inMt()){mtMode(false);if(emptyAlignment)refresh();else render();}else openMt();};
    $("mtLocal").onclick=openMt;
    $("mtGlobal").onclick=()=>{mtMode(true,true);refresh();};
    $("mtSearch").oninput=mtUpdate;
    function mtDefaults(){
      for(const id of ["mtMin","mtMax","mtTarget"])$(id).value=$(id).defaultValue;
      $("mtFit").disabled=false;
      for(const id of ["mtNearest","mtFit","mtIsolate"])$(id).checked=false;
      $("mtOrder").value="far";$("mtSide").value="both";
    }
    $("mtDefault").onclick=()=>{
      mtDefaults();$("matchSpan").value="0";$("matchMode").value="overlap";mtUpdate();
    };
    function mtPreset(chd){
      clearReference();manualEvidence=false;
      hist=chd?"sc":"dm";enabled=new Set([chd?"Chd1":"CtINO80ΔN"]);
      for(const t of catalog.filter(inGroup)){
        if(t.mock!==null)chosen.add(t.i);else chosen.delete(t.i);
      }
      $("evidence").value=chd?"shared":"labels";$("hitScope").value="all";
      $("enzymeMode").value="many";$("matchMode").value="overlap";mtUpdate();
    }
    $("mtChd").onclick=()=>mtPreset(true);
    $("mtCt").onclick=()=>mtPreset(false);
    function mtRule(){
      return "Every contributing dyad needs an assigned mock in range. More conditions rank first, then "+
        (mt.order==="target"?"smallest worst deviation from "+fmt(mt.target)+" bp":"largest minimum absolute gap")+
        ", then tighter dyad span. Equal scores tie. Equidistant choices favour the lower coordinate. Shared controls are provisional and can repeat.";
    }
    function mtStatus(rows){
      if(!mt)return;
      const n=currentList().length;
      $("mtExport").disabled=!n;
      $("mtPlot").disabled=!n;
      const shared=eligible.some(t=>t.pairing==="shared");
      const excluded=rows.length-eligible.length;
      const summary=mtInvalid?"Use whole bases from 0 to 10,000. Minimum ≤ maximum. Target must be in range.":
        !eligible.length?"No eligible pairs. Select a matched Ct track or enable shared controls for Chd1 and other low-assembly tracks.":
        !n?"No matching pairs in this scope. Widen the gap range, adjust Max span or select fewer conditions.":
        fmt(n)+(n===1?" locus · ":" loci · ")+mtLabel()+" · "+fmt(mt.min)+"–"+fmt(mt.max)+" bp inclusive · "+
        (mt.order==="target"?"smallest worst target error":"largest minimum gap")+" after condition coverage.";
      $("mtSummary").classList.toggle("mtWarn",!n);
      $("mtSummary").textContent=summary+" "+eligible.length+"/"+rows.length+" selected tracks eligible"+
        (excluded?" · "+excluded+" excluded (unassigned or shared controls off)":"")+
        (!eligible.length?"":shared?" · Shared controls are provisional. Reuse adds no independent support.":" · 4 h filename matches only.")+
        (eligible.length===1?" Only one eligible track. Agreement cannot be assessed.":"")+
        (mt.isolated?" Both cores must fit with no other called centres in the contributing tracks.":"");
    }
    function mtPair(t){
      const basePair=pair(t,c,p);
      const r=currentHit?.mt?.pairs.find(r=>r.i===t.i);
      if(!r)return basePair;
      const pick=r.choices[mtChoices.get(t.i)??0];
      return {...basePair,m:pick.m,delta:pick.delta,mtRow:r,pick};
    }
    function mtReview(){
      const box=$("mtReview");
      box.hidden=!mt||!currentHit?.mt;
      if(box.hidden){box.replaceChildren();return;}
      const contributors=shown.filter(t=>t.mtRow);
      const row=contributors.find(t=>t.i===selected)||contributors[0];
      const {mtRow:r,pick}=row;
      const match=currentHit.mt;
      const tracksLabel=match.controls===1?"1 mock track":match.controls+" distinct mock tracks";
      const countRows=n=>n+(n===1?" row":" rows");
      const alternatives=r.choices.map((v,i)=>opt(i,fmt(v.m)+" ("+sign(v.delta)+" bp)"+(i===0?" · ranked":""))).join("");
      const other=contributors.filter(t=>Math.abs(t.mtRow.closest-t.d)<t.pick.gap).length;
      const fits=contributors.every(t=>t.pick.fits);
      const extras=contributors.filter(t=>t.mtRow.otherDyads||t.pick.otherMocks).length;
      box.innerHTML='<div class="mtLine"><label>Inspect pair<select id="mtTrack">'+contributors.map(t=>opt(t.i,name(t))).join("")+
        '</select></label><label>Mock call<select id="mtCall">'+alternatives+'</select></label>'+
        '<span>Nearest '+fmt(r.closest)+' ('+sign(r.closest-r.d)+' bp) · Other calls in insert · '+r.otherDyads+' remodeler / '+pick.otherMocks+' mock</span></div>'+
        '<b>'+tracksLabel+' · '+countRows(other)+' with a closer mock · '+countRows(extras)+' with extra insert calls</b> · '+
        (!match.complete?"Insert crosses chromosome edge":fits?"All 147 bp cores fit the centred 1,500 bp insert":"At least one core extends outside the centred 1,500 bp insert")+
        '. '+(mtChoices.size?"Plot and Save CSV use your selection. Ranks stay fixed.":r.choices.length>1?"Change the mock call to inspect alternatives.":"One qualifying mock for this row.");
      $("mtTrack").value=String(row.i);$("mtCall").value=String(mtChoices.get(row.i)??0);
      $("mtTrack").onchange=e=>{selected=+e.target.value;render();$("mtTrack").focus({preventScroll:true});};
      $("mtCall").onchange=e=>{
        const i=+e.target.value;
        if(i)mtChoices.set(row.i,i);else mtChoices.delete(row.i);
        selected=row.i;render();$("mtCall").focus({preventScroll:true});
      };
    }
    function mtCsv(){
      const out=[["rank","chromosome","centre1","span_bp","conditions","distinct_mock_tracks","condition","remodeler_file","dyad1","assignment","mock_file","mock1","delta_bp","abs_gap_bp","ranked_choice","nearest_mock1","other_dyads_in_insert","other_mocks_in_insert","both_cores_fit","insert_start1","insert_end1","min_bp","max_bp","side","order","target_bp","nearest_required","fit_required","isolated","match","span_limit","mock_scope","dyad_reads_pending","mock_reads_pending"]];
      for(const h of currentList())for(const r of h.mt.pairs){
        const t=eligible.find(t=>t.i===r.i);
        r.choices.forEach((v,i)=>out.push([h.rank,chr(h.c),h.p,h.span,h.n,h.mt.controls,name(t),tracks[t.i].path,r.d,control(t),tracks[r.control].path,v.m,v.delta,v.gap,i===0,r.closest,r.otherDyads,v.otherMocks,v.fits,h.p-750,h.p+749,mt.min,mt.max,mt.side,mt.order,mt.order==="target"?mt.target:"",mt.nearestOnly,mt.fit,mt.isolated,$("matchMode").value,$("matchSpan").value,$("evidence").value,"",""]));
      }
      save("SPARK_MT_pairs.csv","\uFEFF"+out.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(",")).join("\r\n"),"text/csv");
    }
    $("mtExport").onclick=()=>localPairs?csv():mtCsv();
    $("mtPlot").onclick=()=>$(localPairs?"mtWindow":"alignState").scrollIntoView({block:"start"});
    function rankingRules(){
      const crit=$("rankBy").value;
      const ordering=crit==="span"?"Tighter spans rank first at equal coverage.":
        "At equal coverage, more evaluated pairs rank first, then "+(crit==="far"?"the largest minimum":"the smallest maximum")+" absolute mock gap, then tighter span. No mock data means no mock rank.";
      const scope=$("matchMode").value;
      const rule=scope==="ct"?"The Ct screen uses the original centres. Only its four 4 h filename matches supply gaps.":
        scope==="each"?"Each remodeler remaining after the row filters must contribute at least one call.":scope==="all"?"Every eligible condition must contribute a dyad.":
        scope==="any"?"Singletons are included.":"Two or more conditions must agree, or one if only one is selected.";
      if(mt)return (distinct()?"Non-overlapping windows. ":"All windows. ")+rule+" "+mtRule();
      return (distinct()?"Non-overlapping windows. Keep the highest-ranked interval first and skip windows sharing any of its bases. ":"All windows. Overlapping windows can share calls and even the same centre. ")+rule+" "+(scope==="ct"?"":$("evidence").value==="shared"?"Shared mocks count provisionally. ":"Only 4 h filename matches supply mock gaps. ")+"More contributing conditions rank first. "+ordering+" Equal results share a global rank and colour. Coverage measures agreement across conditions. Multiple conditions may share a preparation.";
    }
    function currentList(){return $("hitScope").value==="all"?mapped:here;}
    let emptyAlignment=false;
    let menuKey="",menuHits=new Map(),menuStart=0,menuCentre="",menuOrder;
    const menuSize=100;
    function atlasMenu(reset=false){
      const local=$("hitScope").value==="chr",list=currentList(),centre=emptyAlignment?"empty":c+"_"+p+"_"+(currentHit?.index??"browse");
      const key=rankCache+"|"+(local?c:"all");
      if(key!==menuKey||reset){menuStart=0;menuOrder=atlasOrder(atlas,list);}
      if(key!==menuKey||reset||menuCentre!==centre){
        menuKey=key;menuCentre=centre;menuHits=new Map();
        const {ranked,other}=menuOrder;
        const heading=mt?mtLabel():$("rankBy").selectedOptions[0].textContent;
        const scope=local?chr(c):"genome";
        $("locusTitle").textContent="Atlas locus · "+heading+" · "+fmt(list.length)+(list.length===1?" result · ":" results · ")+scope;
        const group=(title,body)=>body?'<optgroup label="'+esc(title)+'">'+body+'</optgroup>':"";
        const item=h=>{
          const id=atlasNames.get(h.c+"_"+h.p);
          const value=id&&ranked.get(id)===h?id:"@"+h.index;
          menuHits.set(value,h);
          return opt(value,"#"+fmt(h.rank)+" · "+hitLabel(h)+(inMt()?" · "+countLabel(h.n,"condition"):"")+(mt?" · "+shortGap(h)+" bp":"")+(distinct()?"":" · "+fmt(h.start)+"–"+fmt(h.end)));
        };
        const end=Math.min(menuStart+menuSize,list.length);
        const page=list.slice(menuStart,end);
        let html=group("Genome ranks · "+fmt(menuStart+1)+"–"+fmt(end)+" of "+fmt(list.length),page.map(item).join(""));
        if(menuStart)html+=opt("prev","‹ Previous "+menuSize+" results");
        if(end<list.length)html+=opt("next","Next "+fmt(Math.min(menuSize,list.length-end))+" results ›");
        const remaining=[...ranked].filter(([id])=>!menuHits.has(id)).map(([,h])=>item(h)).join("");
        html+=group("Other ranked atlas centres · genome ranks",remaining);
        if(currentHit&&!menuHits.has("@"+currentHit.index)&&(!locus||ranked.get(locus.id)!==currentHit))
          html+=group("Current window",item(currentHit));
        html+=group("Atlas bookmarks · outside these results",other.map(l=>opt(l.id,"Unranked · "+l.id+" · "+(l.span===null?"Chd1 reference":"Ct")+" · "+l.name+" · "+label(l.c,l.p))).join(""));
        if(emptyAlignment)html=opt("","No matching window")+html;
        else if(!currentHit&&!locus)html+=opt("","Viewing "+label(c,p)+" · unranked");
        $("locus").innerHTML=html;
      }
      $("locus").value=currentHit&&menuHits.has("@"+currentHit.index)?"@"+currentHit.index:locus?.id||"";
      $("firstRank").hidden=!list.length||(list[0]===currentHit&&!menuStart);
      $("firstRank").textContent=list.length&&list[1]?.rank===list[0].rank?"First of tied leaders":"Go to top result";
      const covering=locus&&menuOrder.covering.get(locus.id);
      $("locusNote").textContent=(locus?annotation(locus)+" ":"")+
        (currentHit?"Viewing genome rank #"+fmt(currentHit.rank)+".":covering?"An overlapping window ranks #"+fmt(covering.rank)+" at "+fmt(covering.p)+" ("+sign(covering.p-p)+" bp from this centre).":list.length?"Viewing a centre outside the active results.":"No ranked matches. Atlas bookmarks remain available.");
    }
    $("firstRank").onclick=()=>{menuKey="";jumpHit(currentList()[0]);};
    function selectLocus(value){
      if(value==="prev"||value==="next"){
        menuStart+=value==="prev"?-menuSize:menuSize;
        menuCentre="";atlasMenu();
        jumpHit(currentList()[menuStart]);return;
      }
      const hit=menuHits.get(value);
      if(hit)jumpHit(hit);else jump(value);
    }
    function jumpHit(h){
      if(!h)return;
      chosenHit=h;
      const member=eligible.find(t=>contains(h,t));
      if(member)selected=member.i;
      if(!inMt()&&(+$("zoom").value>2000||+$("zoom").value===0))$("zoom").value="301";
      go(h.c,h.p);
    }
    function rankPage(dir=0){
      if($("rankBox").hidden)return;
      atlasMenu();
      const list=currentList();
      matchPage=f(0,Math.max(0,Math.ceil(list.length/pageSize)-1),matchPage+dir);
      const start=matchPage*pageSize,end=Math.min(list.length,start+pageSize);
      $("rankRule").textContent=rankingRules();
      $("rankRows").innerHTML=list.slice(start,end).map(h=>{
        const notes=h.mt?[h.mt.closer&&h.mt.closer+" closer",h.mt.extra&&h.mt.extra+" with extra calls",!h.mt.fits&&"Outside insert"].filter(Boolean).join(" · "):"";
        const title=eligible.filter(t=>contains(h,t)).map(name).join(" / ");
        return '<tr class="tier'+h.tier+(h===currentHit?' inspected':'')+'" data-hit="'+h.index+'" title="'+esc(title)+'">'+
          '<td><b>#'+fmt(h.rank)+'</b></td><td><button class="hitLink" aria-label="'+esc(hitNote(h))+'">'+esc(hitLabel(h))+'</button><small class="bounds">'+fmt(h.start)+'–'+fmt(h.end)+'</small></td>'+
          '<td class="members">'+esc(enzymesFor(h).join(", "))+'</td>'+
          '<td><span class="meter"><i style="width:'+(100*h.n/eligible.length)+'%"></i></span>'+h.n+'/'+eligible.length+'</td>'+
          '<td>'+h.span+' bp</td><td>'+shortGap(h)+(h.lo===null?"":" bp")+'</td><td>'+h.paired+'/'+h.n+
          (notes?'<small class="bounds mtWarn">'+notes+'</small>':'')+'</td></tr>';
      }).join("")||'<tr><td colspan="7">No matches in this scope. Change the scope or the selection.</td></tr>';
      $("pageLabel").textContent=list.length?fmt(start+1)+"–"+fmt(end)+" of "+fmt(list.length):"0 matches";
      $("pageBack").disabled=!start;$("pageNext").disabled=end>=list.length;$("mapCsv").disabled=!list.length;
    }
    function updateMap(rows,follow){
      const mode=$("matchMode").value,filter=$("filter").value,rank=$("rankBy").value,span=+$("matchSpan").value;
      const ct=mode==="ct",shared=!ct&&$("evidence").value==="shared";
      $("evidence").disabled=ct||filter==="matched"||filter==="unpaired";
      $("evidence").value=shared?"shared":"labels";
      const gapFilter=filter==="near"||filter==="far";
      const scanKey=[localPairs,rows.map(t=>t.i).join(","),filter,span,mode,shared,ct?$("keep").value:"",JSON.stringify(mt)].join("|");
      const key=scanKey+"|"+rank+"|"+distinct();
      if(rankCache!==key){
        if(mapCache!==scanKey){
          const res=mt?mtScan(rows,mode,span,shared,mt):scan(rows,filter,mode,span,ct?ctSubset:null,shared);
          mtInvalid=!!res.invalid;
          eligible=res.scope;mapCache=scanKey;allWindows=res.hits;
        }
        mapped=rankHits(allWindows.filter(h=>rank==="span"||h.paired>0),rank,distinct());
        firstCount=mapped.filter(h=>h.rank===1).length;
        matchPage=0;rankCache=key;byChrom={};chosenHit=null;paintedChrom="";
        for(const k of Object.keys(lengths))byChrom[k]=[];
        for(const h of mapped)byChrom[h.c].push(h);
        for(const item of $("chrom").options)item.textContent=chr(item.value)+" · "+fmt(byChrom[item.value].length);
      }
      // Resolve the new ranking before reading any locus, lane, mock or sequence.
      if(follow){
        const target=($("hitScope").value==="all"?mapped:byChrom[c])[0];
        emptyAlignment=!target&&!localPairs;
        chosenHit=target??null;
        matchPage=0;menuKey="";
        $("error").hidden=true;
        if(target){
          c=target.c;p=target.p;
          selected=eligible.find(t=>contains(target,t))?.i??null;
        }else selected=null;
      }
      here=byChrom[c];
      mtStatus(rows);
      locus=emptyAlignment?null:loci.find(l=>l.c===c&&l.p===p);
      currentHit=emptyAlignment?null:chosenHit&&chosenHit.c===c&&chosenHit.p===p?chosenHit:here.find(h=>h.p===p)||null;
      if(currentHit!==chosenHit)chosenHit=null;
      if(inspecting!==currentHit){mtChoices.clear();inspecting=currentHit;}
      atlasMenu();
      $("hitNumber").textContent=fmt(here.length)+" on "+chr(c);
      $("hitTotal").textContent=fmt(mapped.length)+" genome-wide";
      $("bestMatch").disabled=!here.length;
      $("hitPrev").disabled=$("hitNext").disabled=!currentList().length;
      $("presetSpan").textContent=span+" bp";
      $("targets").value=ct&&currentHit&&locus?locus.id:"";
      const brief=eligible.length+" eligible "+(eligible.length===1?"condition":"conditions");
      const source=shared?"Shared mocks included provisionally.":"Only matching 4 h filenames count for mock gaps.";
      const explanation=mt&&!mapped.length?$("mtSummary").textContent:!eligible.length?(gapFilter&&!shared?"No eligible pairs. Shared mocks require opt-in.":"Select eligible conditions.") :
        !mapped.length?(rank!=="span"&&allWindows.length&&!allWindows.some(h=>h.paired)?"No mock evidence for this selection. Change mock scope or rank by dyad agreement.":span===0?"No exact match at 0 bp. Try a wider span or fewer conditions.":"No match. Widen the span or select fewer conditions.") :
        !here.length?"No match on "+chr(c)+". Choose another chromosome or open the genome-wide list.":
        currentHit?"#"+fmt(currentHit.rank)+" genome-wide · "+currentHit.n+"/"+eligible.length+" conditions · "+currentHit.span+" bp span · "+currentHit.paired+" gaps scored"+(currentHit.paired?" · |Δ| "+shortGap(currentHit)+" bp":""):
        brief+" · click a coloured tick or choose Best on chr.";
      $("hitNow").textContent=explanation+(currentHit?" · "+enzymesFor(currentHit).length+"/"+new Set(eligible.map(t=>t.name)).size+" remodelers":"");
      const activeNames=[...new Set(eligible.map(t=>t.name))];
      const sources=histones(eligible);
      const pool=activeNames.length>1?"Combined · "+activeNames.length+" remodelers":activeNames[0]||"No eligible tracks";
      $("rankStatus").textContent=pool+" · "+(distinct()?"Non-overlapping":"All windows")+" · "+
        (mapped.length?fmt(firstCount)+" at rank 1":"No ranked window")+
        (emptyAlignment?" · No alignment":currentHit?"":" · Manual inspection")+
        (sources.length>1?" · Mixed histones. Positional agreement alone cannot establish enzyme specificity.":sources.length?" · "+sources[0]+" histones":"");
      $("genomeBest").hidden=!mapped.length;
      const excluded=[...new Set(rows.map(t=>t.name))].filter(n=>!activeNames.includes(n));
      if(excluded.length)$("rankStatus").textContent+=" · Excluded by filters: "+excluded.join(", ");
      if(!emptyAlignment)$("rankStatus").textContent+=" · Viewing "+(atlasNames.get(c+"_"+p)||label(c,p))+(currentHit?" · #"+fmt(currentHit.rank):" · outside the ranked centres");
      $("genomeBest").textContent=!mapped.length?"":firstCount===1?"Go to genome #1 · "+hitLabel(mapped[0]):
        firstCount===2?"Two tied at #1 · "+mapped.slice(0,2).map(hitLabel).join(" / "):fmt(firstCount)+" tied at #1 · View ranked list";
      showLeaders();
      if(!inMt()&&$("audit").open)showAudit(rows,{filter,mode,span,shared,keep:$("keep").value},scanKey+"|"+distinct());
      $("evidenceNote").textContent=ct?"Ct screen · "+$("screenSet").selectedOptions[0].textContent+" · "+$("keep").selectedOptions[0].textContent:
        (rank!=="span"||gapFilter?source+" ":"")+brief+" · "+$("matchMode").selectedOptions[0].textContent;
      if(paintedChrom!==c){matchPage=0;paintedChrom=c;}
      if(currentHit&&!$("rankBox").hidden)matchPage=Math.floor(currentList().indexOf(currentHit)/pageSize);
      rankPage();
    }
    let allWindows=[],soloKey="",soloData=[],firstCount=0;
    function showLeaders(){
      if($("soloBox").hidden)return;
      const limit=+$("matchSpan").value,key=rankCache;
      if(key===soloKey)return;
      const selection=catalog.filter(t=>inGroup(t)&&chosen.has(t.i));
      soloKey=key;soloData=leaders(limit,distinct(),hist,{selection,filter:$("filter").value,mode:$("matchMode").value,
        rank:$("rankBy").value,shared:$("evidence").value==="shared",ctSubset,mt});
      $("soloRule").textContent="Selected conditions only · "+(mt?mtLabel():$("rankBy").selectedOptions[0].textContent)+" · "+$("matchMode").selectedOptions[0].textContent+
        " · ≤"+limit+" bp. "+rankingRules()+" Open a leader to see all ties for that enzyme.";
      $("soloRows").innerHTML=soloData.map(({enzyme,rows,best},i)=>{
        const h=best[0];
        return '<tr><td><strong>'+esc(enzyme)+'</strong><br>'+esc(histones(rows).join(' / '))+'</td>'+(h?
          '<td>'+best.slice(0,2).map((v,j)=>'<button class="hitLink" data-solo="'+i+'" data-tied="'+j+'">'+esc(hitLabel(v))+'</button>').join("<br>")+
          (best.length>2?"<br>+"+fmt(best.length-2)+" more tied":"")+'</td><td>'+h.n+'/'+rows.length+'</td><td>'+h.span+' bp</td><td>'+fmt(best.length)+'</td>':
          '<td colspan="4">'+(!rows.length?"No eligible conditions":$("rankBy").value!=="span"?"No qualifying window with a scored mock":"No qualifying window")+'</td>')+'</tr>';
      }).join("")||'<tr><td colspan="5">Select conditions to compare.</td></tr>';
    }
    function soloOpen(open){
      $("soloBox").hidden=!open;$("soloRanks").setAttribute("aria-expanded",open);
      if(open){revealRanks(false);showLeaders();}
    }
    $("soloRanks").onclick=()=>soloOpen($("soloBox").hidden);
    $("closeSolo").onclick=()=>soloOpen(false);
    $("soloRows").onclick=ev=>{
      const button=ev.target.closest("[data-solo]");if(!button)return;
      const {enzyme,best}=soloData[+button.dataset.solo],target=best[+button.dataset.tied];
      enabled=new Set([enzyme]);$("enzymeMode").value="single";$("hitScope").value="all";
      soloOpen(false);refresh();
      jumpHit(mapped.find(h=>h.c===target.c&&h.start===target.start&&h.end===target.end));revealRanks(true);
    };
    $("evidenceHelp").onclick=()=>{$("context").open=true;$("context").scrollIntoView({block:"start"});};
    function drawMatches(w,x){
      hoverBins=new Map();
      const sets=["","","",""];
      for(const h of here){
        const bin=f(2,w-2,Math.round(x(h.p)));
        if(!hoverBins.has(bin))hoverBins.set(bin,h);
      }
      for(const [bin,h] of hoverBins){
        const y=h.tier===1?3:h.tier===2?10:16;
        sets[h.tier]+="M"+bin+" "+y+"V24";
      }
      let z="";
      for(const t of [3,2,1])if(sets[t])z+='<path d="'+sets[t]+'" class="marks tier'+t+'"/>';
      if(currentHit)z+='<circle cx="'+f(4,w-4,x(currentHit.p))+'" cy="5" r="4" class="selectedDot tier'+currentHit.tier+'"/>';
      return z;
    }
    function markerAt(e){
      const box=$("overview").getBoundingClientRect();
      if(e.clientY-box.top>26)return null;
      const b=Math.round(e.clientX-box.left);
      for(let d=0;d<=6;d++){
        const a=hoverBins.get(b-d),r=hoverBins.get(b+d);
        if(a||r)return !a?r:!r||a.index<r.index?a:r;
      }
      return null;
    }
    $("overview").onmousemove=e=>{
      const hit=markerAt(e);
      $("overview").style.cursor=hit?"pointer":"crosshair";
      $("overview").title=hit?hitNote(hit):"Click to move along "+chr(c)+" · "+fmt(lengths[c])+" bp";
    };
    $("overview").onmouseleave=()=>{$("overview").style.cursor="";};
    function revealRanks(open){
      $("rankBox").hidden=!open;$("toggleRank").setAttribute("aria-expanded",open);
      $("toggleRank").textContent=open?"Ranked list ▴":"Ranked list ▾";
      if(open){
        soloOpen(false);

        matchPage=currentHit?Math.floor(currentList().indexOf(currentHit)/pageSize):0;rankPage();
      }
    }
    $("toggleRank").onclick=()=>revealRanks($("rankBox").hidden);
    $("hideRank").onclick=()=>revealRanks(false);
    $("pageNext").onclick=()=>rankPage(1);$("pageBack").onclick=()=>rankPage(-1);
    $("hitScope").onchange=refresh;
    $("rankRows").onclick=e=>{
      const tr=e.target.closest("[data-hit]");if(!tr)return;
      const h=mapped[+tr.dataset.hit];jumpHit(h);
      revealRanks(false);$("where").scrollIntoView({block:"nearest"});
    };
    $("bestMatch").onclick=()=>jumpHit(here[0]);
    $("genomeBest").onclick=()=>{
      $("hitScope").value="all";refresh(true);if(firstCount>1)revealRanks(true);
    };
    for(const [id,d] of [["hitNext",1],["hitPrev",-1]])$(id).onclick=()=>{
      const list=currentList();
      if(!list.length)return;
      const index=list.indexOf(currentHit);
      jumpHit(list[index<0?(d===1?0:list.length-1):(index+d+list.length)%list.length]);
      if(!$("rankBox").hidden){matchPage=Math.floor(currentList().indexOf(currentHit)/pageSize);rankPage();}
    };
    $("mapCsv").onclick=()=>{
      if(mt)return mtCsv();
      const out=[["genome_rank","chromosome","centre1","start1","end1","span_bp","conditions","eligible","paired_for_rank","min_abs_gap","max_abs_gap","rule","max_span_bp","rank_by","comparison","mock_scope","window_policy","contributing_remodelers","ct_screen_filter","condition_dyad_evidence_mock_file_mock_position_signed_gap_scored","contributing_histones","dna_reference","centre_basis","member_lower_median1","eligible_remodelers"]];
      for(const h of currentList()){
        const positions=[];
        const members=eligible.filter(t=>contains(h,t)).map(t=>{
          const row=pair(t,h.c,h.p);positions.push(row.d);
          return [name(t),row.d,control(t),t.mock===null?"NA":headerName(t.mock),row.m??"NA",row.delta??"NA",useMock(t)&&row.delta!==null?"scored":"excluded"].join(" / ");
        });
        out.push([h.rank,chr(h.c),h.p,h.start,h.end,h.span,h.n,eligible.length,h.paired,h.lo,h.hi,$("matchMode").value,$("matchSpan").value,$("rankBy").value,$("filter").value||"all",$("evidence").value,distinct()?"non-overlapping":"all windows",enzymesFor(h).join(" / "),$("matchMode").value==="ct"?$("keep").value||"all":"",members.join(" | "),histones(eligible.filter(t=>contains(h,t))).join(" / "),"sacCer3",$("matchMode").value==="ct"?"4h anchor":"member lower median",positions.sort((a,b)=>a-b)[(positions.length-1)>>1],[...new Set(eligible.map(t=>t.name))].join(" / ")]);
      }
      save("SPARK_ranked_"+($("hitScope").value==="all"?"all":chr(c))+".csv","\uFEFF"+out.map(r=>r.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\r\n"),"text/csv");
    };
    function leaveCt(){
      if($("matchMode").value==="ct")$("matchMode").value="all";
      $("matchMode").querySelector('[value="ct"]').hidden=true;
      ctSubset=null;
    }
    for(const id of ["matchMode","matchSpan","evidence","rankBy","distinct"]){
      $(id).onchange=()=>{
        if(id==="matchMode")leaveCt();
        if(id==="evidence"&&inMt())manualEvidence=true;
        refresh();
      };
    }

    function exportControlKey(){
      const rows=[["track_type","file","condition","evidence","displayed_mock_file","question","confirmed_mock_file","incubation","preparation_id","replicate_id","source_note","histones","dna_reference"]];
      for(const t of catalog){
        const prompt=t.pairing==="matched"?"Confirm which no-remodeler preparation corresponds to this label.":
          t.pairing==="shared"?"Does this lowad control apply to this time point and preparation?":
          t.set==="Ct"?"Which control matches this 8 h reaction? Confirm KpnI, mock composition, assembly and dose.":
          "Which control was used for scz at 3 h?";
        rows.push(["remodeler",tracks[t.i].path,name(t),control(t),tracks[t.mock]?.path,prompt,"","","","","",t.histoneName,"sacCer3"]);
      }
      for(const i of [6,7,8,9,10,11,20,31]){
        const n=catalog.filter(t=>t.mock===i).length;
        rows.push(["mock",tracks[i].path,headerName(i),n?n+" displayed comparison(s)":"unassigned","","Confirm mock composition, incubation and preparation ID.","","","","","",sampleHistones(i),"sacCer3"]);
      }
      save("SPARK_control_key_for_review.csv","\uFEFF"+rows.map(r=>r.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\r\n"),"text/csv");
    }
    $("controlKey").onclick=exportControlKey;
    // Test the impact of switching reference tracks without inferring sample identity.
    const extra=[];
    for(const t of catalog.filter(r=>r.set==="Ct"&&r.mock===null)){
      const sample={total:0,different:0};
      for(const [k,ds] of Object.entries(tracks[t.i].coords)){
        for(const d of ds){
          const a=nearest(tracks[10].coords[k]||[],d), b=nearest(tracks[11].coords[k]||[],d);
          const x=a===null?null:a-d,y=b===null?null:b-d;
          const changed=x===null||y===null?null:(Math.abs(x)<=5)!==(Math.abs(y)<=5);
          extra.push([name(t),chr(k),d,a,x,b,y,changed===null?"NA":changed?"yes":"no",t.histoneName,"sacCer3"]);
          if(changed!==null)sample.total++;
          if(changed)sample.different++;
        }
      }
      const result=sample.total?fmt(sample.different)+" of "+fmt(sample.total)+" ("+(100*sample.different/sample.total).toFixed(1)+"%)":"No evaluable calls";
      $("sensitivity").insertAdjacentHTML("beforeend","<div><b>"+esc(t.condition)+"</b> · "+result+"</div>");
    }
    $("extraCsv").onclick=()=>{
      const rows=[["hypothetical_only","chromosome","ct_8h_dyad1",headerName(10)+"_dyad1","delta_kpni_bp",headerName(11)+"_dyad1","delta_lowad_bp","classification_changes_at_5bp","ct_histones","dna_reference"],...extra];
      save("SPARK_Ct_8h_mock_sensitivity.csv","\uFEFF"+rows.map(r=>r.join(",")).join("\r\n"),"text/csv");
    };

    function evidencePanel(t){
      const box=$("unassigned");
      if(!t){box.textContent="Select a row to compare its remodeler position with each mock.";return;}
      const reason=t.pairing==="matched"?
        "Ct uses Drosophila histones on yeast DNA. The KpnI, dm_sc, assembly degree, duration and concentration labels match. These filenames do not establish replicate identity.":
        t.pairing==="shared"?
        "This "+t.set+" low-assembly mock has no time or replicate label. It is the only "+t.set+" control in the older series. Its use across the 3 h and unsuffixed tracks is provisional.":
        t.set==="Ct"?
        "The 8 h Ct samples use Drosophila histones. Neither additional mock specifies 8 h or 50/100 nM. Only one includes KpnI. Neither can be assigned by dose or time.":
        "There is no mock labelled scz. The sc low-assembly control is a different label and has no 3 h suffix.";
      const order=t.set==="Ct"?[10,11,6,7,8,9,31,20]:[31,20,10,11,6,7,8,9];
      if(t.mock!==null){order.splice(order.indexOf(t.mock),1);order.unshift(t.mock);}
      const values=order.map(i=>{
        const m=nearest(tracks[i].coords[c]||[],t.d),delta=m===null?null:m-t.d;
        const note=i===t.mock?(t.pairing==="matched"?"Filename match":"Shared · provisional"):
          (i===10||i===11)?"Unassigned":"Other sample";
        return '<tr'+(i===t.mock?' class="assigned"':'')+'><td title="'+esc(tracks[i].path)+'">'+esc(headerName(i))+'</td><td>'+note+'</td><td>'+fmt(m)+'</td><td>'+sign(delta)+'</td></tr>';
      }).join("");
      box.innerHTML='<p><b>'+esc(name(t))+' · '+label(c,t.d)+'</b> · '+esc(reason)+'</p>'+
        '<p>'+(inMt()?"This table always compares nearest calls. The MT selection may be farther away. ":"")+'Each distance below uses this row’s remodeler dyad. Only the assigned mock can contribute to ranking. Shared controls enter gap filters and ranking only when enabled. Other rows are sensitivity checks. A small gap cannot establish which sample was used.</p>'+
        '<div class="tableWrap"><table class="auditTable"><thead><tr><th>Mock file stem</th><th>Relationship</th><th>Nearest dyad</th><th>Δ bp</th></tr></thead><tbody>'+values+'</tbody></table></div>'+
        '<p>Archive inventory · 4 condition-specific filename matches, 10 human and 11 yeast rows sharing two provisional controls, 3 unpaired rows. BED and RDS store positions without a sample-to-control key.</p>';
    }
    $("reading").addEventListener("click",e=>{
      if(e.target.id!=="inspectMocks")return;
      $("context").open=true;$("context").scrollIntoView({block:"start"});
    });

    function overview(){
      const ov=$("overview"),w=Math.max(160,ov.clientWidth),n=lengths[c],x=q=>(q-1)*(w-2)/n+1;
      const others=loci.filter(l=>l.c===c);
      let z=drawMatches(w,x)+rect(1,32,w-2,6,"bar");
      for(const l of others)z+=rect(x(l.p)-1,28,2,14,l.page?"candidate":"extended");
      const b=Math.max(5,view.w*(w-2)/n);
      if(!emptyAlignment)z+=rect(f(1,w-b-1,x(view.start)),25,b,20,"region")+rect(x(p)-1,24,2,22,"focus");
      ov.innerHTML=svg(w,46,z);
      ov.setAttribute("aria-valuemax",n);ov.setAttribute("aria-valuenow",p);
      ov.setAttribute("aria-valuetext",emptyAlignment?"No match on "+chr(c):label(c,p)+" · "+here.length+" matches");
      ov.title="Click to move along "+chr(c)+" · "+fmt(n)+" bp · "+others.length+" atlas markers";
    }
    function ruler(){
      let z="", n=0;
      const list=genes[c].filter(g=>g[1]>=view.start&&g[0]<=view.end);
      const atBase=list.filter(g=>g[0]<=p&&p<=g[1]).map(g=>g[4]);
      $("keyGenes").textContent=atBase.length ? "At "+fmt(p)+" · "+atBase.join(", ")+"."
        : "Base "+fmt(p)+" lies between annotated genes.";
      const a=point(view.start),b=point(view.end);
      z+=text(Math.max(0,a-1),12,fmt(view.start),"","start")+text(Math.min(width,b+1),12,fmt(view.end),"","end");
      if(width>215 && point(p)>75&&width-point(p)>75)z+=text(point(p),12,fmt(p),"selected");
      const ends=[-999,-999];
      for(const [lo,hi,strand,id,gene] of list) {
        const y=strand==="+"?20:34, lane=strand==="+"?0:1;
        const x=f(0,width,point(lo-.5)),end=f(0,width,point(hi+.5)),span=end-x;
        const label=(strand==="+"?gene+" ›":"‹ "+gene),tw=label.length*6.4;
        const use=span>tw+5;
        z+=rect(x,y,span,12,lane?"reverse":"forward");
        if(use)z+=text((x+end)/2,y+10,label,"gene");
        else if(view.w<16000&&x>ends[lane]+tw+6&&x>tw+4)z+=text(x-3,y+10,label,"genetext","end");
        ends[lane]=end;n++;
      }
      if(!n)z+=text(width/2,36,"Intergenic","genetext");
      $("axis").innerHTML=svg(width,49,z);
      $("axis").title=list.slice(0,8).map(([a,b,s,id,n])=>n+" ("+s+") "+fmt(a)+"–"+fmt(b)).join("  /  ")||"Intergenic";
    }
    function graph(row) {
      const {active,control,d,m}=row;
      const focus=dnaCentre(),center=point(focus), w=width, visible=q=>q!==null&&q>=view.start&&q<=view.end;
      const x=q=>f(0,w,point(q));
      let z=rect(x(focus-73.5),0,x(focus+73.5)-x(focus-73.5),32,"core");
      if(view.w<=10000)for(const edge of [focus-750.5,focus+749.5])if(point(edge)>0&&point(edge)<w)
        z+='<path d="M'+point(edge)+' 0v32" class="edge"/>';
      z+=rect(center-.5,0,1,32,"hair");
      if(d!==null && m!==null)z+='<path d="M'+x(d)+' 10 L'+x(m)+' 23" class="bridge"/>';
      for(const [a,q,y,cls] of [[active,d,10,"active"],[control,m,23,"mock"]]) {
        if(cls==="mock"&&row.mock===null)continue;
        z+=rect(0,y-.4,w,.8,"rail");
        let ticks="",prev=-1;
        for(let i=lower(a,view.start);i<a.length&&a[i]<=view.end;i++) {
          const u=Math.round(x(a[i]));
          if(u!==prev && a[i]!==q)ticks+="M"+u+" "+(y-4)+"v8";
          prev=u;
        }
        if(ticks)z+='<path d="'+ticks+'" class="ticks '+cls+'"/>';
        if(visible(q)) {
          const u=f(4,w-4,x(q));
          z+=cls==="active"?'<circle cx="'+u+'" cy="'+y+'" r="4.3" class="active"/>':rect(u-3.8,y-3.8,7.6,7.6,"mock");
        } else if(q!==null){
          const left=q<view.start;
          z+='<path class="'+cls+'" d="M'+(left?0:w)+' '+y+'l'+(left?7:-7)+' -4v8Z"/>';
        }
      }
      return svg(width,32,z);
    }
    function drawRow(t) {
      const role=t.i<4?"4h":t.pairing;
      const tip=esc(name(t)+" · "+control(t)+" · "+tracks[t.i].path+(t.mock===null?"":" / "+tracks[t.mock].path));
      const tag='<em>'+(t.set==="Ct"?"dm":t.set)+'</em>';
      const note=t.mockState&&t.m===null?'<small class="mtWarn"> · '+esc(t.mockState)+'</small>':"";
      return '<div class="line lane '+role+(localPairs?' windowPair':contains(currentHit,t)?' support tier'+currentHit.tier:currentHit?' contextRow':'')+(picked(t)?' picked':'')+'" data-i="'+t.i+'" data-pair="'+(t.pairKey||"")+'">'+
        '<button class="track" aria-pressed="'+picked(t)+'" title="'+tip+'"><b>'+t.name+'</b>'+tag+' <small>'+esc(t.condition)+'</small>'+note+'</button>'+
        '<div class="graph" title="Click a position to centre the view">'+graph(t)+'</div><span class="teal">'+spot(t.d)+'</span><span class="orange">'+spot(t.m)+'</span>'+
        '<span class="delta '+(t.delta!==null&&Math.abs(t.delta)<=5?'close':'')+'" title="'+control(t)+'">'+sign(t.delta)+'</span></div>';
    }
    function gapCounts(){
      return ["matched","shared"].map(kind=>{
        const pool=shown.filter(t=>t.pairing===kind&&t.delta!==null);
        const n=pool.filter(t=>Math.abs(t.delta)<=5).length;
        return pool.length?(kind==="matched"?"4 h labels ":"provisional ")+n+"/"+pool.length:"";
      }).filter(Boolean).join(" · ");
    }
    function updateLegend(selectedCount,availableCount,withGap,near) {
      $("keyChr").textContent=chr(c);
      const focus=dnaCentre(),lo=Math.max(1,focus-73),hi=Math.min(lengths[c],focus+73);
      const first=Math.max(lo,view.start),last=Math.min(hi,view.end);
      const clipped=first!==focus-73 || last!==focus+73;
      $("keyBand").textContent=(clipped?"Visible portion":"Band")+" · "+fmt(first)+"–"+fmt(last)+
        " ("+fmt(last-first+1)+" bp).";
      $("keyGaps").textContent=withGap ? near+" of "+withGap+" visible comparisons meet this cutoff ("+gapCounts()+")."
        : "No paired gaps in this view.";
      $("keyRows").textContent="Conditions · "+selectedCount+" of "+availableCount+
        " selected. "+shown.length+(shown.length===1?" row shown.":" rows shown.");
    }
    const key=$("visualLegend"), keySummary=key.querySelector("summary");
    key.ontoggle=()=>{
      if(key.open && keySummary.getBoundingClientRect().top<key.closest(".desk").getBoundingClientRect().top)
        keySummary.scrollIntoView({block:"start"});
    };
    $("closeLegend").onclick=()=>{
      key.open=false;
      keySummary.focus({preventScroll:true});
      keySummary.scrollIntoView({block:"start"});
    };
    function refresh(forceFollow=false){
      // One synchronous update for all settings that change the search.
      // Zoom, resize, row inspection and explicit navigation retain the chosen base.
      const ct=$("matchMode").value==="ct";
      const chosenCt=catalog.slice(0,6).filter(t=>inGroup(t)&&chosen.has(t.i));
      if(!ct&&[4,6].includes(chosenCt.length)&&chosenCt.every((t,i)=>t.i===i)&&
          !catalog.some(t=>t.set!=="Ct"&&inGroup(t)&&chosen.has(t.i))){
        $("screenSet").value=String(chosenCt.length);
      }
      $("span").value=$("matchSpan").value;
      screening();
      if(ct)ctSubset=latestCt;
      render(!localPairs||forceFollow===true);
    }
    function render(follow=false) {
      const available=catalog.filter(inGroup), rows=available.filter(t=>chosen.has(t.i));
      if(inMt()&&!manualEvidence){
        const chd=rows.some(t=>t.name==="Chd1")&&(enabled?.has("Chd1")||rows.every(t=>t.pairing!=="matched"));
        $("evidence").value=chd?"shared":mtSaved.evidence;
      }
      updateMap(rows,follow===true);
      if(localPairs)emptyAlignment=false;
      view=bounds(c,p,+$("zoom").value);
      width=Math.max(50,$("axis").clientWidth);
      $("chrom").value=c;
      $("where").textContent=emptyAlignment?"No matching window":(locus?locus.id+"  /  ":"")+label(c,p)+(locus?.name?"  ·  "+locus.name:"");
      $("extents").textContent=emptyAlignment?"": "sacCer3   /   "+fmt(view.start)+" – "+fmt(view.end)+" bp"+(locus?.page?"   /   Atlas p. "+locus.page:"");
      $("left").disabled=emptyAlignment||view.start===1;$("right").disabled=emptyAlignment||view.end===lengths[c];
      for(const b of $("hist").children)b.setAttribute("aria-pressed",b.dataset.v===hist);
      for(const b of $("enzymes").children) {
        const n=b.dataset.name;
        b.disabled=n!=="All"&&!(inMt()&&n==="Chd1")&&!catalog.some(t=>t.name===n&&(!hist||t.histone===hist));
        b.setAttribute("aria-pressed",n==="All"?enabled===null:!!enabled?.has(n)&&!b.disabled);
      }
      for(const o of $("choices").querySelectorAll("input")){
        o.checked=chosen.has(+o.value);
        o.closest("label").hidden=!available.some(t=>t.i===+o.value);
      }
      for(const b of $("pairs").querySelectorAll("[data-check]")){
        b.disabled=!["all","none"].includes(b.dataset.check)&&!available.some(t=>matchesPreset(t,b.dataset.check));
      }
      $("choose").textContent="Conditions ("+rows.length+"/"+available.length+") "+($("pairs").hidden?"▾":"▴");
      renderRows(available,rows,false);
    }
    function renderRows(available,rows,pairsOnly){
      const oldCentre=dnaCentre();
      const visible=emptyAlignment||localPairs?[]:rows.map(mtPair).filter(compare);
      const contributors=currentHit?visible.filter(t=>contains(currentHit,t)):[];
      const extra=currentHit?visible.filter(t=>!contains(currentHit,t)):[];
      shown=!currentHit?visible:$("extraRows").checked?contributors.concat(extra):contributors;
      if(localPairs)shown=gapRows(rows);
      $("extraLabel").hidden=localPairs||!extra.length;
      $("extraCount").textContent="("+extra.length+")";
      const state=$("alignState"),limit=Number($("matchSpan").value);
      state.parentElement.dataset.state=emptyAlignment?"empty":currentHit?"match":"inspect";
      state.textContent=emptyAlignment?$("hitNow").textContent:!currentHit?"Manual inspection · nearby calls outside the current ranking":
        (currentHit.n===1?"Single call":limit===0?"Exact alignment · 0 bp":currentHit.span+" bp span · limit "+limit+" bp")+
        " · "+currentHit.n+"/"+eligible.length+" conditions · "+label(c,p)+" · #"+fmt(currentHit.rank)+
        (currentHit.rank===1&&firstCount>1?" (tied)":"");
      if(localPairs){
        state.textContent=(single?"Dyad agreement · ":"MT pairs · ")+label(c,view.start)+"–"+fmt(view.end)+" · "+fmt(view.w)+" bp";
        state.parentElement.dataset.state=shown.length?"match":"empty";
      }
      $("someCalls").disabled=!shown.length;
      if(!shown.some(r=>r.i===selected))selected=shown[0]?.i??null;
      mtReview();
      const paired=shown.filter(t=>t.delta!==null);
      const near=paired.filter(t=>Math.abs(t.delta)<=5).length;
      updateLegend(rows.length,available.length,paired.length,near);
      $("counts").title=localPairs?"Combinations across eligible tracks in this window":["matched","shared","unpaired"].map((kind,i)=>["4 h labels","Shared · provisional","Unpaired"][i]+" · "+shown.filter(t=>t.pairing===kind).length).join(" / ");
      $("counts").textContent=shown.length+" rows  ·  "+(paired.length ?
        "mock gap ≤5 bp · "+gapCounts() :
        c==="Mito"?"No chrM mock calls":"No paired gaps");
      if(currentHit?.mt)$("counts").textContent=contributors.length+(contributors.length===1?" contributing row":" contributing rows")+
        (mtChoices.size?" · inspecting alternatives":" · ranked gaps "+shortGap(currentHit)+" bp");
      if(localPairs)$("counts").textContent=single?countLabel(gapResults.total,"supporting condition"):fmt(gapResults.total)+" visible combinations";
      $("save").disabled=!shown.length;$("print").disabled=false;
      if(!pairsOnly){
        overview();
        if(emptyAlignment){
          $("axis").replaceChildren();$("axis").title="";
          $("keyGenes").textContent=$("keyBand").textContent="No qualifying window.";
        }else ruler();
      }
      let prior="";
      $("lanes").innerHTML=shown.map(t=>{
        const context=!localPairs&&currentHit&&!contains(currentHit,t);
        const group=context?"Other selected conditions · outside this alignment":t.set==="Ct"?(t.mock===null?"CtINO80ΔN · Drosophila histones · 8 h · unpaired":"CtINO80ΔN · Drosophila histones · 4 h · mock matched by filename") :
          t.set==="scz"?"RSC · scz · unpaired":"Low assembly degree · shared "+t.histoneName.toLowerCase()+" mock · provisional";
        const heading=localPairs&&!single?chr(c)+" · dyad "+fmt(t.d)+" · "+group:group;
        const s=(prior===heading?"":'<div class="group'+(localPairs?" locationGroup":context?" contextTitle":"")+'">'+heading+'</div>')+drawRow(t);
        prior=heading;return s;
      }).join("")||(localPairs?'<p class="empty">'+esc($("gapCount").textContent)+'</p>':emptyAlignment?"":'<p class="empty">No tracks match these settings. Choose another combination or reset the filters.</p>');
      evidencePanel(shown.find(picked));
      info();if(!pairsOnly||oldCentre!==dnaCentre())insert();
    }
    const gc=s=>s?(100*(s.match(/[GC]/g)||[]).length/s.length).toFixed(1)+"%":"—";
    const wrap=s=>s.match(/.{1,60}/g)?.join("\n")||"";
    function info(){
      const t=shown.find(picked);
      if(!t){$("reading").innerHTML="";return;}
      const fragment=(d,idx,title)=>{
        if(idx===null)return '<div><b>Mock</b><p>No control assigned. See Mock evidence for alternative distances.</p></div>';
        if(d===null&&t.mockState)return '<div><b>Mock</b><p>'+esc(t.mockState)+'</p></div>';
        const s=core(c,d);
        return '<div><b>'+title+' · '+fmt(d)+'</b><code>'+esc(tracks[idx].path)+'</code>'+
        (s?'<small>'+fmt(d-73)+'–'+fmt(d+73)+' bp · GC '+gc(s)+'</small><div class="bases">'+s.slice(0,73)+'<mark>'+s[73]+'</mark>'+s.slice(74)+'</div>':'<p>'+esc(seq?"Full core unavailable at this position.":refStatus)+'</p>')+'</div>';
      };
      $("reading").innerHTML='<div class="row"><strong>'+esc(t.name+" · "+setName(t)+" · "+t.condition)+'</strong><span>'+control(t)+'</span>'+
        (t.delta!==null?'<b>'+fmt(t.m)+' − '+fmt(t.d)+' = '+sign(t.delta)+' bp</b>':t.d===null?"No remodeler call on "+chr(c):t.mockState?esc(t.mockState):t.mock!==null?"No mock call on "+chr(c):"")+'<button id="inspectMocks">Mock evidence</button><button id="focusdyad" '+(t.d===null?"disabled":"")+'>Centre on dyad</button>'+
        (seq&&core(c,t.d)?'<button id="cores">Core FASTA</button>':"")+'</div><div class="fragments">'+fragment(t.d,t.i,"Remodeler")+fragment(t.m,t.mock,"Mock")+
        '</div><p>Inferred 147 bp cores · reference strand 5′ to 3′ · base 74 highlighted. Select a different row label to inspect its pair.</p>';
    }
    function insert(){
      if(emptyAlignment){$("insert").textContent="No qualifying window selected.";return;}
      if(!$("dna").open){$("insert").replaceChildren();return;}
      const focus=dnaCentre(),s=seq?.(c,focus-750,focus+749);
      if(!s){$("insert").textContent=seq?"The 1,500 bp interval extends beyond the chromosome.":refStatus;return;}
      const cuts={KpnI:"GGTACC",EcoRI:"GAATTC",BamHI:"GGATCC",HindIII:"AAGCTT",XhoI:"CTCGAG",NotI:"GCGGCCGC",EcoRV:"GATATC"};
      const hits=Object.entries(cuts).map(([k,v])=>{
        const starts=[];for(let i=s.indexOf(v);i>=0;i=s.indexOf(v,i+1))starts.push(i+1);
        return '<div><b>'+k+'</b> '+v+'<br>'+(starts.join(", ")||"—")+'</div>';
      }).join("");
      $("insert").innerHTML='<div class="row"><strong>'+chr(c)+' · '+fmt(focus-750)+'–'+fmt(focus+749)+'</strong><span>GC '+gc(s)+' · left 677 bp · core 147 bp · right 676 bp</span><button id="fasta">Insert FASTA</button></div>'+
        '<p>Internal restriction sites use 1-based starts within the insert. Verify the physical clone, vector and both junctions before ordering.</p><div class="sites">'+hits+'</div>'+
        '<div class="bases">'+s.slice(0,677)+'<strong>'+s.slice(677,750)+'<mark>'+s[750]+'</mark>'+s.slice(751,824)+'</strong>'+s.slice(824)+'</div>';
    }
    function save(file,s,type="text/plain"){
      const a=document.createElement("a");
      a.href=URL.createObjectURL(new Blob([s],{type}));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
    }
    function csv(){
      const lines=[["chromosome","view_centre_1based","remodeler","label","condition","pairing","dyad_1based","mock_1based","mock_minus_remodeler_bp","absolute_gap_bp","core_147","mock_core_147","remodeler_file","mock_file","histones","dna_reference"]];
      for(const t of shown)lines.push([chr(c),p,t.name,t.set,t.condition,control(t),t.d,t.m,t.delta,t.delta===null?null:Math.abs(t.delta),core(c,t.d),core(c,t.m),tracks[t.i].path,tracks[t.mock]?.path,t.histoneName,"sacCer3"]);
      if(localPairs){
        const ref=gapResults.reference;
        if(ref){
          lines[0].push("reference_dyad1","reference_mock1","dyad_tolerance_bp","mock_tolerance_bp","dyad_offset_bp","mock_offset_bp","dyad_conditions","paired_conditions","distinct_mock_tracks");
          lines[0].push("mock_status");
          shown.forEach((t,i)=>lines[i+1].push(ref.d,ref.m,ref.dyadTol,ref.mockTol,t.d-ref.d,t.m===null?null:t.m-ref.m,ref.support,ref.conditions,ref.controls,t.mockState));
        }
        lines[0].push("window_start1","window_end1","min_gap_bp","max_gap_bp","nearest_mock1","dyad_reads_pending","mock_reads_pending");
        shown.forEach((t,i)=>lines[i+1].push(view.start,view.end,$("windowMin").value,$("windowMax").value,t.closest,"",""));
      }
      if(mt){
        lines[0].push("ranked_mock1","nearest_mock1","dyad_reads_pending","mock_reads_pending");
        shown.forEach((t,i)=>lines[i+1].push(t.mtRow?.choices[0].m,t.mtRow?.closest,"",""));
      }
      save("SPARK_pairs_"+base()+(localPairs?"_"+(gapOffset+1):"")+".csv","\uFEFF"+lines.map(r=>r.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\r\n"),"text/csv");
    }
    const screenRows=loci.filter(l=>l.span!==null).map(l=>{
      const six=catalog.slice(0,6).map(t=>pair(t,l.c,l.p));
      const ds=six.map(x=>x.d),gaps=six.slice(0,4).filter(x=>x.delta!==null).map(x=>Math.abs(x.delta));
      return {...l,six,ds,gaps,median:[...ds].sort((a,b)=>a-b)[2],span6:Math.max(...ds)-Math.min(...ds),min:gaps.length?Math.min(...gaps):null,k:gaps.filter(d=>d<=5).length};
    });
    $("results").textContent="The four 4 h tracks share "+[2,5,10].map(n=>screenRows.filter(l=>l.span<=n).length+" positions at ≤"+n+" bp").join(", ")+".";
    let latestCt=[],ctOptions=[],screenKey="";
    function orderTargets(){
      const k=["span","far","near"].indexOf($("rankBy").value);
      const order=Object.keys(lengths);
      const ordered=[...ctOptions].sort((a,b)=>a.scores[k]-b.scores[k]||order.indexOf(a.l.c)-order.indexOf(b.l.c)||a.l.p-b.l.p);
      $("targets").innerHTML=opt("",ordered.length?$("rankBy").selectedOptions[0].textContent+" · "+ordered.length+" loci":"No matches")+ordered.map(({l,scores})=>opt(l.id,"#"+fmt(scores[k])+" · "+l.id+" · "+label(l.c,l.p)+($("screenSet").value==="6"?" · six "+fmt(l.median):""))).join("");
      $("anchors").textContent="Ordered by "+$("rankBy").selectedOptions[0].textContent+". The centre is the lower middle of the four 4 h calls."+($("screenSet").value==="6"?" The lower middle of all six differs at "+latestCt.filter(l=>l.median!==l.p).length+" of "+latestCt.length+" loci. Both centres are exported.":"");
    }
    function mapCtResults(){
      mtMode(false);
      const n=+$("screenSet").value;
      hist="dm";enabled=new Set(["CtINO80ΔN"]);chosen=new Set(catalog.filter(t=>t.histone!=="dm"||t.i<n).map(t=>t.i));
      $("filter").value="";$("evidence").value="labels";
      $("matchMode").querySelector('[value="ct"]').hidden=false;
      $("matchMode").value="ct";$("matchSpan").value=$("span").value;
      $("pairs").hidden=true;$("choose").setAttribute("aria-expanded","false");
      $("hitScope").value="all";refresh();
    }
    $("mapCt").onclick=()=>{
      mapCtResults();$("hitScope").value="all";revealRanks(true);$("explorer").scrollIntoView({block:"start"});
    };
    function screening() {
      const mode=$("screenSet").value,limit=+$("span").value,filter=$("keep").value;
      const key=[mode,limit,filter,$("rankBy").value].join("|");
      if(key===screenKey)return;
      screenKey=key;
      const out=screenRows.filter(l=>(mode==="4"?l.span:l.span6)<=limit&&(!filter||(filter==="far"?l.gaps.length===4&&l.min>5:l.min!==null&&l.min<=5)));
      const hits=scan(catalog.slice(0,+mode),"","ct",limit,out).hits;
      const scores=out.map(()=>[]);
      for(const metric of ["span","far","near"]){
        const ranked=rankHits(hits.map((h,i)=>({...h,i})).filter(h=>metric==="span"||h.paired===4),metric,true);
        for(const h of ranked)scores[h.i].push(h.rank);
      }
      latestCt=out;
      ctOptions=out.map((l,i)=>({l,scores:scores[i]}));
      orderTargets();

      $("total").textContent=out.length+" loci";
      $("targets").disabled=$("screenCSV").disabled=out.length===0;
      $("screenCSV").onclick=()=>{
        const tags=["low50","low100","high50","high100"];
        const rows=[["id","chr","centre1","start1","end1","4h_span","six_span","min_abs_gap","pairs_le5",...tags.map(t=>"Ct_"+t),"Ct_8h_50","Ct_8h_100",...tags.map(t=>"mock_"+t),...tags.map(t=>"mock_minus_Ct_"+t),"ct_histones","dna_reference","six_lower_median1","six_minus_anchor_bp","agreement_rank","far_rank","close_rank","tracks","threshold_bp","gap_filter"],
          ...out.map((l,i)=>[l.id,chr(l.c),l.p,l.p-750,l.p+749,l.span,l.span6,l.min,l.k,...l.ds,...l.six.slice(0,4).map(t=>t.m),...l.six.slice(0,4).map(t=>t.delta),"Drosophila","sacCer3",l.median,l.median-l.p,...scores[i],mode,limit,filter||"all"])];
        save("SPARK_Ct_"+mode+"tracks_"+limit+"bp.csv",rows.map(a=>a.join(",")).join("\r\n"),"text/csv");
      };
    }
    $("targets").onchange=e=>{if(e.target.value){const id=e.target.value;mapCtResults();jump(id);$("explorer").scrollIntoView({block:"start"});}};
    for(const id of ["screenSet","span","keep"])$(id).onchange=mapCtResults;
    screening();
    function emitCalls(full){
      const ids=full?tracks.map((_,i)=>i):[...new Set(shown.flatMap(t=>t.mock===null?[t.i]:[t.i,t.mock]))];
      const lines=["track,chromosome,start0,end0,dyad1,histones,dna_reference"];
      for(const i of ids) {
        const t=tracks[i],species=sampleHistones(i);
        for(const [k,a] of Object.entries(t.coords)){
          if(!full&&k!==c)continue;
          for(const d of a)if(full||(d>=view.start&&d<=view.end))lines.push([t.path,k,d-1,d,d,species,"sacCer3"].join(","));
        }
      }
      save("SPARK_calls_"+(full?"all":base())+".csv",lines.join("\r\n"),"text/csv");
    }
    $("allCalls").onclick=()=>emitCalls(true);
    $("someCalls").onclick=()=>emitCalls(false);

    function loadRef(){
      get("reference").then(b=>{seq=readDNA(b,lengths);refStatus="";}).catch(()=>{refStatus="Reference unavailable. The dyad coordinates remain available.";}).finally(()=>{info();insert();});
    }
    function byClick(el,ev,a,n){
      const r=el.getBoundingClientRect();
      return a+f(0,n-1,Math.floor((ev.clientX-r.left)*n/r.width));
    }
    $("overview").onclick=e=>{
      const hit=markerAt(e);if(hit)jumpHit(hit);else go(c,byClick($("overview"),e,1,lengths[c]));
    };
    $("overview").onkeydown=e=>{if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();go(c,f(1,lengths[c],p+(e.key==="ArrowLeft"?-1:1)*Math.max(1,Math.round(view.w/5))));}};
    $("search").onsubmit=search;
    $("locus").onchange=e=>selectLocus(e.target.value);
    window.addEventListener("hashchange",()=>{
      const next=loci.find(l=>"#locus="+encodeURIComponent(l.id)===location.hash);
      if(next)jump(next.id);
    });
    $("chrom").onchange=e=>{c=e.target.value;p=Math.ceil(lengths[c]/2);$("hitScope").value="chr";refresh();};
    $("extraRows").onchange=()=>render();
    $("left").onclick=()=>go(c,Math.max(1,p-Math.floor(view.w/2)));
    $("right").onclick=()=>go(c,Math.min(lengths[c],p+Math.floor(view.w/2)));
    $("zoom").onchange=render;
    $("filter").onchange=()=>{leaveCt();if(["matched","unpaired"].includes($("filter").value))$("evidence").value="labels";refresh();};
    $("hist").onclick=e=>{
      if(!e.target.matches("button"))return;
      leaveCt();clearReference();hist=e.target.dataset.v;
      if(enabled&&!catalog.some(inGroup)){
        enabled=$("enzymeMode").value==="single"?new Set([catalog.find(t=>!hist||hist===t.histone).name]):null;
      }
      refresh();
    };
    $("enzymes").onclick=e=>{
      const n=e.target.dataset.name;if(!n)return;
      leaveCt();clearReference();
      if(inMt()&&n==="Chd1"&&hist==="dm"){mtPreset(true);return;}
      if(n==="All"){enabled=null;$("enzymeMode").value="many";}
      else if($("enzymeMode").value==="single"){
        enabled=new Set([n]);
        if(!catalog.some(t=>inGroup(t)&&chosen.has(t.i)))
          for(const t of catalog.filter(inGroup))chosen.add(t.i);
      }else if(!enabled)enabled=new Set([n]);
      else if(enabled.has(n)){
        enabled.delete(n);
        if(!catalog.some(inGroup))enabled=null;
      }else enabled.add(n);
      if(inMt()&&enabled?.has("Chd1")&&!catalog.some(t=>t.name==="Chd1"&&inGroup(t)&&chosen.has(t.i)))
        for(const t of catalog.filter(t=>t.name==="Chd1"&&inGroup(t)))chosen.add(t.i);
      refresh();
    };
    $("enzymeMode").onchange=()=>{
      if($("enzymeMode").value==="single"&&enabled?.size!==1){
        enabled=new Set([catalog.find(t=>t.i===selected&&inGroup(t))?.name||catalog.find(inGroup)?.name||all[0]]);
      }
      refresh();
    };
    function toggle(){
      $("pairs").hidden=!$("pairs").hidden;
      $("choose").setAttribute("aria-expanded",!$("pairs").hidden);render();
    }
    $("choose").onclick=$("closeConditions").onclick=toggle;
    $("pairs").onchange=e=>{leaveCt();if(e.target.checked)chosen.add(+e.target.value);else chosen.delete(+e.target.value);refresh();};
    function matchesPreset(t,a) {
      return a==="all" || t.condition===a.replace("3h","3 h") || t.condition.toLowerCase().startsWith(a);
    }
    $("pairs").onclick=e=>{
      const a=e.target.dataset.check;if(!a)return;leaveCt();
      for(const t of catalog.filter(inGroup)){
        if(matchesPreset(t,a))chosen.add(t.i);else chosen.delete(t.i);
      }
      refresh();
    };
    $("reset").onclick=()=>{
      mtMode(false);mtDefaults();gapWidth=0;setGap(0,0);
      $("dyadTolerance").value=$("mockTolerance").value="0";clearReference();
      $("gapAligned").checked=$("gapNearest").checked=false;$("gapSide").value="both";
      leaveCt();soloOpen(false);$("extraRows").checked=false;$("keep").value="";$("screenSet").value="4";$("distinct").value="yes";$("enzymeMode").value="many";$("evidence").value="labels";$("rankBy").value="span";$("matchSpan").value="5";
      $("matchMode").value="overlap";$("hitScope").value="all";revealRanks(false);
      hist="";$("filter").value="";enabled=null;chosen=new Set(catalog.map(t=>t.i));
      $("pairs").hidden=true;$("choose").setAttribute("aria-expanded","false");refresh();
    };
    $("lanes").onclick=e=>{
      const row=e.target.closest(".lane");if(!row)return;
      selected=+row.dataset.i;if(localPairs)gapSelected=row.dataset.pair;
      const el=e.target.closest(".graph");
      if(el){
        const t=shown.find(picked);
        const q=byClick(el,e,view.start,view.w);
        const d=nearest(t.active,q);
        const target=d!==null&&Math.abs(q-d)<=Math.min(view.w*6/width,100)?d:q;
        if(!inMt()&&view.w>=50000)$("zoom").value="2000";
        go(c,target);
      }else{
        render();
        $("reading").scrollIntoView({block:"nearest"});
        $("reading").focus({preventScroll:true});
      }
    };
    $("reading").onclick=e=>{
      const t=shown.find(picked);if(!t)return;
      if(e.target.id==="focusdyad"){go(c,t.d);$("explorer").scrollIntoView({block:"start"});}
      if(e.target.id==="cores"){
        const s=[[t.i,t.d],[t.mock,t.m]].filter(([i,d])=>i!==null&&core(c,d)).map(([i,d])=>">"+tracks[i].path.split("/").pop().split("_nucleR")[0]+"_sacCer3_"+chr(c)+"_"+d+"\n"+wrap(core(c,d))+"\n").join("");
        save("SPARK_core_"+base()+"_"+t.i+".fa",s);
      }
    };
    $("inventory").onclick=e=>{
      const i=e.target.dataset.bed;if(i==null)return;
      const t=tracks[i];
      save(t.path.split("/").pop(),Object.entries(t.coords).flatMap(([k,a])=>a.map(v=>[k,v-1,v].join("\t"))).join("\n")+"\n");
    };
    $("dna").ontoggle=insert;
    $("insert").onclick=e=>{const focus=dnaCentre();if(e.target.id==="fasta")save("SPARK_insert_"+c+"_"+focus+".fa",">sacCer3_"+chr(c)+"_"+(focus-750)+"_"+(focus+749)+"\n"+wrap(seq(c,focus-750,focus+749))+"\n");};
    $("save").onclick=csv;$("print").onclick=()=>window.print();
    window.addEventListener("beforeprint",render);window.addEventListener("afterprint",render);
    new ResizeObserver(()=>{if($("axis").clientWidth!==width)render();}).observe($("axis"));
    let auditKey="",comparisons=[];
    const metrics=["span","far","near"];
    function showAudit(rows,options,key){
      if(auditKey!==key){
        const check=reverseScan(rows,options);
        comparisons=metrics.map(metric=>{
          const list=rankHits(allWindows.filter(h=>metric==="span"||h.paired).map(h=>({...h})),metric,distinct());
          return {metric,list,ok:checkOrder(check,list,metric,distinct()),top:list.filter(h=>h.rank===1)};
        });
        auditKey=key;
      }
      $("scopeNote").textContent=eligible.length+" of "+rows.length+" selected conditions eligible · "+
        ([...new Set(eligible.map(t=>t.name))].join(", ")||"none")+" · "+$("matchMode").selectedOptions[0].textContent+
        " · ≤"+options.span+" bp · "+(options.shared?"shared mocks included provisionally":"only 4 h label matches scored")+". More contributing conditions rank first. Mock metrics then favour more scored pairs.";
      $("metrics").innerHTML=comparisons.map(({metric,list,top},i)=>{
        const local=emptyAlignment?[]:list.filter(h=>h.c===c&&h.p===p);
        const first=top.length>2?fmt(top.length)+" tied for first":top.map(h=>esc(hitLabel(h))).join("<br>")||
          (i?"No qualifying mock comparison":"No qualifying window");
        return '<button data-metric="'+metric+'" aria-pressed="'+($("rankBy").value===metric)+'"><b>'+
          ["Dyad agreement","Far from mock","Close to mock"][i]+' · '+fmt(list.length)+'</b><small>'+
          ["Smallest span","Largest minimum |Δ|","Smallest maximum |Δ|"][i]+'</small><span>'+
          (top.length===2?"Tied at #1<br>":top.length===1?"#1 · ":"")+first+'</span><small>Viewing ' +(emptyAlignment?'no selected centre':esc(atlasNames.get(c+"_"+p)||label(c,p)))+' · '+
          (local.length?local.map(h=>"#"+fmt(h.rank)).join(", "):"unranked")+'</small></button>';
      }).join("");
      const ok=comparisons.every(r=>r.ok);
      $("crossCheck").dataset.error=String(!ok);
      $("crossCheck").textContent=ok?"Forward and reverse searches agree · "+fmt(comparisons.reduce((s,r)=>s+r.list.length,0))+" entries across three rankings.":"Rank mismatch. Pause candidate selection and check the active filters.";
    }
    $("audit").ontoggle=()=>{if($("audit").open)render();else{auditKey="";comparisons=[];}};
    $("metrics").onclick=ev=>{
      const b=ev.target.closest("[data-metric]");if(!b)return;
      $("rankBy").value=b.dataset.metric;$("hitScope").value="all";refresh();
      revealRanks(true);matchPage=0;rankPage();$("rankBox").scrollIntoView({block:"nearest"});
    };
    function preset(v){
      leaveCt();soloOpen(false);revealRanks(false);
      const n=Number(v);
      hist=n?"dm":"";enabled=n?new Set([catalog[0].name]):null;
      chosen=new Set(catalog.filter(t=>!n||t.histone!=="dm"||t.i<n).map(t=>t.i));
      $("filter").value="";$("enzymeMode").value="many";$("keep").value="";
      $("hitScope").value="all";$("matchMode").value=n?"all":v;$("evidence").value="labels";$("distinct").value="yes";
      refresh();
    }
    for(const b of $("audit").querySelectorAll("[data-preset]"))b.onclick=()=>preset(b.dataset.preset);
    function sensitivity(){
      if($("dropRows").childElementCount)return;
      const examples=screenRows.filter(l=>l.span6<=5).sort((a,b)=>b.min-a.min);
      $("dropHead").innerHTML="<tr><th>Set</th><th>Condition omitted</th><th>Eligible loci</th>"+examples.map(l=>"<th>"+esc(l.id)+"<br>Agreement / Far / Close</th>").join("")+"</tr>";
      const html=[];
      for(const n of [4,6]){
        const group=catalog.slice(0,n);
        for(const omit of [null,...group]){
          const rows=group.filter(r=>r!==omit);
          const {hits}=scan(rows,"","all",5);
          const scores=examples.map(()=>[]);
          for(const metric of metrics){
            const ranked=rankHits(hits.filter(h=>metric==="span"||h.paired),metric,true);
            examples.forEach((l,i)=>{
              const ds=rows.map(t=>l.ds[t.i]);
              const h=ranked.find(h=>h.c===l.c&&h.start===Math.min(...ds)&&h.end===Math.max(...ds));
              scores[i].push(h?h.rank:"—");
            });
          }
          html.push("<tr><td>"+n+" tracks</td><td>"+(omit?esc(omit.condition):"None")+"</td><td>"+hits.length+"</td>"+scores.map(s=>"<td>"+s.join(" / ")+"</td>").join("")+"</tr>");
        }
      }
      $("dropRows").innerHTML=html.join("");
    }
    $("dropout").ontoggle=()=>{if($("dropout").open)sensitivity();};
    function openAudit(){
      mtMode(false);
      $("audit").open=true;$("dropout").open=true;preset("4");sensitivity();
      $("audit").scrollIntoView({block:"start"});
    }
    window.addEventListener("hashchange",()=>{if(location.hash==="#audit")openAudit();else if(location.hash==="#mt")openMt();});
    const requested=loci.find(l=>"#locus="+encodeURIComponent(l.id)===location.hash);
    if(location.hash==="#audit")openAudit();else if(location.hash==="#mt"){mtMode(true);refresh(true);}else if(requested)jump(requested.id);else refresh();
    loadRef();
  }
  try {await init();}catch(e) {
    $("load").innerHTML='<b>Tracks could not be loaded.</b> '+esc(e.message)+' <button id="again">Retry</button><p>Or open the joint offline HTML file here. The selected file stays in this browser.</p><input type="file" id="local" accept=".html"><p id="msg"></p>';
    $("again").onclick=()=>location.reload();
    $("local").onchange=async e=>{
      try{
        const s=await e.target.files[0].text();
        supplied=JSON.parse(s.match(/<script type="application\/json" id="atlas-data">([^<]+)</)[1]);
        await init();
      }catch{$("msg").textContent="Choose the joint SPARK offline HTML with embedded tracks.";}
    };
  }
}
