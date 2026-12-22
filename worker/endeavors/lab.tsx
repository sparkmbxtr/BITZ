import React, { useEffect, useMemo, useState } from "react";
import { ArrowDownToLine, ArrowUpRight, Dna, ScanLine, Rows3, Orbit, Magnet, ClipboardList, ChevronRight } from "lucide-react";
import { fmt, sign, coord, interval, control, lineName, screen, ctRanks, overlap, loadAtlas, referenceDNA, exportRows, download, sites, gc } from "./analysis";
import type { Model, Evidence, Reader, Row } from "./analysis";
import Structure from "./Structure";
import Pilot from "./Pilot";

const views=[
  ["Dyad map",ScanLine],["Ct screen",Rows3],["DNA window",Dna],
  ["Mechanism",Orbit],["MT design",Magnet],["Pilot record",ClipboardList]
] as const;
const questions=[
  "Dyad positions",
  "Which CtINO80ΔN positions recur as the conditions change?",
  "Does the chosen window preserve the native DNA around both positions?",
  "How could DNA sequence affect the position a remodeler favours?",
  "Do independently mapped positions differ in their response to force?",
  "What evidence do we still need for a first single-molecule comparison?"
];
type Pane = {m:Model;e:Evidence;go:(view:number)=>void;select:(e:Evidence)=>void};
type Pick = Pane & {row:Row;pick:(i:number)=>void};
function role(m:Model,e:Evidence) {
  return e===m.reference?"Chd1 reference":e===m.separated?"Ct · distant mocks":e===m.close?"Ct · nearby mocks":e===m.shared?"Shared region":"Ct candidate";
}
function Selector({e,pick,row}:Pick) {
  return <select aria-label="Condition" value={row.i} onChange={ev=>pick(Number(ev.target.value))}>
    {e.rows.map(t=><option key={t.i} value={t.i}>{lineName(t)}</option>)}
  </select>;
}
function Note({m,e}:Pane) {
  const ib=e.rows.find(t=>t.name==="Isw1b"&&t.set==="sc"&&t.d===e.l.p);
  if(e===m.reference) return <>The two Chd1 calls with yeast histones differ by <b>{fmt(e.chdSpan)} bp</b>. The four 4 h Ct calls with Drosophila histones span {fmt(e.span4)} bp. This locus was selected for Chd1, outside the Ct screen.</>;
  if(e===m.shared)return <>With yeast histones, both Chd1 and both Isw2 calls lie within <b>±{e.radius} bp</b> of the Ct centre with Drosophila histones. This overlap cannot isolate enzyme specificity. The closest Ct–mock pair differs by {e.minGap} bp.</>;
  return <>Four 4 h Ct calls with Drosophila histones span <b>{fmt(e.span4)} bp</b>. {e.near} of {e.paired} available 4 h pairs have a mock within 5 bp. {ib?"Isw1b ("+ib.condition+", yeast histones) also calls the centre. The histones differ.":e.near?"Check whether the preferred position was already occupied in mock.":"Check the local mock signal before inferring an occupancy change."}</>;
}
function Mark({d,x0,width,mock=false}:{d:number|null;x0:number;width:number;mock?:boolean}) {
  if(d===null)return null;
  const x=(d-x0+0.5)/width*100;
  const cls=mock?"mock":"active";
  return x<0||x>=100?<i className={"off "+cls} style={x<0?{left:0}:{right:0}}>{x<0?"◂":"▸"}</i>:
  <><i className={"foot "+cls} style={{width:(147/width*100)+"%",left:x+"%"}}/><i className={"pin "+cls} style={{left:x+"%"}}/></>;
}
function groupRows(e:Evidence,key:string){
  return key==="Pilot"?[...e.chd,...e.four,...e.yeast.filter(t=>t.name==="Isw2")]:
    key==="All"?e.rows:e.rows.filter(r=>r.name===key);
}
function DyadMap(props:Pick&{group:string;setGroup:(k:string)=>void;width:number;setWidth:(n:number)=>void}) {
  const {m,e,row,pick,go,group,setGroup,width,setWidth}=props;
  const {l}=e,x0=l.p-width/2;
  const rows=(key:string)=>groupRows(e,key);
  const list=rows(group);
  const active=list.find(t=>t.i===row.i)??list[0];
  const {d,m:mock,delta}=active;
  const genes=m.data.genes[l.c]||[],inside=overlap(genes,d,0),core=overlap(genes,d,73);
  const filter=(key:string)=>setGroup(key);
  const dt=d===null?null:d-l.p;
  return <div className="lab-grid">
    <section className="sheet map">
      <div className="spread pad"><div><div className="eyeline">Mapped dyads · sacCer3</div>
        <h2>{l.id} <span className="dim">/</span> {l.name||"chr"+l.c}</h2></div>
        <div className="btns">
          <select aria-label="Track group" value={group} onChange={ev=>filter(ev.target.value)}>
            <option value="Pilot">Pilot · 8 tracks</option>
            {[...new Set(e.rows.map(t=>t.name))].map(s=><option key={s}>{s}</option>)}
            <option value="All">All {e.rows.length} tracks</option>
          </select>
          <select aria-label="Genomic window" value={width} onChange={ev=>setWidth(Number(ev.target.value))}>
            {[150,600,1500,4000].map(w=><option value={w} key={w}>{fmt(w)} bp</option>)}
          </select>
        </div></div>
      <div className="keyline"><span><i className="active-symbol"/>Remodeler</span><span><i className="mock-symbol"/>Mock</span><span><i className="core-symbol"/>Inferred 147 bp</span><span>◂ ▸ Outside view</span></div>
      <div className="keyline"><span>Histones on yeast DNA</span><span><b>dm</b> Drosophila · CtINO80ΔN</span><span>sc / scz · yeast</span><span>hs · human</span></div>
      <div className="tracks">
        <div className="track track-head"><span>Condition</span><div className="axis"><span>{fmt(x0)}</span><b>{fmt(l.p)}</b><span>{fmt(x0+width-1)}</span></div><span>Δ bp</span></div>
        {list.map(t=><button type="button" className="track data-track" key={t.i} aria-pressed={t.i===active.i} onClick={()=>pick(t.i)}
          title={lineName(t)+" · active "+fmt(t.d)+" · mock "+fmt(t.m)+" · "+control(t)}>
          <span className="lane-label"><strong>{t.name}</strong> <small>{t.set==="Ct"?"dm · "+t.condition.replaceAll(" · "," "):t.set+" · "+t.condition}</small></span>
          <span className="lane" aria-hidden="true"><Mark d={t.d} x0={x0} width={width}/><Mark d={t.m} x0={x0} width={width} mock/></span>
          <span className="difference">{sign(t.delta)}</span>
        </button>)}
      </div>
      <div className="spread tail"><span>Δ = nearest assigned mock − remodeler. Select a row for coordinates.</span>
        <button className="action" onClick={()=>exportRows(m,e,list)}><ArrowDownToLine size={15}/>CSV</button></div>
    </section>
    <aside className="stack">
      <section className="sheet pad picked" aria-live="polite">
        <div className="spread"><div className="eyeline">Selected condition</div><span className="dim mono">chr{l.c}</span></div>
        <h2>{lineName(active)}</h2>
        <div className="pair-numbers"><div><small>Remodeler</small><b>{fmt(d)}</b></div><div><small>Mock</small><b>{fmt(mock)}</b></div><div><small>Δ bp</small><b>{sign(delta)}</b></div></div>
        <p><strong>{control(active)}.</strong> {delta===null?"A dash marks an unavailable comparison.":delta===0?"These two tracks call the same base.":"The mock lies "+fmt(Math.abs(delta))+" bp "+(delta<0?"left":"right")+" of the active dyad."} These are population endpoints. A gap does not measure how far a particle moved.</p>
        <dl className="pairs">
          <div><dt>Active − centre</dt><dd>{sign(dt)} bp</dd></div>
          <div><dt>Dyad annotation</dt><dd>{d===null?"—":inside.map(g=>g[4]).join(", ")||"Intergenic"}</dd></div>
          <div><dt>Inferred core</dt><dd>{d===null?"—":fmt(d-73)+"–"+fmt(d+73)}</dd></div>
          <div><dt>Core overlaps</dt><dd>{d===null?"—":core.map(g=>g[4]).join(", ")||"No listed gene"}</dd></div>
        </dl>
        <button className="linker" onClick={()=>{pick(active.i);go(2)}}>Inspect DNA window <ChevronRight size={16}/></button>
      </section>
      <section className="sheet pad note"><div className="eyeline">{role(m,e)}</div><p><Note {...props}/></p></section>
    </aside>
  </div>;
}

