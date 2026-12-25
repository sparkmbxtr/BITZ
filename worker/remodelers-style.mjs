export const EXPLORER_CSS = String.raw`
:root{--border:#425a65;--text:#f2f7fa;--panel:#1a3945;--muted:#a3b6c1;--cyan:#69e0ca;--ink:#132e40;--green:#00695d;--amber:#a3400b;--grid:#d6e1e4;--soft:#536d7c;--paper:#fbfcfd}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{background:#101b25;color:var(--text);font:14px/1.35 Inter,Segoe UI,Arial,sans-serif;font-variant-numeric:tabular-nums}
button,select,input{font:inherit;color:inherit;min-width:0}
button,select,input:not([type=checkbox]){background:white;border:1px solid #beced3;border-radius:6px;min-height:32px;padding:5px 10px}
button,select,input[type=checkbox]{cursor:pointer}
button:disabled{opacity:.5;cursor:default}
button:not(:disabled):hover{background:#e2f4f1;color:#15454a}
button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible,[tabindex]:focus-visible{outline:2px solid #4086cd;outline-offset:1px}
body .header-actions button{background:transparent;color:inherit;border-color:var(--border);font:13px monospace}
.desk{min-height:0;overflow:auto;overscroll-behavior:contain;border-radius:10px;background:var(--paper);color:var(--ink);scrollbar-color:#97afb8 #f1f5f7;scrollbar-width:thin}
#load,.empty{padding:24px}
.tools,.below{padding:14px 20px}
.tools{background:linear-gradient(112deg,#eef8f7, #f8fafc 52%);border-bottom:1px solid #bed3d9}
.row,.chooser,.chips,.quick,.steps,.seg,.legend,.where,#search{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.tools .row,#search{align-items:flex-end}
.tools .row{gap:9px 16px}
#search{gap:5px}
label,.hist>span{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;letter-spacing:.01em;color:var(--soft)}
input:not([type=checkbox]),select,.seg button,.quick button,.steps button{color:var(--ink);font-size:13px;font-weight:500;letter-spacing:0}
input[type=checkbox]{accent-color:var(--green);width:15px;height:15px;flex-shrink:0;margin:0}
#query{width:205px}
#chrom{min-width:100px}
.grow{flex:1;min-width:185px}
#locus,#targets{width:100%;text-overflow:ellipsis}
#locusNote{font-size:12px;line-height:1.5;color:#3b5f6b;margin:3px 0}
#firstRank{background:#e1f4ef;border-color:#76b9ad;color:#09594e}
#locusTitle{overflow-wrap:anywhere}
#error{color:var(--amber)}
.where{margin:13px 0 0;justify-content:space-between}
.where strong{font-size:19px;letter-spacing:-.03em}
#extents,#counts,footer{font-size:12px;color:var(--soft)}
#overview{margin:3px 0 6px;cursor:crosshair}
svg{display:block;overflow:hidden}
.bar{fill:#c0d0d6;rx:3}
.candidate{fill:#207dbe}
.extended{fill:#829fae}
.region{fill:#e58c40;opacity:.5;rx:2}
.focus{fill:#994014}
.steps,.seg,.hist,.quick{gap:4px}.steps{flex-wrap:nowrap}
.hist{display:grid}
button[aria-pressed=true]:not(.track):not(.fullscreen-toggle),#search button,#close{color:#fff;background:#075e59;border-color:#075e59}
#counts{margin-left:auto;align-self:center;font-weight:600;color:#174e59}
.chooser{justify-content:space-between;margin-top:12px}
.chips{gap:5px}
.chips button,#choose,#pairs button{font-size:12px;min-height:28px;font-weight:600}
.chips button{border-radius:16px}
#pairs{background:#fff;margin-top:10px;border:1px solid var(--grid);padding:10px;border-radius:7px}
#choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(218px,1fr));gap:4px;margin-top:10px}
#choices label{display:flex;flex-direction:row;align-items:center;gap:8px;padding:6px;background:#f4f8fa;color:var(--ink);cursor:pointer}
#choices small{display:block;color:var(--soft);font-size:11px;font-weight:400}
.chart{background:#fff;--cols:clamp(235px,21vw,290px) minmax(0,1fr) 108px 108px 80px}
.frozen{position:sticky;top:0;background:#fff;z-index:2;box-shadow:0 2px 3px #294f6012}
.legend{padding:8px 20px;gap:7px 20px;color:var(--soft);font-size:12px}
.legend span:first-child,.teal{color:var(--green)}
.orange{color:var(--amber)}
.legend b{margin-left:auto;color:var(--ink)}
.legend i{display:inline-block;width:9px;height:9px;margin-right:6px;background:currentColor;border-radius:50%}
.legend .orange i{border-radius:1px}
.line{display:grid;grid-template-columns:var(--cols);align-items:center;gap:0;min-height:34px;padding:0 20px;border-bottom:1px solid var(--grid)}
.line>span:not(:first-child){white-space:nowrap;text-align:right;font-size:13px;font-family:ui-monospace,Consolas,monospace}
.heading{font-size:13px;font-weight:650;border-top:1px solid var(--grid);background:#f7fafb}
.heading small{font-size:12px;color:var(--soft)}
#axis text{fill:#41596b;font:11px ui-monospace,monospace}
#axis .selected{fill:#006d65;font-weight:bold}
#axis .gene{fill:#fff;font:600 10px Arial,sans-serif}
#axis .genetext{fill:#13568b;font:600 10px Arial,sans-serif}
.forward{fill:#20568b}.reverse{fill:#327db0}
.group{font-size:12px;letter-spacing:.015em;font-weight:650;background:#e8f1f4;color:#345263;padding:5px 20px;border-bottom:1px solid var(--grid)}
.lane:nth-child(even){background:#f9fbfc}
.lane.picked{background:#e7f7f3;box-shadow:inset 4px 0 #08776a}
.lane:hover{background:#f2f6fc}
button.track{background:none;border:none;text-align:left;padding:3px 5px 3px 0;line-height:1.15}
.track b{font-size:13px}
.track em{display:inline-block;margin-left:6px;border:1px solid #c7d7de;border-radius:4px;padding:1px 5px;font:11px monospace;color:#35546b}
.track small{font-size:12px;color:var(--soft);margin-left:3px}
.graph{cursor:crosshair;min-width:0}
.active{fill:#007969}.mock{fill:#b85111}
.rail{fill:#d7e3e7}.edge{stroke:#40948f;stroke-dasharray:3 2}
.core{fill:#cbe9e9;opacity:.55}.hair{fill:#71939a}.bridge{stroke:#7d94a3;stroke-width:1.3}
.ticks{fill:none;stroke-width:1.4;opacity:.58}.ticks.active{stroke:#007969}.ticks.mock{stroke:#c05b17}
.delta{font-weight:bold}.delta.close{color:#963f11;text-decoration:underline;text-decoration-color:#ecac6c;text-underline-offset:3px}
.below{background:#fbfdfe}
.reading{scroll-margin-block:96px 12px}
.reading>.row span,.reading p,.below p{color:var(--soft);font-size:13px}
.reading .row{gap:7px 16px}
.below button{font-size:12px}
.fragments,.guide{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0}
.fragments>div{border:1px solid var(--grid);background:white;border-radius:6px;padding:12px}
.fragments>div:first-child b{color:var(--green)}.fragments>div:last-child b{color:var(--amber)}
code{display:block;overflow-wrap:anywhere;white-space:normal;font-size:11px;color:var(--soft);margin:7px 0}
.bases{font:13px/1.6 ui-monospace,Consolas,monospace;overflow-wrap:anywhere;letter-spacing:.035em;margin-top:6px}
mark{background:#ffe27c;color:#452f03}
.bases strong{background:#e0f6ee}
.sites{display:grid;grid-template-columns:repeat(auto-fit,minmax(122px,1fr));gap:5px;font-size:12px}
.sites div{background:#edf4f7;padding:8px}
details{border-top:1px solid var(--grid);padding:10px 0}
summary{cursor:pointer;font-size:14px;font-weight:600;color:#205464}
details[open] summary{margin-bottom:10px}
.guide p{margin:0;line-height:1.55}
.raw,#inventory>div{display:grid;grid-template-columns:230px minmax(0,1fr) 92px;align-items:center;gap:8px;font-size:12px}
.raw b{text-align:right;color:var(--amber)}
#inventory>div{grid-template-columns:82px 1fr 54px;border-top:1px solid var(--grid)}
footer{margin-top:8px}
.sr-only{position:absolute;height:1px;width:1px;overflow:hidden;clip-path:inset(50%)}

#visualLegend{border:0;padding:0}
#visualLegend summary{list-style:none;margin:0;font-weight:500;cursor:pointer}
#visualLegend summary::-webkit-details-marker{display:none}
#visualLegend strong{display:inline-flex;align-items:center;gap:9px;color:var(--green);font-weight:650;background:#eef8f6;border:1px solid #b9d8d4;border-radius:5px;padding:4px 10px}
#visualLegend strong::after{content:"";width:6px;height:6px;border:solid currentColor;border-width:0 1.6px 1.6px 0;transform:translateY(-2px) rotate(45deg)}
#visualLegend[open] strong::after{transform:translateY(2px) rotate(225deg)}
#visualLegend summary:hover strong,#visualLegend[open] strong{background:#d9eeea}
.frozen:has(#visualLegend[open]){position:static}
.legend-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 26px;margin:0 20px;padding:13px 0 16px;border-top:1px solid var(--grid)}
.legend-list dt{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700}
.legend-list svg{width:28px;height:18px;flex-shrink:0}
.legend-list dd{margin:5px 0 0 36px;font-size:12.5px;line-height:1.45;color:#385463}
.legend-list b{color:#145954;font-weight:650}
#closeLegend{display:none}
@media screen and (max-width:1080px){
 .legend-list{grid-template-columns:repeat(2,minmax(0,1fr));margin:0 12px;gap:13px 20px}
 #closeLegend{display:block;color:var(--green);margin:0 12px 12px auto;font-size:12px}
}
@media screen and (max-width:680px){
 .legend-list{grid-template-columns:minmax(0,1fr)}
 #visualLegend strong{margin-left:auto}
 #visualLegend summary{gap:7px 12px}
 #visualLegend summary b{order:1;flex-basis:100%;margin:0}
}
@media print{
 #visualLegend strong,#closeLegend{display:none}
 .legend-list{gap:8px 14px;margin:0 10px}
 .legend-list dd{font-size:10px}
}
@media(max-width:1100px){
 .tools,.below{padding:10px 12px}.line{padding:0 12px}.group,.legend{padding-inline:12px}
 .chart{--cols:182px minmax(0,1fr) 91px 91px 66px}.track small{font-size:11px}
 .tools .row{gap:7px 10px}.quick button{min-height:26px;padding:3px 8px;font-size:12px}.line>span:not(:first-child){font-size:12px}
 .where strong{font-size:17px}
}
@media(max-width:800px){
 .track small{display:block;margin-left:0}.chart{--cols:124px minmax(0,1fr) 83px 83px 59px}
 .heading small,.quiet{display:none}.legend{gap:6px 12px}
 .chips{gap:3px}.chips button,.seg button{padding:4px 7px}
 .grow{min-width:140px}#query{width:165px}.fragments,.guide{grid-template-columns:1fr}
 .raw{grid-template-columns:155px 1fr 78px}.raw span{overflow-wrap:anywhere}
}
@media(max-width:615px){
 .chart{--cols:108px minmax(0,1fr) 50px}
 .line{padding:3px 7px;grid-template-rows:auto auto}
 .track,.heading>span:first-child{grid-row:1/3;grid-column:1}
 .graph,#axis{grid-row:1;grid-column:2}.line span:nth-child(3),.line span:nth-child(4){grid-row:2;grid-column:2}
 .line span:nth-child(3){justify-self:start}.line span:nth-child(4){justify-self:end}
 .line>span:last-child{grid-row:1/3;grid-column:3}
 .line>span:not(:first-child){font-size:clamp(9px,2.7vw,12px)}
 .track b{font-size:12px}.track small{line-height:1.35}.track em{font-size:10px;padding:1px 3px}
 .tools,.below{padding:10px}.tools .row{gap:6px}
 #chrom{min-width:72px}#query{width:100%}#search{flex:1;flex-wrap:nowrap}#search label{flex:1}
 .grow{flex-basis:100%}.filters label{flex:1}
 .filters select{padding-inline:4px}.steps button{padding:3px 6px}#zoom{width:102px}.tools .filters{justify-content:space-between}
 .where{gap:2px;margin-top:9px}.where strong{font-size:16px}
 .legend,.group{font-size:11px;padding:6px 8px}.legend b{margin-left:0}
 #counts{font-size:11px}body .header-actions{gap:4px}body .header-actions button{font-size:11px;padding:4px 6px;min-height:27px}
 .raw{grid-template-columns:110px 1fr 64px}#axis text{font-size:9px}
}
@media print{
 @page{size:A3 portrait;margin:9mm}
 .desk,body[data-workspace],body[data-workspace]>main{height:auto;overflow:visible;background:#fff;color:#132e40}
 .desk{border-radius:0}.frozen{position:static}.line,.reading,details,.group{break-inside:avoid}
 .tools>.row,.chooser,#pairs,.header-actions,.below button,details:not([open]){display:none!important}
 .lane,.track{min-height:28px}.tool,.line{print-color-adjust:exact}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
 .reading{margin-top:6px}.fragments{gap:8px}.fragments>div{padding:8px}.bases{font-size:11px}
}
:root{--violet:#6535aa;--midrank:#07797b;--lowrank:#839cae}
.tier1{--tier:var(--violet)}.tier2{--tier:var(--midrank)}.tier3{--tier:var(--lowrank)}
.marks{stroke:var(--tier);stroke-width:1.55;fill:none}.marks.tier1{stroke-width:2.9}.marks.tier3{stroke-width:1.2}
.selectedDot{fill:var(--tier);stroke:#fff;stroke-width:1.3}
#overview{margin:4px 0 2px}
#matchTools{border-bottom:1px solid #d5e0e6;padding:3px 0 9px;margin-bottom:9px}
.matchHead,.matchButtons,.hitFoot,.ranktop,.pages,#hitKey,.evidenceRow{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.matchHead{gap:7px 15px}
.matchHead label,.evidenceRow label{flex-direction:row;align-items:center;gap:6px;white-space:nowrap;font-size:12px}
#matchTools select,#matchTools button,.evidenceRow select,.evidenceRow button{font-size:12px;padding:4px 8px;min-height:28px}
.matchCount{min-width:125px;display:grid;line-height:1.25}
#hitNumber{color:var(--violet);font-size:14px}
#hitTotal{font-size:11.5px;color:var(--soft)}
.matchButtons{margin-left:auto;gap:4px}
#matchTools #hitNext,#matchTools #hitPrev{font-size:18px;line-height:1;width:28px;padding:1px}
#matchTools #toggleRank{background:#5b349a;color:white;font-weight:650;border-color:#5b349a;margin-left:4px}
#matchTools #toggleRank:hover{background:#45267e}
.hitFoot,.evidenceRow{justify-content:space-between;font-size:12px;color:#425e70;margin-top:7px;line-height:1.32}
#hitNow{color:#27435a;font-weight:600}
#hitKey{gap:6px 6px;font-size:11.5px}
#hitKey i{display:inline-block;width:4px;background:var(--tier);border-radius:1px;align-self:flex-end;margin-bottom:1px}
#hitKey i:not(:first-child){margin-left:7px}
#hitKey .tier1{height:15px}#hitKey .tier2{height:10px}#hitKey .tier3{height:6px}
.evidenceRow{justify-content:flex-start;gap:6px 14px}
.evidenceRow label{font-size:11.5px}.evidenceRow select{min-height:25px;padding:1px 5px}
#evidenceHelp{margin-left:auto;color:#215965;background:transparent;border:0;text-decoration:underline;text-underline-offset:2px}
#rankBox{background:white;border:1px solid #c9d6e3;border-top:3px solid #8050b5;border-radius:7px;padding:10px 14px;margin-top:9px}
#rankRule{font-size:12px;color:#455f72;line-height:1.45;margin:7px 0 9px}
.ranktop b{margin-right:auto;font-size:15px}
.tableWrap{max-width:100%;overflow-x:auto}
.tableWrap table{width:100%;border-collapse:collapse;font-size:12px;text-align:left;font-variant-numeric:tabular-nums}
.tableWrap th{font-size:11.5px;background:#edf3f7;color:#466076}
.tableWrap td,.tableWrap th{border-bottom:1px solid #d8e2e8;white-space:nowrap;padding:6px 9px}
.tableWrap td:not(:first-child),.tableWrap th:not(:first-child){text-align:right}
.hitTable td:nth-child(2),.hitTable th:nth-child(2){text-align:left}
.hitTable tbody tr[data-hit]{cursor:pointer}.hitTable tr[data-hit] td:first-child{border-left:4px solid var(--tier)}
.hitTable tr.inspected,.hitTable tr[data-hit]:hover{background:#f3eefb}
.hitTable td:first-child b{color:#324a5c}
#matchTools .hitLink{color:#145065;border:none;background:transparent;padding:0;min-height:17px;font-size:12px;font-weight:650;text-align:left}
.hitLink:hover{text-decoration:underline}
.meter{display:inline-block;width:72px;height:7px;border-radius:3px;margin:0 10px 1px 0;background:#e6ecf2;overflow:hidden}
.meter i{display:block;height:100%;background:var(--tier)}
.pages{margin-top:8px;justify-content:center;gap:12px;font-size:12px;color:#425e70}
.lane.support .track b:before{content:"";display:inline-block;width:6px;height:12px;background:var(--tier);border-radius:1px;margin:0 5px 0 0;vertical-align:-1px}
#context{scroll-margin-top:12px}.auditTable .assigned{background:#e5f4ee}
#context .auditTable td:first-child{font-family:ui-monospace,monospace}
#context strong,#context b{color:#174a58}
#context .auditTable td:nth-child(2),#context .auditTable th:nth-child(2){text-align:left}
@media(max-width:1150px){
.matchHead{gap:7px 10px}.matchHead label{align-items:flex-start;flex-direction:column;gap:2px}.matchButtons{align-self:flex-end}
}
@media(max-width:860px){
.matchHead{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
.matchCount{grid-column:1/-1;display:flex;gap:6px;align-items:center}
.matchButtons{margin-left:0;grid-column:1/-1}
.matchHead select{width:100%}#toggleRank{margin-left:auto!important}#rankBox{padding:7px}
#matchTools .hitLink{white-space:normal;min-width:134px} #matchTools td,.tableWrap th{padding:4px 5px}
.meter{width:39px;margin-right:5px}
#hitNow,.evidenceRow,.hitFoot{font-size:11.5px}
}
@media(max-width:520px){
.matchHead{grid-template-columns:1.1fr .75fr 1.15fr}
#matchTools select,#matchTools button,.evidenceRow label,.evidenceRow button,.evidenceRow select,.matchHead label{font-size:11px;padding-inline:3px}
#matchTools label{min-width:0;padding:0}#hitKey{font-size:10px}
#matchTools #hitPrev,#matchTools #hitNext{width:23px}
.evidenceRow{gap:3px 6px}.evidenceRow label{white-space:normal;flex-wrap:wrap}
#evidenceHelp{margin-left:0}.tableWrap th,.tableWrap td{font-size:11px}
}
.topStatus{display:flex;align-items:baseline;gap:3px 14px;flex-wrap:wrap}
#matchTools #genomeBest{max-width:100%;overflow-wrap:anywhere;white-space:normal;color:var(--violet)}
#soloBox{background:white;border:1px solid #c9d6e3;border-top:3px solid #176a63;border-radius:7px;padding:10px 12px;margin-top:8px}
#soloRule,#rankStatus,.bounds{display:block;color:#465c6a;font:12px/1.45 system-ui;margin:5px 0 0}
#soloRule{margin-bottom:7px}#rankStatus{overflow-wrap:anywhere}
#matchTools #soloRanks{color:#09594e;background:#e1f4ef;border-color:#76b9ad;font-weight:650}
#matchTools td.members{white-space:normal;text-align:left;min-width:120px;max-width:250px}
#matchTools .bounds{font:11px ui-monospace,monospace;margin-top:3px}
#soloRows .hitLink{text-align:left}.chooser>label{flex-direction:row;align-items:center}
#enzymeMode{font-size:12px}#rankBox label{display:flex;flex-direction:row;align-items:center}
@media print{.matchButtons,.pages,.ranktop button,#evidenceHelp{display:none!important}.tableWrap{overflow:visible}.matchHead{display:flex}}


#audit{color:#254757;background:#fff;border:1px solid #c4d7db;border-radius:7px;margin-top:8px;padding:8px 12px;font:13px/1.5 system-ui;min-width:0;scroll-margin-top:85px}
#audit summary{cursor:pointer;color:#115e57;font-weight:650}
#audit p{margin:6px 0 10px;overflow-wrap:anywhere}
#audit details{padding:7px 0 3px}
.auditPresets{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
#metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-top:9px}
#matchTools #metrics button{display:grid;align-content:start;text-align:left;white-space:normal;overflow-wrap:anywhere;line-height:1.45;padding:9px;color:#23455a;background:#f4f8fa;height:auto}
#matchTools #metrics button[aria-pressed=true]{border-color:#358878;background:#e4f6ef;color:#135248}
#metrics small{font-size:12px}
#crossCheck{color:#006354;font-weight:650}
#crossCheck[data-error=true],#excluded{color:#973c04;font-weight:650}
#audit .tableWrap{overflow:auto;max-height:340px}
@media(max-width:720px){#metrics{grid-template-columns:1fr}#audit{padding:7px}}
.alignmentBar{display:flex;align-items:center;justify-content:space-between;gap:6px 16px;flex-wrap:wrap;font-size:13px;padding:9px 20px;background:#dff4ef;color:#075b50;border-bottom:1px solid #b5dcd3}
.alignmentBar label{flex-direction:row;align-items:center;color:#245363;cursor:pointer;gap:6px}
.alignmentBar[data-state="empty"]{background:#fff1df;color:#87420c;border-color:#ecd0aa}
.alignmentBar[data-state="inspect"]{background:#eef1f6;color:#41546a}
#lanes .contextRow{background:#f5f7fa}
#lanes .contextTitle{color:#516174;background:#e9eff4}
#hitScope{max-width:100%}
@media(max-width:600px){.alignmentBar{padding:9px 10px;font-size:12px}.tools #hitScope{font-size:12px}}

#mtBar{display:flex;align-items:center;gap:7px 12px;flex-wrap:wrap;border-block:1px solid #c2dcd9;margin:8px 0;padding:7px 0;color:#315563;font-size:12px}
#mtBar #mtToggle,#mtBar #mtExport{background:#08675e;color:white;font-weight:650;border-color:#08675e}
#mtBar #mtToggle[aria-expanded=true]{background:white;color:#08675e}
#mtOptions{width:100%;min-width:0}
.mtLine{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px}
.mtLine+.mtLine{margin-top:7px}
.mtLine label{flex-direction:row;align-items:center;gap:5px;min-width:0}
#mtBar input[type=number]{width:75px;min-height:28px;padding:3px 4px}
#mtBar p{margin:5px 0 0;line-height:1.45}
#mtSummary{font-weight:600;color:#09594e}
#mtReview{padding:9px 20px;background:#fff7e6;border-block:1px solid #ebd5af;color:#634511;font-size:12px;line-height:1.5}
#mtReview select{max-width:100%;font-size:12px}
#mtReview label{max-width:100%;flex-wrap:wrap}
#mtBar .mtWarn,#mtSummary.mtWarn,.mtWarn{color:#953600}
#mtBar button:hover{border-color:var(--green)}
@media(max-width:620px){#mtReview{padding:8px 10px}.mtLine{gap:7px}#mtIntro{flex:1;min-width:150px}.mtLine label{flex-wrap:wrap}}
#mtSearch{margin-top:7px}
#mtWindow{padding:9px 20px 8px;font-size:12px;background:#f4faf9;border-bottom:1px solid #c1ded8;color:#214c50}
#mtWindow strong,#gapCount{color:#075b54;font-weight:700}
#mtWindow button,#mtWindow select,#mtWindow input[type=number]{font-size:12px;min-height:28px;padding:3px 7px}
#mtWindow input[type=number]{width:89px}
#mtWindow button{background:#fff;border-color:#a6c8c0}
#mtWindow button:hover{background:#ddf0ec}
#gapTrack{position:relative;flex:1 1 190px;height:40px;display:flex;justify-content:space-between;align-items:end;color:#46676a;font-size:11px;touch-action:pan-y}
.gapRail{position:absolute;inset:10px 9px auto;height:5px;border-radius:4px;background:linear-gradient(to right,#cfdddf var(--lo),#08766b var(--lo),#08766b var(--hi),#cfdddf var(--hi))}
#gapTrack input[type=range]{appearance:none;-webkit-appearance:none;position:absolute;left:0;top:0;width:100%;height:26px;min-height:0;margin:0;padding:0;border:0;background:transparent;pointer-events:none}
#gapTrack input::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;pointer-events:auto;background:#fff;border:3px solid #08766b;border-radius:50%;box-shadow:0 1px 3px #26494e45;cursor:grab}
#gapTrack input::-moz-range-thumb{box-sizing:border-box;width:18px;height:18px;pointer-events:auto;background:#fff;border:3px solid #08766b;border-radius:50%;cursor:grab}
#gapTrack input:focus-visible{z-index:2}
#gapPages{margin-left:auto;display:flex;gap:7px;align-items:center}
#gapInfo{margin-top:5px;color:#49626b;font-size:11px}
#gapCount.mtWarn{color:#953600}
#mtBar .seg button{border-radius:5px}
@media(max-width:740px){
 #mtWindow{padding:7px 10px}
 #mtWindow .mtLine{gap:6px 9px}
 #mtWindow strong{flex-basis:100%}
 #gapTrack{order:1;flex-basis:100%}
 #mtWindow input[type=number]{width:81px}
 #gapPages{margin-left:0}
 #mtOptions .seg{flex-wrap:wrap}
}
#mtLocationMode{margin-bottom:7px}
#mtLocationMode .seg{flex-wrap:wrap}
#mtWindow .seg button[aria-pressed=true]{color:white;background:#075e59;border-color:#075e59}
#mtSupport{font-weight:600;color:#155b57}
#mtTolerances{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,490px),1fr));gap:7px;margin:6px 0}
.tolerance{display:flex;align-items:center;gap:6px 12px;flex-wrap:wrap;padding:6px 9px;border-radius:6px;background:#e1f3ee;color:var(--green)}
.tolerance.mockTol{background:#fcf0e5;color:var(--amber)}
.tolerance label{flex-direction:row;align-items:center;color:inherit;gap:6px;max-width:100%}
.tolerance label:last-child{flex:1 1 255px}
.tolerance select{max-width:100%}
.tolerance input[type=range]{padding:0;min-height:26px;margin:0;flex:1;width:90px;accent-color:currentColor;color:inherit;cursor:pointer;touch-action:pan-y}
.tolerance output{min-width:52px;text-align:right}
#mtWindow .tolerance select{font-weight:650}
#lanes .locationGroup{color:#0a504a;background:#d9ecea;border-top:1px solid #9dbfbe}
@media(max-width:550px){
 #mtWindow #mtLocationMode strong{flex-basis:auto}
 .tolerance label:first-child{width:100%}
 .tolerance select{flex:1}
}
@media print{#mtBar button,#mtReview button{display:none}}
`;

