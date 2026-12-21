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
    const {catalog,lower,nearest,pair,bounds}=makeModel(data);
    const {genes,tracks,lengths,loci}=data;
    const sheets=loci.filter(l=>l.page).sort((a,b)=>a.page-b.page);
    const atlas=[...sheets,...loci.filter(l=>!l.page)];
    const all=[...new Set(catalog.map(t=>t.name))];
    let enabled=null, chosen=new Set(catalog.map(r=>r.i)), hist="";
    let c=atlas[0].c, p=atlas[0].p, selected=0, shown=[], seq=null, refStatus="Loading sacCer3…";
    let view, width, locus;
    const chr=k=>k==="Mito"?"chrM":"chr"+k;
    const label=(k,q)=>chr(k)+" · "+fmt(q);
    const name=t=>t.name+" · "+(t.set==="Ct"?"":t.set+" · ")+t.condition;
    const setName=t=>t.set==="Ct"?(t.i<4?"dm_sc":"histones unspecified"):t.set==="hs"?"Human · hs":t.set==="scz"?"Yeast · scz":"Yeast · sc";
    const control=t=>t.pairing==="matched"?"4 h label match":t.pairing==="shared"?"shared "+t.set+" mock":"no assigned mock";
    const core=(k,d)=>d==null||!seq?"":seq(k,d-73,d+73);
    const base=()=>c+"_"+p;
    const spot=q=>q==null?"—":(q<view.start?"← ":q>view.end?"→ ":"")+fmt(q);
    const f=(min,max,n)=>Math.max(min,Math.min(max,n));
    const opt=(v,s)=>'<option value="'+esc(v)+'">'+esc(s)+'</option>';
    $("chrom").innerHTML=Object.keys(lengths).map(x=>opt(x,chr(x))).join("");
    $("locus").innerHTML=opt("","Custom position")+'<optgroup label="Atlas · selected candidates + C3">'+
      atlas.map((l,i)=>(i===sheets.length?'</optgroup><optgroup label="Wider screen · up to 10 bp">':"")+
        opt(l.id,l.id+" · "+(l.name?l.name+" · ":"")+label(l.c,l.p))).join("")+"</optgroup>";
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
      $("error").hidden=true;c=k;p=q;
      if(reset)$("zoom").value="2000";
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
    // All follows the histone filter. Explicit selections can overlay the
    // separate Ct series without assigning a species to its 8 h tracks.
    function inGroup(t) {
      if(enabled && !enabled.has(t.name))return false;
      if(t.set==="Ct")return !hist || enabled!==null;
      return !hist || (hist==="sc"?t.set==="sc"||t.set==="scz":t.set==="hs");
    }
    function compare(t) {
      const v=$("filter").value;
      if(v==="near"||v==="far")return t.delta!==null && (v==="near"?Math.abs(t.delta)<=5:Math.abs(t.delta)>5);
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
    function overview(){
      const ov=$("overview"),w=Math.max(160,ov.clientWidth),n=lengths[c],x=q=>(q-1)*(w-2)/n+1;
      const others=loci.filter(l=>l.c===c);
      let z=rect(1,11,w-2,6,"bar");
      for(const l of others)z+=rect(x(l.p)-1,7,2,14,l.page?"candidate":"extended");
      const b=Math.max(5,view.w*(w-2)/n);
      z+=rect(f(1,w-b-1,x(view.start)),4,b,20,"region")+rect(x(p)-1,1,2,26,"focus");
      ov.innerHTML=svg(w,28,z);
      ov.setAttribute("aria-valuemax",n);ov.setAttribute("aria-valuenow",p);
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
      const center=point(p), w=width, visible=q=>q!==null&&q>=view.start&&q<=view.end;
      const x=q=>f(0,w,point(q));
      let z=rect(x(p-73.5),0,x(p+73.5)-x(p-73.5),32,"core");
      if(view.w<=10000)for(const edge of [p-750.5,p+749.5])if(point(edge)>0&&point(edge)<w)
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
      let role=t.i<4?"4h":t.pairing;
      const tip=esc(name(t)+" · "+control(t)+" · "+tracks[t.i].path+(t.mock===null?"":" / "+tracks[t.mock].path));
      const tag=t.set==="Ct"?"":'<em>'+t.set+'</em>';
      return '<div class="line lane '+role+(selected===t.i?' picked':'')+'" data-i="'+t.i+'">'+
        '<button class="track" aria-pressed="'+(selected===t.i)+'" title="'+tip+'"><b>'+t.name+'</b>'+tag+' <small>'+esc(t.condition)+'</small></button>'+
        '<div class="graph" title="Click a position to centre the view">'+graph(t)+'</div><span class="teal">'+spot(t.d)+'</span><span class="orange">'+spot(t.m)+'</span>'+
        '<span class="delta '+(t.delta!==null&&Math.abs(t.delta)<=5?'close':'')+'" title="'+control(t)+'">'+sign(t.delta)+'</span></div>';
    }
    function updateLegend(selectedCount,availableCount,withGap,near) {
      $("keyChr").textContent=chr(c);
      const lo=Math.max(1,p-73),hi=Math.min(lengths[c],p+73);
      const first=Math.max(lo,view.start),last=Math.min(hi,view.end);
      const clipped=first!==p-73 || last!==p+73;
      $("keyBand").textContent=(clipped?"Visible portion":"Band")+" · "+fmt(first)+"–"+fmt(last)+
        " ("+fmt(last-first+1)+" bp).";
      $("keyGaps").textContent=withGap ? near+" of "+withGap+" evaluated pairs meet this cutoff."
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
    function render() {
      view=bounds(c,p,+$("zoom").value);
      width=Math.max(50,$("axis").clientWidth);
      locus=loci.find(l=>l.c===c&&l.p===p);
      $("locus").value=locus?.id||"";$("chrom").value=c;
      $("where").textContent=(locus?locus.id+"  /  ":"")+label(c,p)+(locus?.name?"  ·  "+locus.name:"");
      $("extents").textContent="sacCer3   /   "+fmt(view.start)+" – "+fmt(view.end)+" bp"+(locus?.page?"   /   Atlas p. "+locus.page:"")+(locus?.span!=null?"   /   Ct 4 h span "+locus.span+" bp":"");
      $("left").disabled=view.start===1;$("right").disabled=view.end===lengths[c];
      for(const b of $("hist").children)b.setAttribute("aria-pressed",b.dataset.v===hist);
      for(const b of $("enzymes").children) {
        const n=b.dataset.name;
        b.setAttribute("aria-pressed",n==="All"?enabled===null:!!enabled?.has(n)&&!(n==="RSC"&&hist==="hs"));
        b.disabled=n==="RSC"&&hist==="hs";
      }
      const available=catalog.filter(inGroup), rows=available.filter(t=>chosen.has(t.i));
      for(const o of $("choices").querySelectorAll("input")){
        o.checked=chosen.has(+o.value);
        o.closest("label").hidden=!available.some(t=>t.i===+o.value);
      }
      for(const b of $("pairs").querySelectorAll("[data-check]")){
        b.disabled=!["all","none"].includes(b.dataset.check)&&!available.some(t=>matchesPreset(t,b.dataset.check));
      }
      $("choose").textContent="Conditions ("+rows.length+"/"+available.length+") "+($("pairs").hidden?"▾":"▴");
      shown=rows.map(t=>pair(t,c,p)).filter(compare);
      if(!shown.some(r=>r.i===selected))selected=shown[0]?.i??null;
      const paired=shown.filter(t=>t.delta!==null);
      const near=paired.filter(t=>Math.abs(t.delta)<=5).length;
      updateLegend(rows.length,available.length,paired.length,near);
      $("counts").textContent=shown.length+" rows  ·  "+(paired.length ?
        near+" of "+paired.length+" pairs ≤5 bp" :
        c==="Mito"?"No chrM mock calls":"No paired gaps");
      $("save").disabled=!shown.length;$("print").disabled=false;
      overview();ruler();
      let prior="";
      $("lanes").innerHTML=shown.map(t=>{
        const group=t.set==="Ct"?(t.mock===null?"CtINO80ΔN · 8 h · histones unspecified · unpaired":"CtINO80ΔN · dm_sc · 4 h · mock matched by filename") :
          t.set==="scz"?"RSC · scz · unpaired":"Low assembly degree · shared "+(hist||"sc or hs")+" mock · provisional";
        const s=(prior===group?"":'<div class="group">'+group+'</div>')+drawRow(t);prior=group;return s;
      }).join("")||'<p class="empty">No tracks match these settings. Choose another combination or reset the filters.</p>';
      $("unassigned").innerHTML='<p>Shown for context only. Each coordinate is the nearest call to the viewing centre. Neither is used as an 8 h control.</p>'+
        [10,11].map(i=>{const a=tracks[i].coords[c]||[],d=nearest(a,p);
          return '<div class="raw"><span>'+esc(tracks[i].path.split("/").pop().split("_nucleR")[0])+'</span><div>'+graph({active:[],control:a,d:null,m:d,mock:i})+'</div><b>'+spot(d)+'</b></div>';}).join("");
      info();insert();
    }
    const gc=s=>s?(100*(s.match(/[GC]/g)||[]).length/s.length).toFixed(1)+"%":"—";
    const wrap=s=>s.match(/.{1,60}/g)?.join("\n")||"";
    function info(){
      const t=shown.find(t=>t.i===selected);
      if(!t){$("reading").innerHTML="";return;}
      const fragment=(d,idx,title)=>{
        if(idx===null)return '<div><b>Mock</b><p>No control assigned for this track.</p></div>';
        const s=core(c,d);
        return '<div><b>'+title+' · '+fmt(d)+'</b><code>'+esc(tracks[idx].path)+'</code>'+
        (s?'<small>'+fmt(d-73)+'–'+fmt(d+73)+' bp · GC '+gc(s)+'</small><div class="bases">'+s.slice(0,73)+'<mark>'+s[73]+'</mark>'+s.slice(74)+'</div>':'<p>'+esc(seq?"Full core unavailable at this position.":refStatus)+'</p>')+'</div>';
      };
      $("reading").innerHTML='<div class="row"><strong>'+esc(t.name+" · "+setName(t)+" · "+t.condition)+'</strong><span>'+control(t)+'</span>'+
        (t.delta!==null?'<b>'+fmt(t.m)+' − '+fmt(t.d)+' = '+sign(t.delta)+' bp</b>':t.d===null?"No remodeler call on "+chr(c):t.mock!==null?"No mock call on "+chr(c):"")+'<button id="focusdyad" '+(t.d===null?"disabled":"")+'>Centre on dyad</button>'+
        (seq&&core(c,t.d)?'<button id="cores">Core FASTA</button>':"")+'</div><div class="fragments">'+fragment(t.d,t.i,"Remodeler")+fragment(t.m,t.mock,"Mock")+
        '</div><p>Inferred 147 bp cores · reference strand 5′ to 3′ · base 74 highlighted. Select a different row label to inspect its pair.</p>';
    }
    function insert(){
      if(!$("dna").open)return;
      const s=seq?.(c,p-750,p+749);
      if(!s){$("insert").textContent=seq?"The 1,500 bp interval extends beyond the chromosome.":refStatus;return;}
      const cuts={KpnI:"GGTACC",EcoRI:"GAATTC",BamHI:"GGATCC",HindIII:"AAGCTT",XhoI:"CTCGAG",NotI:"GCGGCCGC",EcoRV:"GATATC"};
      const hits=Object.entries(cuts).map(([k,v])=>{
        const starts=[];for(let i=s.indexOf(v);i>=0;i=s.indexOf(v,i+1))starts.push(i+1);
        return '<div><b>'+k+'</b> '+v+'<br>'+(starts.join(", ")||"—")+'</div>';
      }).join("");
      $("insert").innerHTML='<div class="row"><strong>'+chr(c)+' · '+fmt(p-750)+'–'+fmt(p+749)+'</strong><span>GC '+gc(s)+' · left 677 bp · core 147 bp · right 676 bp</span><button id="fasta">Insert FASTA</button></div>'+
        '<p>Internal restriction sites use 1-based starts within the insert. Verify the physical clone, vector and both junctions before ordering.</p><div class="sites">'+hits+'</div>'+
        '<div class="bases">'+s.slice(0,677)+'<strong>'+s.slice(677,750)+'<mark>'+s[750]+'</mark>'+s.slice(751,824)+'</strong>'+s.slice(824)+'</div>';
    }
    function save(file,s,type="text/plain"){
      const a=document.createElement("a");
      a.href=URL.createObjectURL(new Blob([s],{type}));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
    }
    function csv(){
      const lines=[["chromosome","view_centre_1based","remodeler","label","condition","pairing","dyad_1based","mock_1based","mock_minus_remodeler_bp","absolute_gap_bp","core_147","mock_core_147","remodeler_file","mock_file"]];
      for(const t of shown)lines.push([chr(c),p,t.name,t.set,t.condition,t.pairing,t.d,t.m,t.delta,t.delta===null?null:Math.abs(t.delta),core(c,t.d),core(c,t.m),tracks[t.i].path,tracks[t.mock]?.path]);
      save("SPARK_pairs_"+base()+".csv","\uFEFF"+lines.map(r=>r.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\r\n"),"text/csv");
    }
    const screenRows=loci.filter(l=>l.span!==null).map(l=>{
      const six=catalog.slice(0,6).map(t=>pair(t,l.c,l.p));
      const ds=six.map(x=>x.d),gaps=six.slice(0,4).map(x=>Math.abs(x.delta));
      return {...l,six,ds,gaps,span6:Math.max(...ds)-Math.min(...ds),min:Math.min(...gaps),k:gaps.filter(d=>d<=5).length};
    });
    $("first").textContent=atlas[0].id;$("second").textContent=atlas[1].id;
    $("results").textContent="The four 4 h tracks share "+[2,5,10].map(n=>screenRows.filter(l=>l.span<=n).length+" positions at ≤"+n+" bp").join(", ")+".";
    function screening() {
      const mode=$("screenSet").value,limit=+$("span").value,filter=$("keep").value;
      const out=screenRows.filter(l=>(mode==="4"?l.span:l.span6)<=limit&&(!filter||(filter==="far"?l.min>5:l.min<=5)));
      $("total").textContent=out.length+" loci";
      $("targets").innerHTML=opt("","Choose a candidate")+out.map(l=>opt(l.id,l.id+" · "+label(l.c,l.p)+" · min gap "+l.min+" bp")).join("");
      $("targets").disabled=$("screenCSV").disabled=out.length===0;
      $("screenCSV").onclick=()=>{
        const tags=["low50","low100","high50","high100"];
        const rows=[["id","chr","centre1","start1","end1","4h_span","six_span","min_abs_gap","pairs_le5",...tags.map(t=>"Ct_"+t),"Ct_8h_50","Ct_8h_100",...tags.map(t=>"mock_"+t),...tags.map(t=>"mock_minus_Ct_"+t)],
          ...out.map(l=>[l.id,chr(l.c),l.p,l.p-750,l.p+749,l.span,l.span6,l.min,l.k,...l.ds,...l.six.slice(0,4).map(t=>t.m),...l.six.slice(0,4).map(t=>t.delta)])];
        save("SPARK_Ct_"+mode+"tracks_"+limit+"bp.csv",rows.map(a=>a.join(",")).join("\r\n"),"text/csv");
      };
    }
    $("targets").onchange=e=>{if(e.target.value){jump(e.target.value);$("explorer").scrollIntoView({block:"start"});}};
    for(const id of ["screenSet","span","keep"])$(id).onchange=screening;
    screening();
    function emitCalls(full){
      const ids=full?tracks.map((_,i)=>i):[...new Set(shown.flatMap(t=>t.mock===null?[t.i]:[t.i,t.mock]))];
      const lines=["track,chromosome,start0,end0,dyad1"];
      for(const i of ids) {
        const t=tracks[i];
        for(const [k,a] of Object.entries(t.coords)){
          if(!full&&k!==c)continue;
          for(const d of a)if(full||(d>=view.start&&d<=view.end))lines.push([t.path,k,d-1,d,d].join(","));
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
    $("overview").onclick=e=>go(c,byClick($("overview"),e,1,lengths[c]));
    $("overview").onkeydown=e=>{if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();go(c,f(1,lengths[c],p+(e.key==="ArrowLeft"?-1:1)*Math.max(1,Math.round(view.w/5))));}};
    $("search").onsubmit=search;
    $("locus").onchange=e=>jump(e.target.value);
    $("chrom").onchange=e=>{const k=e.target.value;go(k,atlas.find(l=>l.c===k)?.p||Math.ceil(lengths[k]/2));};
    $("first").onclick=()=>jump(atlas[0].id);$("second").onclick=()=>jump(atlas[1].id);$("ref").onclick=()=>jump("C3");
    $("left").onclick=()=>go(c,Math.max(1,p-Math.floor(view.w/2)));
    $("right").onclick=()=>go(c,Math.min(lengths[c],p+Math.floor(view.w/2)));
    for(const k of ["zoom","filter"])$(k).onchange=render;
    $("hist").onclick=e=>{
      if(!e.target.matches("button"))return;
      hist=e.target.dataset.v;
      if(enabled&&!catalog.some(inGroup))enabled=null;
      render();
    };
    $("enzymes").onclick=e=>{
      const n=e.target.dataset.name;if(!n)return;
      if(n==="All")enabled=null;
      else if(!enabled)enabled=new Set([n]);
      else if(enabled.has(n)){
        enabled.delete(n);
        if(!catalog.some(inGroup))enabled=null;
      }else enabled.add(n);
      render();
    };
    function toggle(){
      $("pairs").hidden=!$("pairs").hidden;
      $("choose").setAttribute("aria-expanded",!$("pairs").hidden);render();
    }
    $("choose").onclick=$("close").onclick=toggle;
    $("pairs").onchange=e=>{if(e.target.checked)chosen.add(+e.target.value);else chosen.delete(+e.target.value);render();};
    function matchesPreset(t,a) {
      return a==="all" || t.condition===a.replace("3h","3 h") || t.condition.toLowerCase().startsWith(a);
    }
    $("pairs").onclick=e=>{
      const a=e.target.dataset.check;if(!a)return;
      for(const t of catalog.filter(inGroup)){
        if(matchesPreset(t,a))chosen.add(t.i);else chosen.delete(t.i);
      }
      render();
    };
    $("reset").onclick=()=>{
      hist="";$("filter").value="";enabled=null;chosen=new Set(catalog.map(t=>t.i));
      $("pairs").hidden=true;$("choose").setAttribute("aria-expanded","false");render();
    };
    $("lanes").onclick=e=>{
      const row=e.target.closest(".lane");if(!row)return;
      selected=+row.dataset.i;
      const el=e.target.closest(".graph");
      if(el){
        const t=shown.find(r=>r.i===selected);
        const q=byClick(el,e,view.start,view.w);
        const d=nearest(t.active,q);
        const target=d!==null&&Math.abs(q-d)<=Math.min(view.w*6/width,100)?d:q;
        if(view.w>=50000)$("zoom").value="2000";
        go(c,target);
      }else{
        render();
        $("reading").scrollIntoView({block:"nearest"});
        $("reading").focus({preventScroll:true});
      }
    };
    $("reading").onclick=e=>{
      const t=shown.find(x=>x.i===selected);if(!t)return;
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
    $("insert").onclick=e=>{if(e.target.id==="fasta")save("SPARK_insert_"+base()+".fa",">sacCer3_"+chr(c)+"_"+(p-750)+"_"+(p+749)+"\n"+wrap(seq(c,p-750,p+749))+"\n");};
    $("save").onclick=csv;$("print").onclick=()=>window.print();
    window.addEventListener("beforeprint",render);window.addEventListener("afterprint",render);
    new ResizeObserver(()=>{if($("axis").clientWidth!==width)render();}).observe($("axis"));
    render();loadRef();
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