function useCtScreen(m:Model){
  const [cut,setCut]=useState(5),[six,setSix]=useState(false),[filter,setFilter]=useState("any");
  const kept=screen(m.all,cut,six);
  const far=kept.filter(r=>r.minGap!==null&&r.minGap>5);
  const nearby=kept.filter(r=>r.near>0);
  const [sort,setSort]=useState(0);
  const list=[...(filter==="far"?far:filter==="near"?nearby:kept)];
  const ranks=ctRanks(list,six);
  const order=Object.keys(m.data.lengths);
  if(sort>=0)list.sort((a,b)=>(ranks.get(a)![sort]||Infinity)-(ranks.get(b)![sort]||Infinity)||order.indexOf(a.l.c)-order.indexOf(b.l.c)||a.l.p-b.l.p);
  return {cut,setCut,six,setSix,filter,setFilter,sort,setSort,kept,far,nearby,list,ranks};
}
function CtScreen({m,e,select,go,ct}:Pane&{ct:ReturnType<typeof useCtScreen>}){
  const {cut,setCut,six,setSix,filter,setFilter,sort,setSort,kept,far,nearby,list,ranks}=ct;
  const [band,setBand]=useState(10);
  const shared=kept.filter(r=>r.radius!==null&&r.radius<=band);
  return <div className="lab-grid">
    <section className="sheet pad">
      <div className="spread"><h2>CtINO80ΔN recurrence</h2>
        <div className="btns">
          <select aria-label="Ct tracks" value={six?"6":"4"} onChange={ev=>setSix(ev.target.value==="6")}><option value="4">4 h · four tracks</option><option value="6">4 h + 8 h · six tracks</option></select>
          <select aria-label="Total span" value={cut} onChange={ev=>setCut(+ev.target.value)}>{[0,2,3,5,10].map(v=><option value={v} key={v}>Span ≤ {v} bp</option>)}</select>
          <select aria-label="Rank Ct loci" value={sort} onChange={ev=>setSort(+ev.target.value)}>
            <option value="0">Dyad agreement</option><option value="1">Far from mock</option><option value="2">Close to mock</option><option value="-1">Atlas order</option>
          </select>
        </div></div>
      <p className="intro">Full span = last dyad − first dyad on one chromosome. These are review thresholds across conditions. Independent preparations are still needed to estimate reproducibility.</p>
      <div className="counts">
        {[[kept,"any","Recurrent loci"],[far,"far","All four gaps >5 bp"],[nearby,"near","Any gap ≤5 bp"]].map(([arr,v,desc])=>
        <button key={String(v)} aria-pressed={v===filter} onClick={()=>setFilter(String(v))}><b>{arr.length}</b><span>{String(desc)}</span></button>)}
      </div>
      <p className="intro">IDs are fixed. Ranks use the {list.length} displayed loci. Equal scores share a rank. The 4 h anchor stays fixed when both 8 h conditions are included.</p>
      <div className="table-box ct-ranks"><table><thead><tr><th>Locus</th><th>4 h anchor</th>{six&&<th>Six-track median¹</th>}<th>Span</th><th>Min |Δ|</th><th>Max |Δ|</th><th>≤5 bp</th>
        {["Agreement","Far","Close"].map((k,i)=><th key={k} className={sort===i?"sorted":""}>{k}</th>)}</tr></thead>
        <tbody>{list.map(r=><tr key={r.l.id} className={e===r?"chosen":""}>
          <td><button className="inline" onClick={()=>{select(r);go(0)}}>{r.l.id} ↗</button></td>
          <td>{coord(r.l)}</td>{six&&<td>{fmt(r.centre6)}</td>}<td>{fmt(six?r.span6:r.span4)}</td><td>{fmt(r.minGap)}</td><td>{fmt(r.maxGap)}</td><td>{r.near}/{r.paired}</td>
          {ranks.get(r)!.map((n,i)=><td key={i} className={sort===i?"sorted":""}>{n?"#"+n:"—"}</td>)}
        </tr>)}</tbody></table>
        {!list.length&&<p>No loci match these settings.</p>}
      </div>
      <p className="intro">{six&&"¹ Both centres use the lower middle dyad. "}Agreement favours the smallest span. Far favours the largest minimum gap, Close the smallest maximum gap. Ties in gaps favour a smaller span. All distances are in bp. Counts use one BED/RDS pair per condition. A missing mock never counts as a distant mock.</p>
    </section>
    <aside className="stack">
      <section className="sheet pad">
        <a className="action" href="/remodelers#audit">Check rankings and omit one condition <ArrowUpRight size={16}/></a>
        <p>At 5 bp, the two six-condition candidates tie for agreement. They differ in distance from mock. Inspect the underlying signal before selecting either for a construct.</p>
        <div className="eyeline">Control assignments</div><h2>Which controls count?</h2>
        <p><strong>All six Ct conditions use Drosophila histones on yeast DNA.</strong> Four 4 h tracks combine low or high assembly labels with 50 or 100 nM. Pair each with the mock carrying the same filename labels. Confirm the sample key and measured assembly before attributing effects to dose or loading.</p>
        <p>Both 8 h tracks can contribute to recurrence. Their assembly and mock assignments are unresolved. The {m.unassigned.length} extra mock files have no confirmed pairing.</p>
        <details><summary>Unassigned controls</summary>{m.unassigned.map(t=><code key={t.path}>{t.path}</code>)}</details>
      </section>
      <section className="sheet pad note">
        <div className="spread"><div className="eyeline">Cross-remodeler overlap</div>
          <select value={band} aria-label="Radius from Ct centre" onChange={ev=>setBand(+ev.target.value)}><option value="5">±5 bp</option><option value="10">±10 bp</option></select></div>
        <h2>{shared.length} of {kept.length} recurrent loci</h2>
        <p>Both Chd1 and both Isw2 calls with yeast histones fall within ±{band} bp of the lower middle 4 h Ct dyad. Ct uses Drosophila histones. This is positional overlap across histone sources, before mock filtering. It cannot isolate remodeler specificity.</p>
        <div className="btns">{shared.map(r=><button key={r.l.id} className="action" onClick={()=>{select(r);go(0)}}>{r.l.id} ↗</button>)}</div>
      </section>
    </aside>
  </div>;
}

