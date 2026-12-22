import { dyadModel, readReference } from "../remodelers-model.mjs";

export type Locus = { id:string; c:string; p:number; span:number|null; name:string; page:number };
export type Gene = [number,number,string,string,string];
export type Atlas = {
  v:number; archive:string; loci:Locus[]; genes:Record<string,Gene[]>; lengths:Record<string,number>;
  tracks:{path:string; coords:Record<string,number[]>}[]
};
export type Row = {
  i:number; name:string; set:string; histone:string; histoneName:string; condition:string;
  pairing:"matched"|"shared"|"unpaired"; mock:number|null;
  d:number|null; m:number|null; delta:number|null
};
export type Reader = (chr:string, first:number, last:number)=>string;
export const fmt=(n:number|null)=>n==null?"—":n.toLocaleString("en-US");
export const sign=(n:number|null)=>n==null?"—":(n<0?"−":n>0?"+":"")+fmt(Math.abs(n));
export const coord=(l:Locus)=>"chr"+l.c+" · "+fmt(l.p);
export const interval=(l:Locus)=>"chr"+l.c+" "+fmt(l.p-750)+"–"+fmt(l.p+749);
export const lineName=(r:Row)=>r.name+" · "+(r.set==="Ct"?"Drosophila":r.set)+" · "+r.condition;
export const control=(r:Row)=>r.pairing==="matched"?"4 h filename match":r.pairing==="shared"?"Shared "+r.set+" mock · provisional":"No assigned mock";
export const extent=(ns:(number|null)[])=>ns.length && ns.every((n):n is number=>n!==null)?Math.max(...ns)-Math.min(...ns):null;
export function overlap(genes:Gene[],d:number|null,radius:number) {
  return d===null?[]:genes.filter(([a,b])=>a<=d+radius&&b>=d-radius);
}
export function gc(dna:string){return dna.length?((dna.match(/[GC]/g)||[]).length*100/dna.length).toFixed(1)+"%":"—"}
export const motifs={KpnI:"GGTACC",EcoRI:"GAATTC",BamHI:"GGATCC",HindIII:"AAGCTT",XhoI:"CTCGAG",NotI:"GCGGCCGC",EcoRV:"GATATC"};
export function sites(dna:string){
  return Object.entries(motifs).map(([enzyme,motif])=>{
    const starts:number[]=[];
    for(let i=dna.indexOf(motif);i>=0;i=dna.indexOf(motif,i+1)) starts.push(i+1);
    return {enzyme,motif,starts};
  });
}
export function describe(l:Locus,rows:Row[]) {
  const ct=rows.filter(t=>t.set==="Ct"),four=ct.filter(t=>t.pairing==="matched");
  const yeast=rows.filter(t=>t.set==="sc" && (t.name==="Chd1"||t.name==="Isw2"));
  const chd=yeast.filter(t=>t.name==="Chd1");
  const gaps=four.map(t=>t.delta===null?null:Math.abs(t.delta));
  const defined=gaps.filter((x):x is number=>x!=null);
  const radius=yeast.length===4 && yeast.every(t=>t.d!==null)?Math.max(...yeast.map(t=>Math.abs(t.d!-l.p))):null;
  return {l,rows,four,ct,yeast,chd,radius,span4:extent(four.map(t=>t.d)),span6:extent(ct.map(t=>t.d)),
    centre6:ct.length===6&&ct.every(t=>t.d!==null)?ct.map(t=>t.d!).sort((a,b)=>a-b)[2]:null,
    maxGap:defined.length===4?Math.max(...defined):null,
    chdSpan:extent(chd.map(t=>t.d)),minGap:defined.length===4?Math.min(...defined):null,
    near:defined.filter(g=>g<=5).length,paired:defined.length};
}
export type Evidence = ReturnType<typeof describe>;
export function screen(all:Evidence[],tol:number,include8:boolean) {
  return all.filter(({l,span4,span6})=>{
    const s=include8?span6:span4;
    return l.span!==null && s!==null && s<=tol;
  });
}
// Full-coverage Ct screen. Use competition ranks and keep incomplete mock sets unscored.
export function ctRanks(list:Evidence[],six:boolean){
  const span=(r:Evidence)=>(six?r.span6:r.span4)!;
  const ranks=new Map(list.map(r=>[r,[0,0,0]]));
  const keys=[()=>0,(r:Evidence)=>-r.minGap!,(r:Evidence)=>r.maxGap!];
  keys.forEach((value,k)=>{
    const rows=list.filter(r=>!k||r.paired===4);
    rows.sort((a,b)=>value(a)-value(b)||span(a)-span(b));
    let rank=0;
    rows.forEach((r,i)=>{
      if(!i||value(rows[i-1])!==value(r)||span(rows[i-1])!==span(r))rank=i+1;
      ranks.get(r)![k]=rank;
    });
  });
  return ranks;
}
export function model(data:Atlas){
  if(data.v!==1||data.tracks.length!==36||!data.loci.length)throw Error("Unsupported track inventory");
  const {catalog,pair,scan,rankHits,annotation,atlasOrder}=dyadModel(data);
  function rankedGroup(ids:number[],cut:number){
    const rows=catalog.filter(t=>ids.includes(t.i));
    const hits=rankHits(scan(rows,"","overlap",cut).hits,"span",true);
    const {ranked,covering}=atlasOrder(data.loci,hits);
    return {total:hits.length,covering:covering as Map<string,{rank:number;p:number}>,ranked:ranked as Map<string,{rank:number;n:number;span:number}>};
  }
  const all=data.loci.map(l=>describe(l,catalog.map((t:Row)=>pair(t,l.c,l.p))));
  const controlIds=new Set(catalog.map((t:Row)=>t.mock).filter((i:number|null)=>i!==null));
  const active=new Set(catalog.map((t:Row)=>t.i));
  const unassigned=data.tracks.filter((_,i)=>!active.has(i)&&!controlIds.has(i));
  // Derive the comparison examples from the protected source.
  const reference=all.find(e=>e.l.span===null);
  const recurrent=screen(all,5,true).filter(e=>e.minGap!==null);
  const separated=recurrent.find(e=>e.near===0);
  const close=recurrent.find(e=>e.near>0);
  const shared=screen(all,5,false).find(e=>e.radius!==null&&e.radius<=10);
  const examples=[...new Set([reference,separated,close,shared].filter((e):e is Evidence=>!!e))];
  const count=data.tracks.reduce((n,t)=>n+Object.values(t.coords).reduce((a,c)=>a+c.length,0),0);
  return {data,all,rankedGroup,annotation,examples,reference,separated,close,shared,count,unassigned,conditions:catalog.length};
}
export type Model=ReturnType<typeof model>;
async function bytes(kind:string,signal:AbortSignal){
  const res=await fetch("/api/remodeler-"+kind,{signal,cache:"no-store"});
  if(!res.ok)throw Error(res.status===401?"Session expired. Reload to sign in again.":"Could not read the protected "+kind+" file.");
  return new Uint8Array(await res.arrayBuffer());
}
export async function loadAtlas(signal:AbortSignal){
  const raw=await bytes("dyads",signal);
  const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"));
  return model(await new Response(stream).json());
}
export async function referenceDNA(data:Atlas,signal:AbortSignal):Promise<Reader>{
  return readReference(await bytes("reference",signal),data.lengths);
}
export function download(name:string,content:string,type="text/plain"){
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([content],{type:type+";charset=utf-8"}));
  link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
}
export function exportRows(m:Model,e:Evidence,rows:Row[]){
  const header=["locus","sacCer3_chr","centre_1based","remodeler","label","condition","mock_evidence","active_dyad","mock_dyad","mock_minus_active_bp","active_minus_centre_bp","active_file","mock_file","histones"];
  const cells=rows.map(t=>[e.l.id,"chr"+e.l.c,e.l.p,t.name,t.set,t.condition,control(t),t.d,t.m,t.delta,t.d===null?null:t.d-e.l.p,m.data.tracks[t.i].path,t.mock===null?"":m.data.tracks[t.mock].path,t.histoneName]);
  download("SPARK_"+e.l.id+"_dyads.csv","\uFEFF"+[header,...cells].map(r=>r.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\r\n"),"text/csv");
}
