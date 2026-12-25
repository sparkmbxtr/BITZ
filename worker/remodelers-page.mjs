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
<label>Scope<select id="hitScope" aria-label="Ranked list scope"><option value="all">All chromosomes</option><option value="chr">This chromosome</option></select></label>
<label>Chromosome<select id="chrom"></select></label>
<form id="search"><label>Gene or position<input id="query" placeholder="Gene or chrIV:500000" autocomplete="off" spellcheck="false"></label><button>Go</button></form>
<label class="grow"><span id="locusTitle">Atlas locus</span><select id="locus" aria-label="Atlas locus"></select></label>
<button id="firstRank" hidden>First ranked result</button>
</div>
<p id="error" role="alert" hidden></p>
<div class="where"><strong id="where" title="Viewing centre. Use Top by remodeler for independent ranks."></strong><span id="extents"></span></div>
<div id="locusNote"></div>
<div id="overview" aria-label="Chromosome navigator" role="slider" tabindex="0" aria-valuemin="1"></div>
<div id="matchTools">
<div class="matchHead">
<div class="matchCount"><strong id="hitNumber" aria-live="polite"></strong><span id="hitTotal"></span></div>
<label>Match<select id="matchMode"><option value="overlap">Overlap (2+)</option><option value="all">All conditions</option><option value="each">Each eligible remodeler</option><option value="any">Any condition</option><option value="ct" hidden>Ct screen</option></select></label>
<label>Max span<select id="matchSpan"><option value="0">0 bp</option><option value="2">2 bp</option><option value="3">3 bp</option><option value="5" selected>5 bp</option><option value="10">10 bp</option></select></label>
<label>Rank by<select id="rankBy"><option value="span">Dyad agreement</option><option value="far">Far from mock</option><option value="near">Close to mock</option></select></label>
<div class="matchButtons"><button id="soloRanks" aria-expanded="false" aria-controls="soloBox">Top by remodeler</button><button id="hitPrev" aria-label="Previous match in rank order" title="Previous in rank order">‹</button><button id="bestMatch" title="Jump to the best-ranked match on this chromosome">Best on chr</button><button id="hitNext" aria-label="Next match in rank order" title="Next in rank order">›</button>
<button id="toggleRank" aria-expanded="false" aria-controls="rankBox">Ranked list ▾</button></div>
</div>
<div id="mtBar">
<button id="mtToggle" aria-expanded="false" aria-controls="mtOptions">MT pairs</button>
<span id="mtIntro">Display dyad–mock combinations in the current window</span>
<div id="mtOptions" hidden>
<div class="mtLine">
<div class="seg" role="group" aria-label="MT display">
<button id="mtLocal" aria-pressed="true">Current window</button><button id="mtGlobal" aria-pressed="false">Optional genome gap search</button>
</div>
<button id="mtChd">Chd1 · yeast + shared mock</button><button id="mtCt">Ct · four 4 h tracks</button>
<button id="mtPlot">Show alignment ↓</button><button id="mtExport">MT pairs CSV</button>
</div>
<div id="mtSearch" hidden>
<div class="mtLine">
<label>Min bp<input id="mtMin" type="number" min="0" max="10000" value="500"></label>
<label>Max bp<input id="mtMax" type="number" min="0" max="10000" value="1000"></label>
<label>Choose mock<select id="mtOrder"><option value="far">Farthest in range</option><option value="target">Closest to target</option></select></label>
<label id="mtTargetLabel" hidden>Target bp<input id="mtTarget" type="number" min="0" max="10000" value="750"></label>
<label>Mock side<select id="mtSide"><option value="both">Either side</option><option value="left">Left (−)</option><option value="right">Right (+)</option></select></label>
<label class="mtCheck"><input id="mtNearest" type="checkbox">Nearest mock must qualify</label>
<label class="mtCheck"><input id="mtFit" type="checkbox">Both cores in 1,500 bp</label>
<label class="mtCheck"><input id="mtIsolate" type="checkbox">No other calls in insert</label>
<button id="mtDefault">500–1,000 bp · exact</button>
</div>
<p id="mtSummary" role="status"></p>
<p>Genome-wide distances are independent of zoom. A distant mock may coexist with a closer call. Verify fragment support before choosing a construct.</p>
</div>
</div></div>
<div class="hitFoot"><span id="hitKey"><i class="tier1"></i>Top 10% <i class="tier2"></i>To 50% <i class="tier3"></i>Lower half</span><span id="hitNow"></span></div>
<div class="topStatus"><span id="rankStatus" aria-live="polite"></span><button class="hitLink" id="genomeBest" hidden></button></div>
<details id="audit">
<summary>Ranking audit · compare all three metrics</summary>
<p id="scopeNote"></p>
<div class="auditPresets"><strong><span id="presetSpan">5 bp</span> presets</strong> <button data-preset="4">Ct · four 4 h</button> <button data-preset="6">Ct · all six</button> <button data-preset="overlap">All 28 · overlap</button> <button data-preset="each">Each of seven</button></div>
<div id="metrics"></div>
<p id="crossCheck" role="status"></p>
<p>Changing a ranking or filter centres the alignment on the first result in the selected scope. You can still inspect a specific locus or pan manually. Choose a metric above to open its genome-wide list. Equal scores share a rank. The first coordinate in a tie has no extra weight.</p>
<details id="dropout"><summary>Ct sensitivity · omit one condition at a time</summary>
<p>Fixed comparison at ≤5 bp on yeast DNA with Drosophila histones. Each row repeats the genome-wide search with all remaining conditions required. Atlas IDs stay fixed even when the middle dyad changes.</p>
<div class="tableWrap"><table class="hitTable"><thead id="dropHead"></thead><tbody id="dropRows"></tbody></table></div>
<p>Within each cell the ranks are agreement / far / close. Agreement favours the smallest full span. Far favours the largest minimum absolute mock gap. Close favours the smallest maximum gap. Only 4 h filename matches supply gaps. Removing a condition changes the eligible loci.</p>
<p>Test recurrence in independent preparations and inspect continuous mock and remodeler signal. Verify the control key, clone and plasmid reference before choosing constructs. The two 8 h tracks have no assigned mock.</p></details>
<details><summary>What the 22 December 2026 audit checked</summary>
<p>All 205,428 calls agreed across 36 BED/RDS pairs and the archived site data. The two formats describe the same calls. With every selected condition required, the audit covered all 268,435,455 nonempty subsets of 28 conditions at 0, 2, 3, 5 and 10 bp. It verified 49,532,854 rank entries in 25,642,870 nonempty lists.</p>
<p>The broader comparison included all 127 remodeler sets and 399,480 distinct search settings. Both implementations agreed on 1,777,129,406 rank rows, including repeats. This sampled partial matches after overlap removal. It did not enumerate every possible partial selection. The live check above tests the current selection separately.</p></details>
</details><div id="soloBox" hidden>
<div class="ranktop"><b>Independent genome-wide ranks</b><button id="closeSolo">Close</button></div>
<p id="soloRule"></p>
<div class="tableWrap"><table class="hitTable"><thead><tr><th>Remodeler</th><th>Leaders at rank 1</th><th>Conditions</th><th>Span</th><th>Tied at #1</th></tr></thead><tbody id="soloRows"></tbody></table></div>
</div>
<div id="rankBox" hidden>
<div class="ranktop"><b>Ranked positions</b><label>Windows<select id="distinct"><option value="yes">Non-overlapping</option><option value="no">All windows</option></select></label><button id="mapCsv">Export matches</button><button id="hideRank" aria-label="Close ranked list">Close</button></div>
<div id="rankRule"></div>
<div class="tableWrap"><table class="hitTable"><thead><tr><th>Rank</th><th>Locus · position</th><th>Contributing enzymes</th><th>Conditions</th><th>Span</th><th title="Minimum to maximum absolute mock gap for participating paired tracks">|Δ mock|</th><th title="Rows with an eligible gap divided by all supporting rows">Gaps scored</th></tr></thead><tbody id="rankRows"></tbody></table></div>
<div class="pages"><button id="pageBack">‹ Previous</button><span id="pageLabel"></span><button id="pageNext">Next ›</button></div>
</div></div>
<div class="row filters">
<div class="hist window"><label for="zoom">Window</label><div class="steps"><button id="left" aria-label="Pan left">←</button><select id="zoom" aria-label="Window"><option value="31">31 bp</option><option value="147">147 bp</option><option value="301">301 bp</option><option value="1500">1,500 bp</option><option value="2000" selected>2,000 bp</option><option value="2501">2,501 bp</option><option value="10000">10 kb</option><option value="50000">50 kb</option><option value="0">Full chromosome</option></select><button id="right" aria-label="Pan right">→</button></div></div>
<div class="hist"><span>Histones</span><div class="seg" id="hist"><button data-v="hs" aria-pressed="false">Human</button><button data-v="sc" aria-pressed="false">Yeast</button><button data-v="dm" aria-pressed="false">Drosophila</button><button data-v="" aria-pressed="true">All</button></div></div>
<label>Comparison<select id="filter"><option value="">All rows</option><option value="matched">4 h filename match</option><option value="shared">Shared · provisional</option><option value="unpaired">Unpaired · no assignment</option><option value="near">Gap ≤5 bp</option><option value="far">Gap &gt;5 bp</option></select></label>
<button id="reset">Reset</button><span id="counts" aria-live="polite"></span>
</div>
<div class="chooser"><label>Selection<select id="enzymeMode"><option value="many">Combine · follow top hit</option><option value="single">Solo · follow top hit</option></select></label><div class="chips" id="enzymes" role="group" aria-label="Select one or more remodelers"></div>
<button id="choose" aria-expanded="false" aria-controls="pairs">Conditions ▾</button></div>
<div id="pairs" hidden><div class="row"><b>Conditions for selected remodelers</b>
<button data-check="all">Select all</button><button data-check="none">Clear</button><button data-check="3h">3 h only</button><button data-check="U">U only</button><button data-check="low">Ct low</button><button data-check="high">Ct high</button><button id="closeConditions">Done</button></div>
<div id="choices"></div></div>
<div class="evidenceRow"><label>Mocks for ranking &amp; gap filters<select id="evidence"><option value="labels">4 h filename matches</option><option value="shared">Include shared · provisional</option></select></label>
<span id="evidenceNote"></span><button id="evidenceHelp">Why these mocks?</button></div></div>
<div class="alignmentBar">
<strong id="alignState" role="status"></strong>
<label id="extraLabel" hidden><input type="checkbox" id="extraRows"> Show other selected rows <span id="extraCount"></span></label>
</div>
<div id="mtWindow" hidden>
<div class="mtLine" id="mtLocationMode">
<strong>Dyad agreement</strong>
<div class="seg" role="group" aria-label="MT location selection"><button id="mtSingle" aria-pressed="true">One location</button><button id="mtEvery" aria-pressed="false">All pairs in window</button></div>
<span id="mtSupport"></span>
</div>
<div id="mtTolerances">
<div class="tolerance dyadTol">
<label>Dyad<select id="dyadAnchor" aria-label="Reference dyad position"></select></label>
<label>Track tolerance<input type="range" id="dyadTolerance" aria-label="Dyad track tolerance in bp" min="0" max="100" step="1" value="0"><output for="dyadTolerance" id="dyadTolValue">±0 bp</output></label>
</div>
<div class="tolerance mockTol">
<label>Mock<select id="mockAnchor" aria-label="Reference mock position"></select></label>
<label>Track tolerance<input type="range" id="mockTolerance" aria-label="Mock track tolerance in bp" min="0" max="100" step="1" value="0"><output for="mockTolerance" id="mockTolValue">±0 bp</output></label>
</div>
</div>