function DNA(props:Pick&{seq:Reader|null;failed:boolean;retry:()=>void}) {
  const {e,seq,failed,retry,row,go}=props;
  const {l}=e, start=l.p-750,end=l.p+749, dna=seq?.(l.c,start,end)??"";
  const name=l.id+"_sacCer3_chr"+l.c;
  const save=(value:string,first:number,label:string)=>{
    const id=name+"_"+first+"_"+(first+value.length-1)+"_"+label;
    download("SPARK_"+id+".fa",">"+id+" forward 1-based reference only, clone unverified\n"+value.match(/.{1,60}/g)?.join("\n")+"\n");
  };
  return <div className="lab-grid">
    <section className="sheet pad">
      <div className="spread"><div><div className="eyeline">sacCer3 · forward strand</div><h2>{interval(l)}</h2></div>
        <button disabled={!dna} className="action" onClick={()=>save(dna,start,"window")}><ArrowDownToLine size={15}/>1,500 bp FASTA</button></div>
      <p>The reference centre is base 751. The inferred cores follow the selected active and mock dyads. Each spans 73 bp on either side of the highlighted base.</p>
      <Selector {...props}/>
      {!seq&&<p role="status">{failed?"Reference unavailable. Coordinates remain usable.":"Reading the reference sequence…"} {failed&&<button className="inline" onClick={retry}>Retry</button>}</p>}
      {[row.d,row.m].map((d,i)=>{
        const core=seq&&d!==null?seq(l.c,d-73,d+73):"";
        const within=d!==null&&d-73>=start&&d+73<=end;
        return <article className={"seq "+(i?"is-mock":"")} key={i}>
          <div className="spread"><strong>{i?"Mock":"Remodeler"} · {fmt(d)}</strong>
            {core&&d!==null&&<button className="inline" onClick={()=>save(core,d-73,i?"mock":"active")}>Core FASTA ↓</button>}</div>
          {d===null?<p>{i&&row.mock===null?"No control assigned.":"No call available."}</p>:<>
            <p>{fmt(d-73)}–{fmt(d+73)} · GC {gc(core)} · {within?"Flanks "+fmt(d-73-start)+" / "+fmt(end-d-73)+" bp":"Core outside the full insert boundaries"}</p>
            {within&&<div className="seqbar"><i style={{left:((d-73-start)/15)+"%"}}/></div>}
            {core&&<code>{core.slice(0,73)}<mark>{core[73]}</mark>{core.slice(74)}</code>}
          </>}
        </article>;
      })}
      <p className="intro">{control(row)}. All coordinates are 1-based and inclusive. The genomic window corresponds to BED [ {fmt(start-1)}, {fmt(end)} ).</p>
      {dna&&<details><summary>Full reference window · GC {gc(dna)}</summary><code>{dna.slice(0,750)}<mark>{dna[750]}</mark>{dna.slice(751)}</code></details>}
    </section>
    <aside className="stack">
      <section className="sheet pad"><div className="eyeline">Reference check</div><h2>Internal recognition sites</h2>
        <p>Motif starts in the 1,500 bp window, from base 1. A dash means no internal match.</p>
        {dna?<table><thead><tr><th>Enzyme</th><th>Motif</th><th>Start</th></tr></thead><tbody>
          {sites(dna).map(r=><tr key={r.enzyme}><td>{r.enzyme}</td><td>{r.motif}</td><td className={r.starts.length?"warm":""}>{r.starts.join(", ")||"—"}</td></tr>)}</tbody></table>:<p>Site scan pending reference DNA.</p>}
      </section>
      <section className="sheet pad note"><div className="eyeline">Clone unverified</div>
        <p>Align the full window to the versioned plasmid assembly and confirm orientation, native flanks, both junctions and the backbone. Check barrier proximity and intact release on the complete map.</p>
        <button className="linker" onClick={()=>go(5)}>Review the pilot record <ChevronRight size={16}/></button>
      </section>
    </aside>
  </div>;
}

