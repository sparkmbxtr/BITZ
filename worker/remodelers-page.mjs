import { playspaceHeader, workspaceNavigation, WORKSPACE_SHELL_CSS } from "./dashboard-tabs.mjs";
import { FULLSCREEN_HTML, FULLSCREEN_CSS, createFullscreenControl } from "./nucleosome-fullscreen.mjs";
import { DASHBOARD_BUILD_VERSION } from "../lib/dashboard-version.ts";
import { dyadModel, readReference } from "./remodelers-model.mjs";
import { startExplorer } from "./remodelers-view.mjs";
import { EXPLORER_CSS } from "./remodelers-style.mjs";

export const REMODELERS_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="spark-ui-build" content="${DASHBOARD_BUILD_VERSION}">
<meta name="robots" content="noindex,nofollow">
<title>Remodelers vs mock · SPARK PHILIPP BMC</title>
<style>${WORKSPACE_SHELL_CSS}${FULLSCREEN_CSS}${EXPLORER_CSS}</style></head>
<body data-workspace="remodelers">
<header>${playspaceHeader()}
${workspaceNavigation("remodelers")}</header>
<main aria-labelledby="tab-remodelers">
<div class="title-row"><h1>Remodelers vs mock</h1>
<div class="header-actions"><button id="save" disabled>Save CSV</button><button id="print" disabled>Print</button>${FULLSCREEN_HTML}</div></div>
<div class="desk">
<div id="load" role="status">Loading protected dyad tracks…</div>
<noscript>Enable JavaScript to view the tracks.</noscript>
<section id="explorer" hidden>
<div class="tools">
<div class="row">
<label>Chromosome<select id="chrom"></select></label>
<form id="search"><label>Gene or position<input id="query" placeholder="Gene or chrIV:500000" autocomplete="off" spellcheck="false"></label><button>Go</button></form>
<label class="grow">Atlas locus<select id="locus"></select></label>
<div class="quick"><button id="first">First locus</button><button id="second">Second locus</button><button id="ref">C3</button></div>
</div>
<p id="error" role="alert" hidden></p>
<div class="where"><strong id="where"></strong><span id="extents"></span></div>
<div id="overview" aria-label="Chromosome navigator" role="slider" tabindex="0" aria-valuemin="1"></div>
<div class="row filters">
<div class="hist window"><label for="zoom">Window</label><div class="steps"><button id="left" aria-label="Pan left">←</button><select id="zoom" aria-label="Window"><option value="31">31 bp</option><option value="147">147 bp</option><option value="301">301 bp</option><option value="1500">1,500 bp</option><option value="2000" selected>2,000 bp</option><option value="10000">10 kb</option><option value="50000">50 kb</option><option value="0">Full chromosome</option></select><button id="right" aria-label="Pan right">→</button></div></div>
<div class="hist"><span>Histones</span><div class="seg" id="hist"><button data-v="hs" aria-pressed="false">Human</button><button data-v="sc" aria-pressed="false">Yeast</button><button data-v="" aria-pressed="true">Both</button></div></div>
<label>Comparison<select id="filter"><option value="">All rows</option><option value="matched">4 h matched</option><option value="shared">Shared control</option><option value="unpaired">Unpaired</option><option value="near">Gap ≤5 bp</option><option value="far">Gap &gt;5 bp</option></select></label>
<button id="reset">Reset</button><span id="counts" aria-live="polite"></span>
</div>
<div class="chooser"><div class="chips" id="enzymes" role="group" aria-label="Select one or more remodelers"></div>
<button id="choose" aria-expanded="false" aria-controls="pairs">Conditions ▾</button></div>
<div id="pairs" hidden><div class="row"><b>Conditions for selected remodelers</b>
<button data-check="all">Select all</button><button data-check="none">Clear</button><button data-check="3h">3 h only</button><button data-check="U">U only</button><button data-check="low">Ct low</button><button data-check="high">Ct high</button><button id="close">Done</button></div>
<div id="choices"></div></div></div>
<div class="chart">
<div class="frozen">
<details id="visualLegend">
<summary class="legend"><span><i></i>Remodeler</span><span class="orange"><i></i>Mock</span><span class="quiet">Faint ticks show other calls</span><b>Δ bp = mock − remodeler</b><strong>Visual legend</strong></summary>
<dl class="legend-list">
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><rect class="bar" y="7" width="32" height="5" rx="2"/><path d="M5 4v11M26 4v11" stroke="#207dbe" stroke-width="2"/><rect class="region" x="11" y="2" width="9" height="15"/><path d="M15 0v19" stroke="#994014" stroke-width="2"/></svg>Chromosome</dt><dd>The grey strip spans <b id="keyChr"></b>. Blue ticks mark loci with atlas pages, grey ticks other loci. Orange marks the window and the dark line marks the selected base.</dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><path class="forward" d="M0 1h25v7H0z"/><path class="reverse" d="M8 11h24v7H8z"/><path stroke="white" fill="none" stroke-width="1.5" d="M19 2l3 2.5L19 7m-5 5l-3 2.5 3 2.5"/></svg>Blue gene bars</dt><dd>Bars show annotated yeast genes within the window. Upper dark blue reads right (›), lower light blue reads left (‹). <b id="keyGenes"></b></dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><rect x="1" y="1" width="30" height="17" fill="#cbe9e9"/><path d="M16 1v17" stroke="#00695d" stroke-width="2"/></svg>Pale green band</dt><dd>The <b>147 bp</b> guide spans 73 bases on either side of the selected base plus the base itself. It stays fixed across rows. <b id="keyBand"></b></dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><circle class="active" cx="16" cy="9.5" r="6.8"/></svg>Green circle</dt><dd>The upper line marks the remodeler dyad nearest the selected base. A dyad is the centre of a nucleosome. Circle size carries no information about signal strength.</dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><rect class="mock" x="9.5" y="3" width="13" height="13"/></svg>Red-orange square</dt><dd>The lower line marks the assigned mock call nearest <b>that row’s green circle</b>. Mock means incubation without remodeler. Equal distances favour the lower coordinate.</dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><path d="M2 4v10m5-10v10m5-10v10" stroke="#007969" stroke-width="2"/><path class="bridge" d="M17 5l7 10"/><path class="mock" d="M25 9V0l7 4.5Z"/></svg>Ticks and arrows</dt><dd>Faint ticks mark other calls and can merge at wide zoom. Arrows point to off-screen calls. The grey connector joins a pair. It cannot establish movement of one nucleosome.</dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><text x="16" y="16" fill="#a3400b" font-size="17" text-anchor="middle" font-weight="700">Δ</text></svg>Signed gap</dt><dd><b>Δ = mock − remodeler.</b> Negative puts the mock left, positive right. Zero means the same base. Underlining marks |Δ| ≤ 5 bp. <b id="keyGaps"></b></dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><rect x="5" y="1" width="22" height="17" fill="#cbe9e9"/><path d="M16 0v19" stroke="#00695d" stroke-width="2"/><path d="M1 0v19M31 0v19" class="edge"/></svg>Zoom and click</dt><dd>A 147 bp band looks narrower at 2,000 bp than at 301 bp. Dashed lines mark the proposed 1,500 bp insert edges when visible. Click the plot to recenter or a row label to inspect the pair.</dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><path d="M6 3h20M6 9h20M6 15h20" stroke="#00695d" stroke-width="1.5"/><path d="M12 0v6m8 0v6m-5 0v6" stroke="#00695d" stroke-width="3"/></svg>Row filters</dt><dd><b id="keyRows"></b> Headings group rows by control type. Gap filters use absolute distance. Rows without both calls have no Δ and stay out of the pair count.</dd></div>
</dl><button id="closeLegend" type="button">Close legend</button>
</details>
<div class="line heading"><span>Remodeler <small> / condition</small></span><div id="axis"></div><span class="teal">Dyad</span><span class="orange">Mock</span><span>Δ bp</span></div>
</div>
<div id="lanes"></div>
</div>
<div class="below">
<div class="reading" id="reading" tabindex="-1"></div>
<details id="dna"><summary>Reference DNA · 1,500 bp insert and restriction sites</summary><div id="insert"></div></details>
<details id="screen"><summary>CtINO80ΔN screen · 2, 5 and 10 bp thresholds</summary>
<p><span id="results"></span> Span is the maximum minus the minimum dyad coordinate. Adding both 8 h tracks tests positional agreement. The mock comparison always uses the four 4 h pairs.</p>
<div class="row"><label>Ct conditions<select id="screenSet"><option value="4">Four 4 h tracks</option><option value="6">All six tracks</option></select></label>
<label>Maximum span (bp)<select id="span"><option>0</option><option>2</option><option>3</option><option selected>5</option><option>10</option></select></label>
<label>Paired mock gaps<select id="keep"><option value="">All candidates</option><option value="near">Any ≤5 bp</option><option value="far">All &gt;5 bp</option></select></label>
<label class="grow">Jump to a result<select id="targets"></select></label><b id="total"></b><button id="screenCSV">Screen CSV</button></div>
</details><details id="context"><summary>Unassigned mock tracks</summary><div id="unassigned"></div></details>
<details><summary>How to read the comparison</summary>
<div class="guide"><p><b>Coordinates.</b> Positions are 1-based on sacCer3. The vertical line marks the selected base. A pale band spans ±73 bp around the viewing centre and dashed boundaries mark the 1,500 bp insert when visible. Blue bars show SGD genes. The reference does not confirm the clone sequence.</p>
<p><b>Each row has its own reference.</b> Select the remodeler call closest to the chosen base on that chromosome. Find the nearest call in its assigned mock relative to that remodeler dyad. Ties use the lower coordinate. A negative Δ places mock to the left. Arrows mark off-screen calls. Large gaps do not establish movement of the same nucleosome.</p>
<p><b>Controls.</b> CtINO80ΔN 4 h pairs match filename labels for assembly degree and nM. Human (hs) and yeast (sc) describe histone labels. Both use yeast DNA coordinates. The scz track is grouped with its yeast histone folder and flagged separately. Both shows the full set. In a single histone view, choose CtINO80ΔN to compare its separate series alongside selected remodelers. The 4 h filenames contain dm_sc. The 8 h filenames omit the histone field. Other lowad tracks use the shared sc or hs control provisionally. U indicates no time suffix. Shared controls do not establish identical incubation times or independent replicates. The two 8 h samples and RSC scz lack an assigned control. No mock track has a mitochondrial call, so chrM has no paired gaps.</p>
<p><b>Reading the plot.</b> Choose a remodeler, then add or remove others with their buttons. All restores the group for the selected histones. Use the chromosome strip, click a position in a track or search by gene, candidate ID or coordinate. Click the row label for filenames and the inferred 147 bp core. At wide zoom, overlapping ticks merge. A 5 bp gap is an exploratory cutoff. Missing high-confidence calls cannot rule out weaker signal.</p></div>
</details>
<details><summary>Track inventory and source files</summary><div class="row"><button id="allCalls">All calls · CSV</button><button id="someCalls">Visible track calls · CSV</button><small>BED exports contain the three coordinate fields.</small></div><div id="inventory"></div></details>
<footer id="source"></footer>
</div>
</section>
</div></main>
<script type="module">(${createFullscreenControl.toString()})(document,window);(${startExplorer.toString()})(${dyadModel.toString()},${readReference.toString()});</script>
</body></html>`;