<div class="mtLine">
<strong>Dyad–mock distance</strong>
<label>Min<input id="windowMin" type="number" step="1" min="0" value="0" aria-label="Minimum distance in bp"></label>
<div id="gapTrack">
<div class="gapRail"></div>
<input id="gapLow" type="range" min="0" step="1" value="0" aria-label="Minimum dyad–mock distance">
<input id="gapHigh" type="range" min="0" step="1" aria-label="Maximum dyad–mock distance">
<span>0 bp</span><span id="gapEnd"></span>
</div>
<label>Max<input id="windowMax" type="number" step="1" min="0" aria-label="Maximum distance in bp"> bp</label>
<button id="gapAll">Full range</button><button id="gapBand">500–1,000 bp</button>
</div>
<div class="mtLine">
<label>Mock<select id="gapSide"><option value="both">Either side</option><option value="left">Left (−)</option><option value="right">Right (+)</option></select></label>
<label><input id="gapAligned" type="checkbox">Aligned dyads only</label>
<label><input id="gapNearest" type="checkbox">Nearest mock only</label>
<span id="gapCount" role="status"></span>
<div id="gapPages"><button id="gapPrev" aria-label="Previous pairs">‹</button><label>Page<input id="gapJump" type="number" step="1" min="1" value="1"></label><span id="gapPage"></span><button id="gapNext" aria-label="Next pairs">›</button></div>
</div>
<div id="gapInfo"></div>
</div>
<div id="mtReview" hidden></div>
<div class="chart">
<div class="frozen">
<details id="visualLegend">
<summary class="legend"><span><i></i>Remodeler</span><span class="orange"><i></i>Mock</span><span class="quiet">Faint ticks show other calls</span><b>Δ bp = mock − remodeler</b><strong>Visual legend</strong></summary>
<dl class="legend-list">
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><rect class="bar" y="7" width="32" height="5" rx="2"/><path d="M5 4v11M26 4v11" stroke="#207dbe" stroke-width="2"/><rect class="region" x="11" y="2" width="9" height="15"/><path d="M15 0v19" stroke="#994014" stroke-width="2"/></svg>Chromosome</dt><dd>Coloured ticks above the strip show ranked matches. Click a tick to jump. Taller purple marks rank highest. The grey strip spans <b id="keyChr"></b>. Blue ticks mark loci with atlas pages, grey ticks other loci. Orange marks the window and the dark line marks the selected base.</dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><path class="forward" d="M0 1h25v7H0z"/><path class="reverse" d="M8 11h24v7H8z"/><path stroke="white" fill="none" stroke-width="1.5" d="M19 2l3 2.5L19 7m-5 5l-3 2.5 3 2.5"/></svg>Blue gene bars</dt><dd>Bars show annotated yeast genes within the window. Upper dark blue reads right (›), lower light blue reads left (‹). <b id="keyGenes"></b></dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><rect x="1" y="1" width="30" height="17" fill="#cbe9e9"/><path d="M16 1v17" stroke="#00695d" stroke-width="2"/></svg>Pale green band</dt><dd>The <b>147 bp</b> guide spans 73 bases on either side of the selected base plus the base itself. It stays fixed across rows. <b id="keyBand"></b></dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><circle class="active" cx="16" cy="9.5" r="6.8"/></svg>Green circle</dt><dd>The upper line marks the row’s remodeler dyad. Outside All pairs in window, this is the call nearest the selected base. A dyad is the centre of a nucleosome. Circle size carries no information about signal strength.</dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><rect class="mock" x="9.5" y="3" width="13" height="13"/></svg>Red-orange square</dt><dd>The MT window shows one visible dyad and its assigned mock per row. Genome ranking shows the chosen in-range mock for each contributor. Otherwise the lower line marks the assigned mock call nearest <b>that row’s green circle</b>. Mock means incubation without remodeler. Equal distances favour the lower coordinate.</dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><path d="M2 4v10m5-10v10m5-10v10" stroke="#007969" stroke-width="2"/><path class="bridge" d="M17 5l7 10"/><path class="mock" d="M25 9V0l7 4.5Z"/></svg>Ticks and arrows</dt><dd>Faint ticks mark other calls and can merge at wide zoom. Arrows point to off-screen calls. The grey connector joins a pair. It cannot establish movement of one nucleosome.</dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><text x="16" y="16" fill="#a3400b" font-size="17" text-anchor="middle" font-weight="700">Δ</text></svg>Signed gap</dt><dd><b>Δ = mock − remodeler.</b> Negative puts the mock left, positive right. Zero means the same base. Underlining marks |Δ| ≤ 5 bp. <b id="keyGaps"></b></dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><rect x="5" y="1" width="22" height="17" fill="#cbe9e9"/><path d="M16 0v19" stroke="#00695d" stroke-width="2"/><path d="M1 0v19M31 0v19" class="edge"/></svg>Zoom and click</dt><dd>A 147 bp band looks narrower at 2,000 bp than at 301 bp. Dashed lines mark the proposed 1,500 bp insert edges when visible. Click the plot to recenter or a row label to inspect the pair.</dd></div>
<div><dt><svg viewBox="0 0 32 19" aria-hidden="true"><path d="M6 3h20M6 9h20M6 15h20" stroke="#00695d" stroke-width="1.5"/><path d="M12 0v6m8 0v6m-5 0v6" stroke="#00695d" stroke-width="3"/></svg>Row filters</dt><dd><b id="keyRows"></b> The alignment initially shows only contributing dyads. Enable Show other selected rows for context. A coloured stripe marks contributors. A manually selected unranked position shows nearby calls for inspection. Headings group rows by control type. Gap filters use absolute distance and the selected mock evidence. Provisional gaps remain visible in the unfiltered lanes. Rows without both calls have no Δ and stay out of the pair count.</dd></div>
</dl><button id="closeLegend" type="button">Close legend</button>
</details>
<div class="line heading"><span>Remodeler <small> / condition</small></span><div id="axis"></div><span class="teal">Dyad</span><span class="orange">Mock</span><span>Δ bp</span></div>
</div>
<div id="lanes"></div>
</div>
<div class="below">
<div class="reading" id="reading" tabindex="-1"></div>
<details id="context"><summary>Mock evidence · compare all eight controls with the selected dyad</summary><div id="unassigned"></div>
<p><b>CtINO80ΔN 8 h · Drosophila histones · mock sensitivity across all chromosomes</b></p>
<p>How often does switching between <code>mock_dmsc_kpni_lowad</code> and <code>mock_dmsc_lowad</code> change the classification at |Δ| ≤ 5 bp? Each track is compared with the same Ct dyad. Only sites with both distances enter the counts. Both comparisons are hypothetical and excluded from ranking.</p>
<div id="sensitivity"></div><div class="row"><button id="extraCsv">Export 8 h sensitivity</button><button id="controlKey">Export control key</button><span>Review sheet for all 28 reactions and eight mocks. Confirmation fields are blank.</span></div></details>
<details id="dna"><summary>Reference DNA · 1,500 bp insert and restriction sites</summary><div id="insert"></div></details>
<details id="screen"><summary>CtINO80ΔN screen · Drosophila histones · 0–10 bp thresholds</summary>
<p><span id="results"></span> Changing these controls updates the main alignment. Both span selectors stay linked. Span is the maximum minus the minimum dyad coordinate. Adding both 8 h tracks tests positional agreement. Only the four 4 h filename matches contribute mock gaps.</p>
<div class="row"><label>Ct conditions<select id="screenSet"><option value="4">Four 4 h tracks</option><option value="6">All six tracks</option></select></label>
<label>Maximum span (bp)<select id="span"><option>0</option><option>2</option><option>3</option><option selected>5</option><option>10</option></select></label>
<label>Paired mock gaps<select id="keep"><option value="">All candidates</option><option value="near">Any ≤5 bp</option><option value="far">All &gt;5 bp</option></select></label>
<label class="grow">Ranked Ct results<select id="targets"></select></label><b id="total"></b><button id="screenCSV">Screen CSV</button><button id="mapCt">View Ct ranking</button></div><p id="anchors"></p>
</details>
<details><summary>How to read the comparison</summary>
<div class="guide"><p><b>Matching locations.</b> The Atlas locus menu follows Rank by. It lists the leading windows, then remaining ranked atlas centres and unranked bookmarks. Ranks are genome-wide, including when the list is restricted to one chromosome. Only exact centres carry an atlas ID. The strip uses all selected calls on each chromosome, including loci outside the atlas. A group extends only as far as the maximum span allows, measured from the first to the last dyad. By default, the highest-ranked window is kept first and weaker overlapping windows are skipped. Select All windows in Ranked list to inspect those alternatives. The marker uses the lower middle coordinate. Mapped Ct screen results keep the four-track anchor even when both 8 h tracks are added. If marks coincide at screen resolution, the highest rank appears on top. Open Ranked list to inspect them individually.</p>
<p><b>Evidence.</b> Agreement ranks use genomic dyads across the selected conditions. A shared control is a provisional reference for several tracks. In MT, selecting Chd1 enables its provisional shared control unless you restrict the mock scope. Unpaired tracks never contribute a mock gap. A large gap may reflect a missing call. Colour shows rank within the selection. It cannot establish statistical confidence or nucleosome movement.</p>
<p><b>Coordinates.</b> Positions are 1-based on sacCer3. The vertical line marks the reference dyad in One location mode. It marks the selected base in other views. A pale band spans ±73 bp around that line and dashed boundaries mark the 1,500 bp insert when visible. Blue bars show SGD genes. The reference does not confirm the clone sequence.</p>
<p><b>One location.</b> Use the same DNA locus for the MT comparison. The window lists dyad locations by the number of supporting conditions. It keeps a call exactly at the centre when available. Otherwise it starts with the most supported dyad. Equal counts favour the closest position to the centre, then the lower coordinate. Each condition contributes its nearest dyad within tolerance once. Mock filters affect the mock markers only. Choose either coordinate to change the reference. Each tolerance is an inclusive ± distance from that fixed coordinate across tracks. Mock choices are sorted by the number of conditions in tolerance, with ties favouring the smaller absolute gap. Zero requires the same base. The separate distance slider uses each row’s actual dyad and mock. The core band and 1,500 bp insert follow the selected reference dyad. A dash means no mock passed the filters or the track has no assigned control. Reuse of a shared mock does not provide independent support. Final selection awaits read counts.</p>
<p><b>All pairs in window.</b> Both centres must be visible in this view. The slider filters absolute distance in 1 bp steps, including both endpoints. Equal limits select one exact distance. A window of N bases spans at most N − 1 bp between centres. Select Aligned dyads only to use the Match and Max span rules with at least two contributing conditions. Each row represents one possible pairing, not an observed displacement. Genome ranks use separate controls.</p>
<p><b>Each row has its own reference.</b> Select the remodeler call closest to the chosen base on that chromosome. By default, find the nearest call in its assigned mock relative to that remodeler dyad. In MT pairs, the search considers every assigned call in the chosen range. Ties use the lower coordinate. A negative Δ places mock to the left. Arrows mark off-screen calls. Large gaps do not establish movement of the same nucleosome.</p>
<p><b>Histones and DNA.</b> All six CtINO80ΔN conditions (4 h and 8 h) use Drosophila histones (dm) on yeast DNA. Ct identifies the fungal remodeler. All coordinates use the yeast sacCer3 reference. The other series use yeast (sc, including the separately labelled scz track) or human (hs) histones. Choose All to compare positions across histone sources. A shared dyad or a difference across these groups cannot isolate the effect of the enzyme or the histones.</p>
<p><b>Controls.</b> The four Ct 4 h pairs match by filename, including dm_sc, assembly degree and concentration. Histone identity alone cannot assign either extra mock to an 8 h sample. Other lowad tracks use the shared sc or hs control provisionally. U indicates no time suffix. Shared controls do not establish identical incubation times or independent replicates. The two 8 h samples and RSC scz lack an assigned control. No mock track has a mitochondrial call, so chrM has no paired gaps.</p>
<p><b>Reading the plot.</b> Combine adds or removes remodelers. Solo selects one enzyme. Changing a filter, span or ranking opens the first qualifying window in the active scope. Max span 0 bp requires all contributing dyads to coincide at one base. Choose All conditions to require every eligible track. Overlap allows a subset. The gap to mock and the width of the viewing window are separate measurements. Top by remodeler scores the selected conditions for each enzyme separately using the active filters and ranking metric. Each eligible remodeler applies after row filters. Check the names excluded from the search. All restores the group for the selected histones. Use the chromosome strip, click a position in a track or search by gene, candidate ID or coordinate. Click the row label for filenames and the inferred 147 bp core. At wide zoom, overlapping ticks merge. A 5 bp gap is an exploratory cutoff. Missing high-confidence calls cannot rule out weaker signal.</p></div>
</details>
<details><summary>Track inventory and source files</summary><div class="row"><button id="allCalls">All calls · CSV</button><button id="someCalls">Visible track calls · CSV</button><small>BED exports contain the three coordinate fields.</small></div><div id="inventory"></div></details>
<footer id="source"></footer>
</div>
</section>
</div></main>
<script type="module">(${createFullscreenControl.toString()})(document,window);(${startExplorer.toString()})(${dyadModel.toString()},${readReference.toString()});</script>
</body></html>`;