const ideas=[
  {name:"Chd1",question:"Do the two Chd1 endpoints converge?",text:"Compare the U and 3 h maps for the same histone label. Ask whether a narrow endpoint remains distinct from the incubated mock in independent preparations. Two endpoints cannot resolve individual reversals or the direction of sliding.",
   evidence:"Park et al. (2023) mapped bidirectional Chd1 sliding on Widom 601 and yeast SWH1 +1 substrates.",doi:"10.1093/nar/gkad738"},
  {name:"CtINO80ΔN",question:"Does the register recur across conditions?",text:"All six Ct tracks use Drosophila histones. Compare low with high at the same concentration label and compare concentrations within each assembly label. Distinguish internal DNA bendability from sensing of the flanks. Keep ScINO80 separate from the truncated fungal complex.",
   evidence:"Oberbeckmann et al. (2021) examined how INO80 reads nucleosomal and linker DNA properties.",doi:"10.1038/s41467-021-23016-z"},
  {name:"Isw2",question:"Is the same region favoured by Isw2?",text:"Compare yeast Isw2 on the identical verified substrate. Keep long native flanks fixed initially. A later change in linker length would test a second variable and could shift the preferred register.",
   evidence:"Zofall et al. (2004) tested how extranucleosomal DNA influences ISW2 mobilization.",doi:"10.1128/MCB.24.22.10047-10057.2004"}
];
function Mechanism({e,go}:Pane) {
  const [index,setIndex]=useState(0),idea=ideas[index];
  const rows=index===1?e.four:e.yeast.filter(r=>r.name===idea.name);
  return <div className="lab-grid">
    <Structure/>
    <section className="sheet pad">
      <div className="eyeline">Working hypotheses · {e.l.id}</div>
      <div className="btns hypotheses">{ideas.map((i,j)=><button className="action" key={i.name} aria-pressed={index===j} onClick={()=>setIndex(j)}>{i.name}</button>)}</div>
      <h2>{idea.question}</h2><p>{idea.text}</p>
      <table><thead><tr><th>{index===1?"Drosophila histones · 4 h":"Yeast histones"}</th><th>Dyad</th><th>vs centre</th></tr></thead>
        <tbody>{rows.map(t=><tr key={t.i}><td>{t.condition.replace(" · 4 h","")}</td><td>{fmt(t.d)}</td><td>{sign(t.d===null?null:t.d-e.l.p)} bp</td></tr>)}</tbody>
      </table>
      <p className="intro">Offsets use the fixed atlas centre. A shared endpoint can arise by different mechanisms. The 6FML structure uses human histones and synthetic DNA. The Ct dyad tracks use Drosophila histones and yeast DNA.</p>
      <p><a href={"https://doi.org/"+idea.doi} target="_blank" rel="noreferrer">{idea.evidence} ↗</a></p>
      {index===1&&<p><a target="_blank" rel="noreferrer" href="https://doi.org/10.1016/j.molcel.2025.10.010">Shukla et al. (2025) tested DNA bendability inside the nucleosome. ↗</a></p>}
      <button className="linker" onClick={()=>go(4)}>Compare mechanical outcomes <ChevronRight size={16}/></button>
    </section>
  </div>;
}

