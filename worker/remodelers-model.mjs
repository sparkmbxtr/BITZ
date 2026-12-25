// The display and CSV share the same 1-based calls and pair selection.
export function dyadModel(data) {
  const {tracks:T, lengths} = data;
  const catalog = [];
  function track(i, name, set, condition, mock = null, pairing = "unpaired") {
    // Use the 28 condition indices. Raw track indices include controls and exceed 31.
    // Ct is the enzyme series. All six Ct samples use Drosophila histones on yeast DNA.
    const histone=set==="Ct"?"dm":set==="scz"?"sc":set;
    const histoneName={dm:"Drosophila",sc:"Yeast",hs:"Human"}[histone];
    catalog.push({i,name,set,histone,histoneName,condition,mock,pairing,bit:1<<catalog.length});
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
  // Scan the underlying calls, never the atlas shortlist or the rows near the viewing centre.
  // All within-track spacings in this archive exceed twice the largest supported span (10 bp).
  function mapRows(rows,filter) {
    if(filter==="near"||filter==="far")return rows.filter(t=>t.mock!==null);
    return rows.filter(t=>!filter||t.pairing===filter);
  }
  function summarize(k,events,i,j,centre) {
    let mask=0,lo=null,hi=null,paired=0,close=0,types=0;
    for(let b=i;b<j;b++){
      const e=events[b];
      mask|=e.bit;
      types|=e.type;
      if(e.gap===null)continue;
      paired++;if(e.gap<=5)close++;
      if(lo===null||e.gap<lo)lo=e.gap;
      if(hi===null||e.gap>hi)hi=e.gap;
    }
    const start=events[i].d,end=events[j-1].d;
    return {c:k,p:centre??events[Math.floor((i+j-1)/2)].d,start,end,span:end-start,
      n:j-i,mask,types,lo,hi,paired,close};
  }
  function scan(rows,filter,mode,limit,ctResults=null,includeShared=false){
    if(!Number.isInteger(limit)||limit<0||limit>10)throw Error("Choose a dyad span between 0 and 10 bp.");
    const withGaps=filter==="near"||filter==="far";
    const scope=mapRows(rows,filter).filter(t=>!withGaps||includeShared||t.pairing!=="shared"),hits=[];
    if(!scope.length)return {scope,hits};
    const types=[...new Set(scope.map(t=>t.name))],allTypes=(1<<types.length)-1;
    const typeOf=t=>1<<types.indexOf(t.name);
    // The Ct screen has its own fixed anchor, six-track option and four-pair mock predicate.
    if(ctResults!==null){
      for(const row of ctResults){
        const events=row.six.slice(0,scope.length).map(t=>({bit:t.bit,d:t.d,type:1,gap:t.delta===null?null:Math.abs(t.delta)})).sort((a,b)=>a.d-b.d);
        hits.push(summarize(row.c,events,0,events.length,row.p));
      }
      return {scope,hits};
    }
    for(const k of Object.keys(lengths)){
      const events=[];
      for(const t of scope){
        const mock=t.mock===null||(!includeShared&&t.pairing==="shared")?[]:T[t.mock].coords[k]||[],type=typeOf(t);
        const ds=T[t.i].coords[k]||[];
        for(let i=0;i<ds.length;i++){
          const d=ds[i],m=nearest(mock,d),gap=m===null?null:Math.abs(m-d);
          if(i&&d-ds[i-1]<=2*limit)throw Error("The scan requires separated calls within each track.");
          if((filter==="near"||filter==="far")&&(gap===null||(gap<=5)!==(filter==="near")))continue;
          events.push({d,bit:t.bit,type,gap});
        }
      }
      events.sort((a,b)=>a.d-b.d);
      // Retain every maximal window with a bounded FULL span. No transitive chaining.
      // Windows can overlap. An identical subset at the same right edge is counted only once.
      let j=0,previousEnd=-1;
      for(let i=0;i<events.length;){
        const left=events[i].d;
        while(j<events.length&&events[j].d-left<=limit)j++;
        if(j>previousEnd){
          previousEnd=j;
          const min=mode==="all"?scope.length:mode==="overlap"?Math.min(2,scope.length):1;
          if(j-i>=min){
            const h=summarize(k,events,i,j);
            if(mode!=="each"||h.types===allTypes)hits.push(h);
          }
        }
        do{i++;}while(i<events.length && events[i].d===left);
      }
    }
    return {scope,hits};
  }
  // Each dyad contributes at most two contiguous runs in its assigned control.
  // Count runs before paging so a chromosome does not allocate millions of pairs.
  function windowPairs(rows,c,view,options,aligned=null){
    const {min,max,side,nearestOnly,shared}=options;
    const runs=[];
    let total=0,dyads=0;
    const valid=Number.isInteger(min)&&Number.isInteger(max)&&min>=0&&min<=max&&max<=view.w;
    const scope=rows.filter(t=>t.pairing==="matched"||(shared&&t.pairing==="shared"));
    const masks=new Map();
    if(aligned)for(const h of aligned){
      if(h.end<view.start||h.start>view.end||h.n<2)continue;
      for(let d=Math.max(view.start,h.start);d<=Math.min(view.end,h.end);d++)
        masks.set(d,(masks.get(d)||0)|h.mask);
    }
    // Rank coordinates by distinct condition tracks within a fixed radius.
    // Count each track once even when it supplies several calls in the band.
    function support(events,radius,centre){
      events.sort((a,b)=>a[0]-b[0]);
      const values=[],counts=new Map(),active=new Map();
      let left=0,right=0;
      for(const [x] of events){
        if(counts.has(x))continue;
        while(right<events.length&&events[right][0]<=x+radius){
          const id=events[right++][1];
          active.set(id,(active.get(id)||0)+1);
        }
        while(left<events.length&&events[left][0]<x-radius){
          const id=events[left++][1],n=active.get(id);
          if(n===1)active.delete(id);else active.set(id,n-1);
        }
        values.push(x);counts.set(x,active.size);
      }
      values.sort((a,b)=>counts.get(b)-counts.get(a)||Math.abs(a-centre)-Math.abs(b-centre)||a-b);
      return {values,counts};
    }
    // Decide the dyad and one observation per condition before inspecting
    // controls. Unpaired, disabled and out-of-range controls cannot change it.
    if(options.anchor){
      const {centre,dyad,mock,dyadTol,mockTol}=options.anchor;
      const positions=[];
      for(const t of rows){
        const active=T[t.i].coords[c]||[];
        for(let j=lower(active,view.start);j<active.length&&active[j]<=view.end;j++){
          const x=active[j];
          if(!aligned||(masks.get(x)&t.bit))positions.push([x,t.i]);
        }
      }
      const ds=support(positions,dyadTol,centre);
      const d=dyad??(ds.counts.has(centre)?centre:ds.values[0]??null);
      const supporting=new Map();
      for(const [x,id] of positions){
        if(d===null||Math.abs(x-d)>dyadTol)continue;
        if(!supporting.has(id)||Math.abs(x-d)<Math.abs(supporting.get(id)-d))supporting.set(id,x);
      }
      const observations=[],mocks=[];
      for(const t of rows){
        if(!supporting.has(t.i))continue;
        const x=supporting.get(t.i),row=pair(t,c,x),choices=[];
        if(valid&&scope.includes(t)&&row.m!==null){
          const a=row.control,end=Math.min(view.end,x+max);
          for(let j=lower(a,Math.max(view.start,x-max));j<a.length&&a[j]<=end;j++){
            const delta=a[j]-x,gap=Math.abs(delta);
            if(gap<min||(side==="left"&&delta>=0)||(side==="right"&&delta<=0))continue;
            if(nearestOnly&&gap!==Math.abs(row.delta))continue;
            choices.push(a[j]);mocks.push([a[j],t.i]);
          }
        }
        observations.push({...row,closest:row.m,choices});
      }
      const ms=support(mocks,mockTol,d);
      const m=mock??ms.values[0]??null;
      for(const row of observations){
        const candidate=nearest(row.choices,m);
        row.m=candidate!==null&&Math.abs(candidate-m)<=mockTol?candidate:null;
        row.delta=row.m===null?null:row.m-row.d;
        row.pairKey=row.i+"_"+row.d;
        row.mockState=row.mock===null?"Unassigned":!scope.some(t=>t.i===row.i)?"Shared control off":
          row.m!==null?"In tolerance":row.choices.length?"Outside mock tolerance":"No qualifying mock";
      }
      const matched=observations.filter(r=>r.m!==null);
      const reference={ds,ms,d,m,dyadTol,mockTol,support:observations.length,
        conditions:matched.length,controls:new Set(matched.map(r=>r.mock)).size};
      return {valid,scope,total:observations.length,dyads:observations.length,reference,
        page:(offset,size)=>observations.slice(offset,offset+size)};
    }
    if(valid)for(const t of scope){
      const active=T[t.i].coords[c]||[],control=T[t.mock].coords[c]||[];
      if(!control.length)continue;
      for(let j=lower(active,view.start);j<active.length&&active[j]<=view.end;j++){
        const d=active[j];
        if(aligned&&!(masks.get(d)&t.bit))continue;
        const closest=nearest(control,d),gap=Math.abs(closest-d);
        if(nearestOnly&&(gap<min||gap>max))continue;
        const lo=nearestOnly?gap:min,hi=nearestOnly?gap:max;
        const before=total;
        function add(left,right){
          const a=lower(control,Math.max(left,view.start));
          const b=lower(control,Math.min(right,view.end)+1);
          if(b<=a)return;
          runs.push({t,active,control,d,closest,a,b,offset:total});
          total+=b-a;
        }
        // A zero gap belongs to Either only, and appears exactly once.
        if(side!=="right")add(d-hi,d-Math.max(1,lo));
        if(side!=="left")add(d+Math.max(side==="right"?1:0,lo),d+hi);
        if(total!==before)dyads++;
      }
    }
    // Keep comparisons at the same coordinate together across conditions.
    runs.sort((a,b)=>a.d-b.d);
    let next=0;
    for(const run of runs){run.offset=next;next+=run.b-run.a;}
    function page(offset,size){
      const found=[];
      for(const r of runs){
        if(r.offset>=offset+size)break;
        if(r.offset+r.b-r.a<=offset)continue;
        const first=r.a+Math.max(0,offset-r.offset);
        const last=Math.min(r.b,r.a+offset+size-r.offset);
        for(let i=first;i<last;i++){
          const m=r.control[i];
          found.push({...r.t,active:r.active,control:r.control,d:r.d,m,delta:m-r.d,closest:r.closest,
            pairKey:r.t.i+"_"+r.d+"_"+m});
        }
      }
      return found;
    }
    return {valid,scope,total:next,dyads,page};
  }
  // MT screening starts with agreement, before looking at controls. A condition
  // with a competing mock must never disappear just to improve the gap score.
  function mtScan(rows,mode,limit,shared,mt){
    const scope=rows.filter(t=>t.pairing==="matched"||(shared&&t.pairing==="shared"));
    const {min,max,target,order,side,nearestOnly,fit,isolated}=mt;
    if(![min,max,target].every(Number.isInteger)||min<0||max<min||max>10000||
        (order==="target"&&(target<min||target>max)))return {scope,hits:[],invalid:true};
    const {hits:windows}=scan(scope,"",mode,limit,null,shared);
    const hits=[];
    for(const h of windows){
      const start=h.p-750,end=h.p+749,complete=start>=1&&end<=lengths[h.c];
      const inside=x=>complete&&x-73>=start&&x+73<=end;
      const count=a=>lower(a,end+1)-lower(a,start);
      const pairs=[];
      for(const t of scope){
        if(!(h.mask&t.bit))continue;
        const {active,control,d,m:closest}=pair(t,h.c,h.p);
        if(closest===null)break;
        const otherDyads=count(active)-1, localMocks=count(control);
        const choices=[];
        for(let i=lower(control,d-max);i<control.length&&control[i]<=d+max;i++){
          const m=control[i],delta=m-d,gap=Math.abs(delta);
          if(gap<min||(side==="left"&&delta>=0)||(side==="right"&&delta<=0))continue;
          if(nearestOnly&&gap!==Math.abs(closest-d))continue;
          const fits=inside(d)&&inside(m);
          const otherMocks=localMocks-Number(m>=start&&m<=end);
          if((fit&&!fits)||(isolated&&(!fits||otherDyads||otherMocks)))continue;
          const error=order==="target"?Math.abs(gap-target):-gap;
          choices.push({m,delta,gap,fits,otherMocks,error});
        }
        if(!choices.length)break;
        choices.sort((a,b)=>a.error-b.error||a.m-b.m);
        pairs.push({i:t.i,control:t.mock,d,closest,otherDyads,choices});
      }
      if(pairs.length!==h.n)continue;
      const winners=pairs.map(r=>r.choices[0]);
      const gaps=winners.map(w=>w.gap);
      h.lo=Math.min(...gaps);h.hi=Math.max(...gaps);
      h.mt={pairs,complete,controls:new Set(pairs.map(r=>r.control)).size,
        closer:pairs.filter(r=>Math.abs(r.closest-r.d)<r.choices[0].gap).length,
        fits:winners.every(w=>w.fits),
        extra:pairs.filter(r=>r.otherDyads||r.choices[0].otherMocks).length,
        worst:Math.max(...winners.map(w=>w.error))};
      hits.push(h);
    }
    return {scope,hits};
  }
  function rankHits(hits,criterion,distinct=false) {
    const order=new Map(Object.keys(lengths).map((k,i)=>[k,i]));
    // Coverage is primary. A gap of zero is a measured value. Missing comparisons stay missing.
    function quality(a,b){
      if(a.n!==b.n)return b.n-a.n;
      if(a.mt&&b.mt)return a.mt.worst-b.mt.worst||a.span-b.span;
      if(criterion!=="span"){
        if(a.paired!==b.paired)return b.paired-a.paired;
        const gap=criterion==="far"?b.lo-a.lo:a.hi-b.hi;
        if(gap)return gap;
      }
      return a.span-b.span;
    }
    hits.sort((a,b)=>quality(a,b)||order.get(a.c)-order.get(b.c)||a.p-b.p||a.start-b.start);
    // A dense cluster may yield several maximal windows, even with the same median.
    // Keep the best-ranked interval first. Never merge by transitive proximity.
    if(distinct){
      const covered=new Map();
      hits=hits.filter(h=>{
        if(!covered.has(h.c))covered.set(h.c,new Set());
        const taken=covered.get(h.c);
        for(let d=h.start;d<=h.end;d++)if(taken.has(d))return false;
        for(let d=h.start;d<=h.end;d++)taken.add(d);
        return true;
      });
    }
    let r=0;
    hits.forEach((v,i)=>{
      if(!i||quality(hits[i-1],v))r=i+1;
      v.rank=r;v.index=i;v.tier=r<=Math.ceil(hits.length/10)?1:r<=Math.ceil(hits.length/2)?2:3;
    });
    return hits;
  }
  function leaders(span,distinct=true,histone="",options={}){
    const {selection=catalog,filter="",mode="overlap",rank="span",shared=false,ctSubset=null}=options;
    const scope=selection.filter(t=>!histone||t.histone===histone);
    return [...new Set(scope.map(t=>t.name))].map(enzyme=>{
      const group=scope.filter(t=>t.name===enzyme);
      const {scope:rows,hits}=options.mt?mtScan(group,mode,span,shared,options.mt):scan(group,filter,mode,span,mode==="ct"?ctSubset:null,shared);
      const ranked=rankHits(hits.filter(h=>rank==="span"||h.paired),rank,distinct);
      return {enzyme,rows,best:ranked.filter(h=>h.rank===1)};
    });
  }
  // Check the active selection independently, scanning from the right and assigning
  // ranks by score buckets. Never reuse the forward scan's event or rank objects.
  function reverseScan(selected,{filter,shared,mode,span,keep}){
    const gapFilter=filter==="near"||filter==="far";
    const rows=selected.filter(t=>!filter||(gapFilter?t.mock!==null&&(shared||t.pairing==="matched"):t.pairing===filter));
    const types=new Set(rows.map(t=>t.name)),out=[];
    for(const c of Object.keys(lengths)){
      const events=[];
      for(const row of rows){
        const ms=row.mock!==null&&(shared||row.pairing==="matched")?T[row.mock].coords[c]||[]:[];
        let k=0;
        for(const d of T[row.i].coords[c]||[]){
          while(k+1<ms.length&&2*d>ms[k]+ms[k+1])k++;
          const g=ms.length?Math.abs(ms[k]-d):null;
          if(gapFilter&&(g===null||(g<=5)!==(filter==="near")))continue;
          events.push({row,d,g});
        }
      }
      events.sort((a,b)=>a.d-b.d);
      for(let j=events.length-1;j>=0;){
        const end=events[j].d;
        let i=j;
        while(i>0&&end-events[i-1].d<=span)i--;
        const start=events[i].d,n=j-i+1;
        const full=mode==="all"||mode==="ct";
        if((!events[j+1]||events[j+1].d-start>span)&&
           (!full||n===rows.length)&&(mode!=="overlap"||n>=Math.min(2,rows.length))){
          const block=events.slice(i,j+1);
          const gaps=block.flatMap(t=>t.g===null?[]:[t.g]);
          const lo=gaps.length?Math.min(...gaps):null,hi=gaps.length?Math.max(...gaps):null;
          const allTypes=mode!=="each"||new Set(block.map(t=>t.row.name)).size===types.size;
          const pass=mode!=="ct"||!keep||(keep==="far"?gaps.length===4&&lo>5:lo!==null&&lo<=5);
          if(allTypes&&pass){
            const p=mode==="ct"?block.filter(t=>t.row.i<4)[1].d:events[(i+j)>>1].d;
            out.push({c,start,end,p,n,span:end-start,mask:block.reduce((m,t)=>m|t.row.bit,0),lo,hi,paired:gaps.length});
          }
        }
        do{j--}while(j>=0&&events[j].d===end);
      }
    }
    // Preserve chromosome order and use increasing starts within each chromosome.
    const order=Object.keys(lengths);
    return out.sort((x,y)=>order.indexOf(x.c)-order.indexOf(y.c)||x.p-y.p||x.start-y.start);
  }
  function checkOrder(out,ranked,metric,distinct){
    const bins=new Map(),used=new Map();
    for(const h of out){
      if(metric!=="span"&&!h.paired)continue;
      const score=[-h.n,metric==="span"?0:-h.paired,metric==="far"?-h.lo:metric==="near"?h.hi:0,h.span];
      const key=score.join("/");
      if(!bins.has(key))bins.set(key,{score,values:[]});
      bins.get(key).values.push(h);
    }
    let count=0;
    for(const {values} of [...bins.values()].sort(({score:a},{score:b})=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]||a[3]-b[3])){
      const expected=count+1;
      for(const v of values){
        if(distinct){
          if(!used.has(v.c))used.set(v.c,new Set());
          const taken=used.get(v.c);
          // Both endpoints are inclusive. Check containment in either direction.
          let skip=false;
          for(let d=v.end;d>=v.start;d--)if(taken.has(d)){skip=true;break;}
          if(skip)continue;
          for(let d=v.end;d>=v.start;d--)taken.add(d);
        }
        const h=ranked[count++];
        if(!h||h.rank!==expected||Object.keys(v).some(k=>v[k]!==h[k]))return false;
      }
    }
    return count===ranked.length;
  }
  // Atlas IDs describe fixed bases. Do not copy a rank from a nearby, shifted centre.
  function atlasOrder(loci,hits){
    const anchors=new Map(loci.map(l=>[l.c+"_"+l.p,l]));
    const ranked=new Map();
    for(const h of hits){
      const l=anchors.get(h.c+"_"+h.p);
      if(l&&!ranked.has(l.id))ranked.set(l.id,h);
    }
    const other=loci.filter(l=>!ranked.has(l.id));
    const covering=new Map();
    if(other.length){
      const unresolved=new Map(other.map(l=>[l.c+"_"+l.p,l.id]));
      for(const h of hits){
        for(let d=h.start;d<=h.end;d++){
          const id=unresolved.get(h.c+"_"+d);
          if(id&&!covering.has(id))covering.set(id,h);
        }
      }
    }
    return {ranked,other,covering};
  }
  function annotation(l){
    const records=data.genes[l.c]||[],p=l.p;
    const names=radius=>records.filter(g=>g[0]<=p+radius&&g[1]>=p-radius).map(g=>g[4]||g[3]);
    const inside=names(0),around=names(73);
    const origin=l.span===null?"Chd1 reference · yeast histones":"CtINO80ΔN candidate · Drosophila histones";
    if(inside.length)return origin+". The atlas centre lies in "+inside.join(" / ")+".";
    return origin+". Intergenic means the centre lies outside the annotated gene intervals. "+
      (around.length?"The inferred 147 bp window overlaps "+around.join(" and ")+".":"The inferred 147 bp window overlaps no listed gene.");
  }
  return {catalog,lower,nearest,pair,bounds,scan,windowPairs,mtScan,rankHits,leaders,reverseScan,checkOrder,atlasOrder,annotation};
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
