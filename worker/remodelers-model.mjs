// The display and CSV share the same 1-based calls and pair selection.
export function dyadModel(data) {
  const {tracks:T, lengths} = data;
  const catalog = [];
  function track(i, name, set, condition, mock = null, pairing = "unpaired") {
    catalog.push({i,name,set,condition,mock,pairing});
  }
  ["Low · 50 nM","Low · 100 nM","High · 50 nM","High · 100 nM"].forEach((condition,i)=>
    track(i,"CtINO80ΔN","Ct",condition+" · 4 h",i+6,"matched"));
  [4,5].forEach(i=>track(i,"CtINO80ΔN","Ct",(i===4?"50":"100")+" nM · 8 h"));
  for (const [name,sc,hs] of [["Chd1",24,13],["Isw1a",26,15],["Isw1b",28,17],["Isw2",30,19],["ScINO80",35,22]]) {
    for (const [tag,i,m] of [["sc",sc,31],["hs",hs,20]]) {
      track(i,name,tag,"U",m,"shared");
      track(i-1,name,tag,"3 h",m,"shared");
    }
  }
  track(32,"RSC","sc","U",31,"shared");
  track(33,"RSC","scz","3 h");
  for (const r of catalog) {
    const file = T[r.i].path.split("/").pop().toLowerCase();
    const prefix = r.set==="Ct" ? (r.i<4?"ct_dn_":"ctdn_") : r.name.toLowerCase()+"_"+r.set+"_";
    if (!file.startsWith(prefix)) throw new Error("Unrecognised track order");
    if (r.mock!==null) {
      const expected = r.set==="Ct" ? file.replace("ct_dn_","mock_") : "mock_"+r.set+"_lowad_";
      if (!T[r.mock].path.split("/").pop().toLowerCase().startsWith(expected)) throw new Error("Unexpected control");
    }
  }
  function lower(a,v) {
    let i=0, j=a.length;
    while (i<j) {const k=(i+j)>>>1; if (a[k]<v) i=k+1; else j=k;}
    return i;
  }
  function nearest(a,p) {
    if (!a.length || p===null) return null;
    const i=lower(a,p);
    if (!i) return a[0];
    return i===a.length || p-a[i-1]<=a[i]-p ? a[i-1] : a[i];
  }
  function pair(r,c,p) {
    const active=T[r.i].coords[c]||[], control=r.mock===null?[]:T[r.mock].coords[c]||[];
    const d=nearest(active,p), m=nearest(control,d);
    return {...r,active,control,d,m,delta:m===null?null:m-d};
  }
  function bounds(c,p,width) {
    const n=lengths[c], w=Math.min(width||n,n), start=Math.max(1,Math.min(p-Math.floor(w/2),n-w+1));
    return {start,end:start+w-1,w};
  }
  return {catalog,lower,nearest,pair,bounds};
}

// Decode the pinned UCSC sacCer3.2bit file. Its index contains 17 chromosomes with no N blocks.
export function readReference(bytes,lengths) {
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u=i=>view.getUint32(i,true);
  if(u(0)!==0x1a412743||u(4)!==0||u(8)!==Object.keys(lengths).length)throw new Error("Wrong reference");
  const starts={};
  let pos=16;
  for(let i=0;i<u(8);i++) {
    const n=bytes[pos++], chr=new TextDecoder().decode(bytes.slice(pos,pos+n)).slice(3);
    const c=chr==="M"?"Mito":chr;
    pos+=n;
    const record=u(pos);pos+=4;
    if(u(record)!==lengths[c]||u(record+4)!==0) throw new Error("Reference mismatch");
    starts[c]=record+16+8*u(record+8);
  }
  return (c,a,b)=>{
    if(a<1 || b>lengths[c] || b<a)return "";
    let dna="";
    for(let i=a-1;i<b;i++)dna+="TCAG"[(bytes[starts[c]+(i>>2)]>>(6-2*(i%4)))&3];
    return dna;
  };
}