const checks=[
 ["Reference identity","Versioned library FASTA, unique mapping, orientation and both native flanks"],
 ["Physical substrate","Clone or template ID, sequence, junctions, backbone and intact release"],
 ["Sample key","Enzyme construct, histones, assembly degree, controls and independent preparations"],
 ["Biological validation","Local coverage, replicate distributions and an independent position map for each arm"],
 ["Particle integrity","Single intact octamer and register confirmed before and after release"],
 ["Tether validation","Naked DNA, single tether, force calibration and matched force histories"]
];
type RecordState={confirmed:boolean[];note:string};
function RecordView({m,e,state,update,select,go}:Pane&{state:RecordState;update:(val:RecordState)=>void}){
  const count=state.confirmed.filter(Boolean).length;
  function save(){
    const report=["SPARK · Candidate review · "+e.l.id,new Date().toISOString(),
      "Reference window (sacCer3, 1-based inclusive) "+interval(e.l),"Atlas centre "+coord(e.l),
      "Source archive SHA-256 "+m.data.archive,"User checklist only. No automatic verification.",
      ...checks.map(([a,b],i)=>(state.confirmed[i]?"[x] ":"[ ] ")+a+" — "+b),
      "Review notes",state.note||"No entry","CtINO80ΔN uses Drosophila histones on yeast DNA at 4 h and 8 h. Cross-histone overlap alone cannot establish specificity.","Conditions   dyad   mock   mock minus active (bp)   control",
      ...e.rows.map(t=>[lineName(t),t.d??"NA",t.m??"NA",t.delta??"NA",control(t)].join("\t"))];
    download("SPARK_"+e.l.id+"_pilot_review.txt",report.join("\n"));
  }
  return <div className="lab-grid">
    <section className="sheet pad">
      <div className="spread"><div><div className="eyeline">{e.l.id} · manual review</div><h2>{count} of {checks.length} checks recorded</h2></div>
        <button className="action" onClick={save}><ArrowDownToLine size={15}/>Export record</button></div>
      <p>Tick only when evidence is available. The entries stay in this tab until reload. Export a copy to retain them.</p>
      {checks.map(([a,b],i)=><label className="review" key={a}>
        <input type="checkbox" checked={!!state.confirmed[i]} onChange={ev=>{const confirmed=[...state.confirmed];confirmed[i]=ev.target.checked;update({...state,confirmed})}}/>
        <span><strong>{a}</strong><small>{b}</small></span>
      </label>)}
      <label className="log">Evidence and open questions<textarea value={state.note} onChange={ev=>update({...state,note:ev.target.value})} placeholder="Record the sample, map version, preparation ID or missing control." /></label>
    </section>
    <aside className="stack">
      <section className="sheet pad">
        <div className="eyeline">Proposed pilot panel</div><h2>One verified native construct first</h2>
        <p>Start with yeast Chd1. Compare CtINO80ΔN next and yeast Isw2 using the same DNA and histone preparation for all three enzymes. Test a histone swap separately. Keep the two Ct examples together when asking how mock separation changes the interpretation.</p>
        {m.examples.map(r=><button key={r.l.id} className="option" aria-pressed={r===e} onClick={()=>select(r)}><b>{r.l.id}</b><span>{role(m,r)}</span><ChevronRight size={15}/></button>)}
        <p>Widom 601 is a strong positioning reference. Check the exact SWH1 +1 sequence and both sets of flanks before treating either as a length-matched control.</p>
      </section>
      <section className="sheet pad note"><div className="eyeline">First decision</div>
        <p>Does the same DNA give independently verified endpoint distributions after mock and active incubation? If the positions remain mixed, resolve the mixture before assigning a force transition to one register.</p>
        <button className="linker" onClick={()=>go(0)}>Return to the dyads <ChevronRight size={16}/></button>
      </section>
    </aside>
  </div>;
}

function Workspace({m}:{m:Model}) {
  const [view,setView]=useState(0);
  const [e,setEvidence]=useState(()=>{
    const requested=m.all.find(r=>location.hash==="#locus="+encodeURIComponent(r.l.id));
    if(requested)return requested;
    const pilot=m.rankedGroup(groupRows(m.all[0],"Pilot").map(t=>t.i),5);
    const first=pilot.ranked.keys().next().value;
    return m.all.find(r=>r.l.id===first)??m.all[0];
  });
  const [selected,setSelected]=useState(e===m.reference?e.chd[0].i:e.four[0].i);
  const row=e.rows.find(r=>r.i===selected)!;
  const [width,setWidth]=useState(600),[group,rememberGroup]=useState("Pilot");
  const ct=useCtScreen(m);
  const [basis,setBasis]=useState("group"),[span,setSpan]=useState(5);
  const useCt=view===1||basis==="ct";
  const active=useMemo(()=>m.rankedGroup(groupRows(m.all[0],group).map(t=>t.i),span),[m,group,span]);
  const byID=new Map(m.all.map(r=>[r.l.id,r]));
  const matches=useCt?ct.list:[...active.ranked.keys()].map(id=>byID.get(id)!);
  const rankOf=(r:Evidence)=>useCt?ct.ranks.get(r)?.[ct.sort]:active.ranked.get(r.l.id)?.rank;
  const remaining=m.all.filter(r=>!matches.includes(r));
  const windowAtAnchor=useCt?undefined:active.covering.get(e.l.id);
  const metric=["Dyad agreement","Far from mock","Close to mock"][ct.sort]??"Atlas order";
  const title=useCt?"Ct · "+(ct.six?"6":"4")+" tracks · ≤"+ct.cut+" bp · "+metric:group+" · "+groupRows(e,group).length+" tracks · ≤"+span+" bp · Dyad agreement";
  const menuItem=(r:Evidence)=>{
    const rank=rankOf(r),l=r.l;
    const prefix=rank?"#"+fmt(rank):matches.includes(r)?"Atlas":"Unranked";
    return <option key={l.id} value={l.id}>{prefix+" · "+l.id+" · "+(l.span===null?"Chd1 reference · ":"")+coord(l)+(l.name?" · "+l.name:"")}</option>;
  };
  function pick(i:number){
    if(!groupRows(e,group).some(r=>r.i===i)){rememberGroup(e.rows.find(t=>t.i===i)!.name);setBasis("group");}
    setSelected(i);
  }
  function setGroup(key:string){
    rememberGroup(key);setBasis("group");
    const rows=groupRows(e,key);
    if(!rows.includes(row))setSelected(rows[0].i);
  }
  const [records,setRecords]=useState<Record<string,RecordState>>({});
  const [seq,setSeq]=useState<Reader|null>(null),[failed,setFailed]=useState(false),[revision,retry]=useState(0);
  useEffect(()=>{
    const request=new AbortController();
    referenceDNA(m.data,request.signal).then(fn=>{if(!request.signal.aborted)setSeq(()=>fn)})
    .catch(()=>{if(!request.signal.aborted)setFailed(true)});
    return ()=>request.abort();
  },[m,revision]);
  function go(v:number){
    if(v===1)setBasis("ct");
    setView(v);document.getElementById("chromatin-lab")?.scrollTo(0,0);
  }
  function select(target:Evidence) {
    if(target===e)return;
    setEvidence(target);
  }
  const props={m,e,row,pick,go,select};
  return <div className="lab-body">
    <div className="mast spread">
      <div className="lab-name"><Dna size={30}/><h1>Chromatin Machine Lab</h1></div>
      <a className="action" target="_blank" rel="noreferrer" href={"/remodelers#locus="+encodeURIComponent(e.l.id)}>Open in Remodelers <ArrowUpRight size={16}/></a>
    </div>
    <div className="view-tabs" role="group" aria-label="Research views">
      {views.map(([label,Icon],i)=><button key={i} aria-pressed={i===view} onClick={()=>go(i)}><Icon size={16}/>{label}</button>)}
    </div>
    <div className="context">
      <h2>{view===0?"Dyad positions at "+e.l.id+" · "+coord(e.l):questions[view]}</h2>
      <div className="atlas-controls">
        <label className="atlas-select">Atlas locus · {matches.length} matching {matches.length===1?"centre":"centres"}
          <select aria-label="Atlas locus" value={e.l.id} onChange={ev=>select(byID.get(ev.target.value)!)}>
            {matches.length>0&&<optgroup label={title}>{matches.map(menuItem)}</optgroup>}
            {remaining.length>0&&<optgroup label="Bookmarks outside these results">{remaining.map(menuItem)}</optgroup>}
          </select>
        </label>
        {view!==1&&<label>Rank using
          <select aria-label="Atlas ranking source" value={basis} onChange={ev=>setBasis(ev.target.value)}>
            <option value="group">{group} · track group</option><option value="ct">Ct screen</option>
          </select>
        </label>}
        {!useCt&&<label>Maximum span
          <select aria-label="Atlas maximum span" value={span} onChange={ev=>setSpan(+ev.target.value)}>
            {[0,2,3,5,10].map(v=><option key={v} value={v}>{v} bp</option>)}
          </select>
        </label>}
        {!!matches.length&&matches[0]!==e&&<button className="action" onClick={()=>select(matches[0])}>View first match</button>}
      </div>
      <div className="atlas-status" aria-live="polite">
        <strong>{title}</strong> · {useCt?(ct.filter==="any"?"All mock gaps":ct.filter==="far"?"All gaps >5 bp":"Any gap ≤5 bp"):"Genome-wide · "+fmt(active.total)+" non-overlapping windows · at least two calls"}
        <br/><b>{e.l.id}</b> · {rankOf(e)?"Rank #"+fmt(rankOf(e)!):matches.includes(e)?"Atlas order":!useCt?"No ranked window centred on this base":e===m.reference?"Chd1 reference outside the Ct screen":"Outside the current Ct filters"} · {m.annotation(e.l)}
        {windowAtAnchor&&<> The overlapping window ranks #{fmt(windowAtAnchor.rank)} at {fmt(windowAtAnchor.p)} ({sign(windowAtAnchor.p-e.l.p)} bp from this centre).</>}
      </div>
    </div>
    {view===0&&<DyadMap {...props} {...{width,setWidth,group,setGroup}}/>}
    <div hidden={view!==1}><CtScreen {...props} ct={ct}/></div>
    {view===2&&<DNA {...props} seq={seq} failed={failed} retry={()=>{setFailed(false);retry(v=>v+1)}}/>}
    {view===3&&<Mechanism {...props}/>}
    {view===4&&<Pilot locusId={e.l.id} onRecord={()=>go(5)}/>}
    {view===5&&<RecordView {...props} state={records[e.l.id]??{confirmed:[],note:""}} update={val=>setRecords(r=>({...r,[e.l.id]:val}))}/>}
    <details className="provenance"><summary>Data and definitions · {m.data.tracks.length} BED/RDS pairs · {fmt(m.count)} dyad calls</summary>
      <p>The atlas contains {m.conditions} remodeler tracks and {m.data.tracks.length-m.conditions} controls. Each 1 bp BED interval is counted once. Its end is the 1-based dyad coordinate. Gene boundaries follow the UCSC sacCer3 SGD annotation. A centre can fall between genes while part of its core overlaps one.</p>
      <p>U means the filename has no time suffix. The sc and hs labels refer to yeast and human histones on yeast DNA. Ct identifies the fungal enzyme. All four 4 h and both 8 h CtINO80ΔN samples use Drosophila histones (dm) on yeast DNA. Only the four 4 h samples have filename-matched mocks. RSC scz has no assigned control.</p>
      <p>For each condition, select the closest call to the atlas centre and then the nearest available dyad in that row’s assigned mock. Break exact ties towards the lower coordinate. Whole-chromosome searches can return distant calls. Mock samples underwent the incubation without remodeler. The archive has no separate untreated salt-gradient baseline.</p>
      <p>The primary question concerns remodeler-dependent sequence preference. The atlas alone cannot identify occupancy, independent replication, a trajectory or a mechanical phenotype. Use the same verified DNA and matched controls for those tests.</p>
      <code>Archive SHA-256 · {m.data.archive}</code>
    </details>
  </div>;
}

export default function ChromatinMachineLab(){
  const [m,setModel]=useState<Model|null>(null),[error,setError]=useState("");
  useEffect(()=>{
    const request=new AbortController();
    loadAtlas(request.signal).then(result=>{if(!request.signal.aborted)setModel(result)})
      .catch(ex=>{if(!request.signal.aborted)setError(ex.message||"Unable to read the atlas.")});
    return ()=>request.abort();
  },[]);
  if(!m)return <section className="lab-body"><h1>Chromatin Machine Lab</h1>
    <p role="status">{error||"Reading protected dyad tracks…"}</p>
    {error&&<button className="action" onClick={()=>window.location.reload()}>Reload</button>}
  </section>;
  return <Workspace m={m}/>;
}
