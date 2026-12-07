import { workspaceNavigation, WORKSPACE_SHELL_CSS } from "./dashboard-tabs.mjs";
import { DASHBOARD_BUILD_VERSION } from "../lib/dashboard-version.ts";
import { createDisplayUpdateMonitor } from "../lib/display-updates.ts";

// Public protocol definitions from the reviewed baseline and staged plans.
// Exact scientific files, seed manifests and runtime identifiers stay private.
export const BOUND_GUARD_DEFINITIONS = Object.freeze([
  Object.freeze(["Protein core RMSD", "≤ 0.65 nm", "Displacement from the preserved protein reference after alignment."]),
  Object.freeze(["Interchain contact retention", "≥ 0.70", "Fraction of reference contacts retained between histone chains."]),
  Object.freeze(["Minimum intrachain retention", "≥ 0.85", "The lowest reference-contact retention among individual histone chains."]),
  Object.freeze(["Duplex RMS distance change", "≤ 0.30 nm", "Root-mean-square change in the monitored duplex distances."]),
  Object.freeze(["Maximum bond deviation", "≤ 0.25 nm", "Largest monitored bond-length deviation from its reference."]),
  Object.freeze(["Maximum base-pair distance", "≤ 1.20 nm", "Largest monitored base-pair distance, including artificial linkers."]),
]);

const guardRows = BOUND_GUARD_DEFINITIONS.map(([name, limit, meaning]) =>
  `<tr><th scope="row">${name}</th><td>${limit}</td><td>${meaning}</td></tr>`).join("");

// Embedded in the protected page; actual observations arrive through its existing feed.
export function designValidationSummary(value) {
  if (!value || value.version !== 1 || value.dt_fs !== 1 || value.sample_interval_steps !== 20
    || value.force_pN !== 0 || typeof value.budget_approved !== "boolean"
    || !Array.isArray(value.models) || value.models.length !== 2) return null;
  const names = {exact_601: "601 model", matched_control: "1KX5-sequence control"};
  const rows = ["exact_601", "matched_control"].map(id => {
    const found = value.models.filter(row => row?.id === id);
    if (found.length !== 1) return null;
    const row = found[0];
    if (!Number.isInteger(row.step) || !Number.isInteger(row.cap) || row.cap < 20
      || row.cap > 100000 || row.cap % 20 || row.step < 0 || row.step > row.cap || row.step % 20
      || !["prepared", "running", "stopped", "completed"].includes(row.status)
      || (!value.budget_approved && row.status !== "prepared")) return null;
    if (row.status === "prepared") {
      if (row.step !== 0 || row.guards_pass !== null || row.recorded_at != null) return null;
    } else if (typeof row.guards_pass !== "boolean" || !Number.isFinite(Date.parse(row.recorded_at))
      || (row.status === "stopped") !== (row.guards_pass === false)
      || (row.status === "completed" && row.step !== row.cap)
      || (row.status === "running" && row.step === row.cap)) return null;
    return {id, label: names[id], step: row.step, cap: row.cap, percent: row.step / row.cap * 100,
      status: row.status, statusLabel: {prepared: "Queued", running: "Recording", stopped: "Stopped", completed: "Complete"}[row.status],
      timePs: row.step * value.dt_fs / 1000, durationPs: row.cap * value.dt_fs / 1000,
      samples: row.cap / value.sample_interval_steps + 1};
  });
  if (rows.some(row => row == null) || (rows[1].status !== "prepared" && rows[0].status !== "completed")) return null;
  const accounting = value.accounting;
  const budget = value.budget_approved && accounting && Number.isInteger(accounting.prior_charged_steps_per_model)
    && accounting.prior_charged_steps_per_model >= 0 && accounting.prior_charged_steps_per_model <= 600
    && accounting.component_budgets_unchanged === true && rows[0].cap === rows[1].cap
    && accounting.cumulative_cap_steps_per_model === accounting.prior_charged_steps_per_model + rows[0].cap
      ? {prior: accounting.prior_charged_steps_per_model, cap: accounting.cumulative_cap_steps_per_model} : null;
  if (accounting != null && !budget) return null;
  return {rows, budget, approved: value.budget_approved,
    total: rows.reduce((sum, row) => sum + row.step, 0), totalCap: rows.reduce((sum, row) => sum + row.cap, 0),
    intervalFs: value.sample_interval_steps * value.dt_fs,
    phase: !value.budget_approved ? "Validation data · budget review pending"
      : rows.some(row => row.status === "stopped") ? "Validation data · stopped for review"
      : rows.every(row => row.status === "completed") ? "Validation recordings complete"
      : rows.some(row => row.status === "running") ? "Validation data · recording" : "Validation data · prepared"};
}

export const EXPERIMENT_DESIGN_HTML = String.raw`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="robots" content="noindex,nofollow">
<meta name="spark-ui-build" content="${DASHBOARD_BUILD_VERSION}">
<title>SPARK BMC-LMU · Experiment Design</title>
<style>
:root{color-scheme:light;--paper:#f3d780;--panel:#f9e8b1;--ink:#4b1b31;--muted:#704153;--line:#bb985e;--accent:#71354f;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono",monospace;font-synthesis:none}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:120px}body{margin:0;background:var(--paper);color:var(--ink);font-size:14px;line-height:1.65}a{color:inherit;text-underline-offset:3px}a:hover{text-decoration-thickness:2px}a:focus-visible,summary:focus-visible{outline:3px solid var(--accent);outline-offset:4px}header{position:sticky;top:0;z-index:3;background:var(--paper);border-bottom:1px solid var(--line)}.header-inner{max-width:1240px;margin:auto;padding:15px 28px;display:flex;justify-content:space-between;align-items:center;gap:15px}.brand{font-weight:700;letter-spacing:.04em}.header-note{font-size:11px;color:var(--muted)}.workspace-tabs{max-width:1240px;margin:auto;display:flex;gap:6px;padding:0 28px}.workspace-tab{display:inline-flex;align-items:center;min-height:34px;padding:5px 17px;border:1px solid var(--line);border-bottom:0;border-radius:9px 9px 0 0;font-size:12px;text-decoration:none;white-space:nowrap}.workspace-tab[aria-current="page"]{background:var(--panel);box-shadow:inset 0 3px var(--ink);font-weight:700}#tab-nucleosome-c{background:#432039;color:#efd9e9;border-color:#6a3855}.workspace-tab:hover{filter:brightness(1.04)}
main{max-width:1240px;margin:auto;padding:38px 28px 50px}.eyebrow{font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--muted)}h1{font-size:clamp(27px,4vw,44px);line-height:1.15;letter-spacing:-.055em;margin:10px 0 16px}h2{font-size:20px;line-height:1.35;letter-spacing:-.035em;margin:0 0 15px}h3{font-size:14px;line-height:1.5;margin:0 0 9px}p{margin:0 0 14px}.intro{max-width:890px;font-size:15px}.facts{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:26px 0}.fact{padding:18px 20px;border:1px solid var(--line);border-radius:9px;background:var(--panel)}.fact strong{font-size:28px;letter-spacing:-.04em;display:block;line-height:1.3}.fact span{font-size:11px;color:var(--muted)}.live{border:1px solid var(--line);border-left:4px solid var(--ink);border-radius:7px;padding:14px 18px;margin:0 0 26px;font-size:12px}.live-top{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}.live p{margin:5px 0 0}.connection{color:var(--muted);font-size:11px}.contents{display:flex;gap:8px 18px;flex-wrap:wrap;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:13px 0;margin-bottom:32px;font-size:11px}.section{scroll-margin-top:125px;margin:0 0 34px}.columns{display:grid;grid-template-columns:1fr 1fr;gap:16px}.card{background:var(--panel);border:1px solid var(--line);border-radius:9px;padding:20px;min-width:0}.card p:last-child{margin-bottom:0}.tag{display:inline-block;border:1px solid var(--line);border-radius:4px;padding:2px 7px;font-size:10px;letter-spacing:.03em;margin-bottom:11px}.callout{border-left:3px solid var(--accent);padding:5px 0 5px 15px;margin:17px 0;color:var(--muted)}.construct{margin:20px 0;background:var(--panel);border:1px solid var(--line);padding:22px;border-radius:9px}.dna{display:grid;grid-template-columns:30fr 147fr 30fr;gap:5px;align-items:stretch;text-align:center;font-size:11px}.dna div{border:1px solid var(--line);padding:11px 5px;border-radius:4px;display:flex;align-items:center;justify-content:center}.dna .core{background:var(--ink);color:var(--panel)}.histones{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin:15px 0 10px}.histones span{border:1px solid var(--ink);border-radius:20px;padding:3px 12px;font-size:11px}figcaption{font-size:11px;color:var(--muted);margin-top:12px}dl{margin:0}.condition{display:grid;grid-template-columns:1fr 1.2fr;gap:18px;padding:10px 0;border-bottom:1px solid var(--line)}.condition:last-child{border-bottom:0}dt{color:var(--muted)}dd{margin:0;font-weight:650}.table-wrap{overflow:auto;border:1px solid var(--line);border-radius:9px;background:var(--panel)}table{width:100%;border-collapse:collapse;text-align:left;font-size:12px}th,td{padding:12px 15px;vertical-align:top;border-bottom:1px solid var(--line)}thead th{font-size:10px;letter-spacing:.04em;text-transform:uppercase;background:#eed18a}tbody th{font-weight:650}tr:last-child>th,tr:last-child>td{border-bottom:0}.measurements{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:18px}.measurements .card{padding:17px}.steps{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:1fr 1fr;gap:15px}.steps li{border:1px solid var(--line);border-radius:9px;padding:19px;background:var(--panel)}.step-label{font-size:10px;text-transform:uppercase;letter-spacing:.065em;color:var(--muted);display:block;margin-bottom:9px}.steps p{font-size:12px}.formula{font-size:15px;font-weight:650;padding:12px 15px;border:1px solid var(--line);border-radius:5px;margin:12px 0;overflow-wrap:anywhere}.refs{font-size:12px;display:grid;gap:9px;padding-left:20px}details{border:1px solid var(--line);border-radius:7px;padding:14px 18px;margin-top:15px}summary{font-weight:650;cursor:pointer}details p{margin-top:12px;font-size:12px}.small{font-size:12px;color:var(--muted)}footer{border-top:1px solid var(--line);padding-top:19px;font-size:11px;color:var(--muted);display:flex;gap:16px;justify-content:space-between;flex-wrap:wrap}
@media(max-width:700px){body{font-size:13px}.header-inner{padding:11px 14px}.brand{font-size:12px}.header-note{font-size:10px}.workspace-tabs{padding:0 12px}.workspace-tab{font-size:10px;min-height:29px;padding:4px 12px}main{padding:25px 15px 35px}.intro{font-size:13px}.facts{gap:7px;margin:21px 0}.fact{padding:11px 10px}.fact strong{font-size:23px}.fact span{font-size:9px}.columns,.steps,.measurements{grid-template-columns:1fr}.card{padding:17px}h2{font-size:18px}.section{margin-bottom:28px}.construct{padding:13px}.dna{font-size:9px}.dna div{padding:10px 3px}.histones span{padding:2px 9px;font-size:10px}.contents{gap:8px 14px}.condition{gap:12px}.table-wrap table{font-size:11px}th,td{padding:10px}.live{padding:12px}.live-top{gap:5px}.guard-table th:first-child{min-width:130px}.guard-table td:nth-child(2){white-space:nowrap}.guard-table td:last-child{min-width:170px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}@media print{header,.contents,.live{position:static}body{background:#fff;color:#311222}.card,.fact,.construct,.steps li,.table-wrap{break-inside:avoid;background:#fff}.section{break-inside:auto}header,.contents{display:none}main{padding:0}.small,figcaption{color:#4b1b31}a{overflow-wrap:anywhere}}

.design-validation{border:1px solid var(--line);border-radius:9px;background:var(--panel);padding:18px;margin:16px 0}
.design-validation-runs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
.design-validation-run{min-width:0;display:grid;gap:6px}.design-validation-title,.design-validation-stats{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12px}
.design-validation-title strong{overflow-wrap:anywhere}.design-validation-stats{color:var(--muted);font-size:11px}
.design-validation-track{height:7px;background:#ddca97;border:1px solid var(--line);border-radius:8px;overflow:hidden}.design-validation-fill{height:100%;background:#286d4e;max-width:100%}
.design-validation-plan{margin-top:16px}.design-validation-plan dd{overflow-wrap:anywhere}.design-validation-phase{font-weight:700;margin-bottom:12px}
@media(max-width:700px){.design-validation{padding:13px}.design-validation-runs{grid-template-columns:1fr;gap:15px}.design-validation-plan .condition{grid-template-columns:1fr;gap:2px}}
${WORKSPACE_SHELL_CSS}
.design-scroll{min-width:0;min-height:0;overflow-x:hidden;overflow-y:auto;scrollbar-gutter:stable;overscroll-behavior:contain;scroll-padding-top:16px;scroll-behavior:smooth;padding:0 10px 22px 0;scrollbar-color:var(--muted) var(--paper)}
.design-scroll:focus-visible{outline:2px solid var(--accent);outline-offset:3px}.design-scroll>.eyebrow{margin-bottom:12px}.section{scroll-margin-top:16px}
@media(prefers-reduced-motion:reduce){.design-scroll{scroll-behavior:auto}}@media print{.design-scroll{overflow:visible;display:block;padding:0}.title-row{margin-bottom:20px}}
</style></head>
<body data-workspace="experiment-design">
<header><div class="header-inner"><div class="brand">SPARK BMC-LMU</div><span class="header-note">Experiment Design // Study Protocol</span></div>${workspaceNavigation("experiment-design")}</header>
<main id="experiment-design" aria-labelledby="tab-experiment-design">
<div class="title-row"><h1>Experiment design</h1></div>
<div class="design-scroll" id="design-scroll" tabindex="0" aria-label="Experiment design details">
<div class="eyebrow">Nucleosome-C · Methods and study design</div>
<p class="intro">Widom 601 DNA and the original 1KX5-sequence control each wrap around the same eight-histone model. The study compares their response in zero-force baselines, intrinsic-component controls, and <a href="#force-scouts">six exploratory force scouts</a>. Dense calibration recordings and numerical checks support the interpretation of those runs.</p>
<div class="facts" aria-label="Core experimental elements"><div class="fact"><strong>207 bp</strong><span>147-bp core + two 30-bp linkers</span></div><div class="fact"><strong>8 histones</strong><span>Two copies each of H3, H4, H2A and H2B</span></div><div class="fact"><strong>3 pairs</strong><span>A, B and C · seed-matched between constructs</span></div></div>
<aside class="live" aria-label="Latest study observation"><div class="live-top"><strong id="design-live-phase">Checking the latest study observation…</strong><span class="connection" id="design-connection" role="status">Feed connecting</span></div><p id="design-live-summary">Protocol definitions remain available while the live feed loads.</p><p class="small"><a href="/nucleosome">Open Nucleosome-C for progress and checkpoint history →</a></p></aside>
<nav class="contents" aria-label="Experiment contents"><a href="#constructs">Constructs</a><a href="#conditions">Conditions &amp; models</a><a href="#replicas">Replica design</a><a href="#measurements">Measurements &amp; guards</a><a href="#validation-data">Validation data</a><a href="#stages">Stages &amp; gates</a><a href="#continuity">Continuity</a><a href="#references">References &amp; interpretation</a></nav>

<section class="section" id="constructs"><h2>01 / Constructs and the comparison</h2><div class="columns"><article class="card"><span class="tag">601 nucleosome</span><h3>Widom 601 positioning core</h3><p>147 bp of 601 core DNA; core GC fraction <strong>56.46%</strong>. The sequence-specific coarse-grained base positions were prepared on the validated 1KX5-derived scaffold. This is not a claim of an experimental 601 structure.</p></article><article class="card"><span class="tag">Control nucleosome</span><h3>Original 1KX5 core sequence</h3><p>147 bp of control core DNA; core GC fraction <strong>40.82%</strong>. The core differs from 601 while the linker protocol and histone composition are shared. This control is <strong>not GC matched</strong> and is not assumed to be a weak binder.</p></article></div>
<figure class="construct"><div class="dna" aria-label="DNA construct: 30 base-pair left linker, 147 base-pair core, 30 base-pair right linker"><div>30 bp<br>left linker</div><div class="core">147-bp nucleosome core</div><div>30 bp<br>right linker</div></div><div class="histones" aria-label="Shared histone octamer"><span>H3</span><span>H3</span><span>H4</span><span>H4</span><span>H2A</span><span>H2A</span><span>H2B</span><span>H2B</span></div><figcaption>Schematic of the shared design. Both constructs retain the same artificial linkers and all eight flexible histones. The linkers are modelling handles, not a complete experimental pulling construct.</figcaption></figure>
<p class="small">Each bound model contains 6,944 particles: 5,704 protein sites and 1,240 DNA sites, including 2,866 virtual sites. Original particle maps, exclusions and virtual-site definitions are preserved.</p></section>

<section class="section" id="conditions"><h2>02 / Fixed conditions and force models</h2><div class="columns"><div class="card"><dl><div class="condition"><dt>Temperature</dt><dd>300 K</dd></div><div class="condition"><dt>Integrator</dt><dd>LangevinMiddle</dd></div><div class="condition"><dt>Friction</dt><dd>1 ps⁻¹</dd></div><div class="condition"><dt>Integration timestep</dt><dd>1 fs</dd></div><div class="condition"><dt>Baseline pulling force</dt><dd>0 pN</dd></div><div class="condition"><dt>Boundary / execution</dt><dd>Nonperiodic · CPU, 4 threads</dd></div></dl></div><article class="card"><h3>The original Hamiltonians are retained</h3><p><strong>Protein:</strong> AWSEM coarse-grained histones with the original local, packing and native-contact terms and common protein reference.</p><p><strong>DNA:</strong> sequence-dependent 3SPN.2C bonded geometry, stacking, base pairing, cross-stacking, excluded-volume and electrostatic terms.</p><p><strong>Protein–DNA:</strong> the original audited excluded-volume and electrostatic interactions. No new stabilizer, rigid octamer or restraint is introduced by this study design.</p><p class="small">The retained screening lengths differ between interaction terms; they must not be presented as one verified experimental salt concentration.</p></article></div></section>

<section class="section" id="replicas"><h2>03 / The six-run baseline</h2><div class="table-wrap"><table><caption class="sr-only" style="text-align:left;padding:12px 15px">Three pre-recorded seed pairs, two constructs per pair</caption><thead><tr><th>Pair</th><th>601</th><th>1KX5-sequence control</th><th>Maximum per run</th></tr></thead><tbody><tr><th scope="row">A</th><td>601 A</td><td>Control A</td><td>100,000 steps · 100 ps</td></tr><tr><th scope="row">B</th><td>601 B</td><td>Control B</td><td>100,000 steps · 100 ps</td></tr><tr><th scope="row">C</th><td>601 C</td><td>Control C</td><td>100,000 steps · 100 ps</td></tr></tbody></table></div><p class="callout">A/B/C use three distinct, pre-recorded seed streams; the same seed is matched between the two constructs within each pair. A native-checkpoint continuation remains part of its original replica, not an additional independent sample.</p><p>Each branch starts from its reviewed healthy minimum and ends at its original cap or a scientific guard stop. All six caps sum to <strong>600 ps / 0.6 ns</strong>. Runs execute sequentially in one MD slot. Exact seeds, inputs, references and System hashes are frozen in the scientific manifest.</p><article class="card" aria-label="Why three control replicas"><h3>Why three control replicas?</h3><p>There is one control run for each planned 601 replica: A is compared with A, B with B, and C with C. This keeps the comparison balanced across the three pre-recorded seed pairs. The control DNA sequence stays the same; A/B/C vary the stochastic start, not the identity of the control.</p><p><strong>Why three seeds?</strong> The reviewed plan chose a bounded exploratory allocation to reveal obvious run-to-run variation, seed dependence and guard-stop outcomes without relying on a single trajectory. Three was not established as sufficient by a statistical power calculation. It does not demonstrate convergence or accurately resolve rare-event rates; stronger population or force claims would require a separately justified sampling design.</p></article>
<p class="small">The earlier exploratory pilots are historical evidence and are not counted as these six replicas. A scientific guard stop is terminal; failed replicas are retained rather than replaced until one passes.</p></section>

<section class="section" id="measurements"><h2>04 / What is measured, and what stops a branch?</h2><div class="measurements"><article class="card"><h3>DNA</h3><p>Duplex and bond geometry, base-pair distances, and core versus left/right linker behaviour. Opening coordinates must be validated against actual DNA–histone contact loss; linker fraying alone is not core unwrapping.</p></article><article class="card"><h3>Every histone</h3><p>Per-chain internal deformation and native contacts for both copies of H3, H4, H2A and H2B, with body/tail contributions. Separate whole-assembly movement from independently aligned internal change.</p></article><article class="card"><h3>Interfaces and coupling</h3><p>Interhistone contacts, dimers, the H3–H3 seam, dimer–tetramer interfaces and DNA contacts to each histone. Compare matched times and retain the number of replicas still observed.</p></article></div>
<div class="table-wrap guard-table"><table><thead><tr><th>Original bound-state guard</th><th>Allowed value</th><th>Meaning</th></tr></thead><tbody>${guardRows}</tbody></table></div><p class="callout">The six scalar guards are checked every <strong>20 steps / 20 fs</strong>, together with finite-state checks. Any original guard failure terminates that molecular branch. The 1.20-nm distance limit is a structural guard, not a rupture force.</p><p>Predeclared descriptive landmarks are <strong>10, 25, 50 and 100 ps</strong>, with 50 ps as the initial primary descriptive comparison. Preserve shared trajectory prefixes, guard type/time and censored denominators. Replicas, rather than dense saved frames, are the independent sampling units.</p></section>

<section class="section" id="validation-data"><h2>05 / Validation data and opening criteria</h2>
<p>Additional zero-force recordings of the two bound models provide dense coordinates for opening, contact-map and artifact/noise validation. Each uses its own original System, particle map and reviewed starting coordinates, with a fresh diagnostic seed. The completed A/B/C replica cohorts remain separate.</p>
<div id="design-validation" class="design-validation" hidden aria-label="Verified validation recording plan and progress"><p class="design-validation-phase" id="design-validation-phase"></p><div class="design-validation-runs" id="design-validation-runs"></div><dl class="design-validation-plan"><div class="condition"><dt>Coordinate sampling</dt><dd id="design-validation-cadence"></dd></div><div class="condition"><dt>Target per model</dt><dd id="design-validation-target"></dd></div><div class="condition"><dt>Cumulative allowance per model</dt><dd id="design-validation-budget"></dd></div></dl><p class="small" id="design-validation-source"></p></div>
<p id="design-validation-awaiting" class="small">The reviewed allocation and dated saved-step progress load from the protected study feed.</p>
<p>The models run sequentially at zero pulling force with the original 1-fs timestep, 300-K thermostat and all six original guards. Coordinates retain float64 precision and original particle indices. Sampling includes the initial state and every guard boundary; scalar guard logs alone cannot reconstruct a contact map.</p>
<p>Each model keeps its previous qualification charges on the same cumulative ledger. Warm-up, retries, unused and unconfirmed reservations all remain charged. The approved recording block has no extra warm-up or retry allowance, and the existing component budgets are unchanged. A failed initial or later guard is retained and stops the recording before any further integration; stopped data remain censored observations.</p>
<div class="columns"><article class="card"><h3>Separate contact exchange from opening</h3><p>Measure native-contact retention alongside current contact occupancy and replacement-residue contacts. Assess core DNA shape, radius and extension separately from histone deformation. Native-contact loss alone is nonspecific; linker or handle motion alone cannot establish core opening. A zero reference-contact denominator is N/A.</p></article><article class="card"><h3>Validate the opening criteria</h3><p>Use physically qualified intact and opened benchmarks, dense coordinates, and persistence checks that account for correlated noise. Preserve gaps in the observations. Freeze contact and extension criteria prospectively, along with limits on protein change, before selecting refinement runs or comparing held-out outcomes.</p></article></div>
<p class="callout">These initial recordings are transient and may be guard-censored. They do not establish an equilibrium thermal null, a qualified opened state or a calibrated kinetic clock. Thermal motion can occur on both sides of the operational protein-contact threshold; that stop condition does not classify DNA opening, histone damage or denaturation. Dense saved frames remain correlated observations within a trajectory.</p>
</section>

<section class="section" id="stages"><h2>06 / Pipeline and decision gates</h2><p>These stages follow their prerequisites in order.</p>
<ol class="steps">
<li><span class="step-label">After all six bound branches are terminal</span><h3>Intrinsic components</h3><p>Build free 601 DNA, free control DNA and one shared apo histone octamer. Free DNA needs its own unwrapped sequence-dependent preparation; detached wrapped coordinates are not an equilibrated free-DNA reference. Verify original force terms, topology, exclusions, virtual sites and applicable component guards.</p><p><strong>Why these three component controls?</strong> Free 601 and free control DNA separate intrinsic DNA response from DNA–histone coupling. The shared apo octamer measures protein drift without DNA; the identical histone model needs one shared protein-only cohort. These are three component types, each with its own three planned replicas.</p><p><strong>≤600 total technical steps per system</strong>, including warm-up. Then three scientific replicas per component: <strong>9 controls</strong>, each capped at 100 ps, with fresh disjoint seeds. Absent-component guards are N/A.</p></li>
<li><span class="step-label">After component and apparatus readiness</span><h3>Clamp qualification</h3>
<p>Verify force and energy derivatives, units, equal and opposite loading, fixed-axis torque, handle weights, work accounting, centre-of-mass removal and continuation from each model’s own native state. Each original System keeps its cumulative qualification ledger.</p>
<div class="formula">U = −F(z<sub>R</sub> − z<sub>L</sub>)</div>
<p>Each terminal DNA handle contains ten equal-weight, mass-bearing sites. The clamp applies a force of magnitude F to each handle in opposite directions along the fixed laboratory axis. The tether tension is F. One pN converts to 0.602214076 kJ mol⁻¹ nm⁻¹.</p>
<p>Each run uses 10 ps of loading, an 80 ps hold at target tension, and 10 ps of unloading. Update the load every 20 fs and record the applied force, handle separation and accumulated work. These checks establish how the clamp behaves numerically. Opening labels require separate physical validation.</p></li>
<li id="force-scouts"><span class="step-label">After numerical qualification</span><h3>Six exploratory force scouts</h3>
<p>Run Widom 601 followed by the matched 1KX5-sequence control at each of <strong>2, 5 and 12 pN</strong>, in ascending order. Each scout starts from its construct’s qualified coordinates with its own seed. All six use the same clamp protocol, all eight flexible histones, and the original guards. The cap is <strong>100,000 steps (100 ps) per scout</strong> and 600,000 steps across all six. Save full coordinates at the start and every 20 steps.</p>
<p><strong>Why these loads?</strong> The 2 pN run probes response to a small load relative to the zero-force baseline. At 5 pN we look for a clearer response at an intermediate load. The 12 pN run tests whether stronger perturbation changes DNA contacts while the histone core remains within its guards. The three values are exploratory targets. The papers below motivate the range of responses to look for.</p>
<p><strong>What to compare.</strong> Within each force, compare the two constructs at shared points in loading, hold and unloading. Track end-specific histone–DNA contacts, replacement contacts and core extension alongside linker motion, histone deformation and interhistone contacts. Retain the trajectory prefix and reason if a scout stops. A stop holds the following scouts for review.</p>
<p>There is one trajectory per construct and force. Its dense frames are correlated. These runs can identify candidate responses and failure modes for follow-up. Opening labels remain unvalidated, and refinement and held-out runs remain blocked. See <a href="/nucleosome#force-scout-panel">force scout progress</a> for saved steps and stops.</p></li>
<li><span class="step-label">After physical validation and discovery review</span><h3>Refinement and held-out tests</h3>
<p>Advance only if validated opening and an acceptable protein-change band support a shared force window. At most 12 additional discovery scouts may be selected after review. Freeze up to three shared nonzero forces, opening criteria, protein-change band, analysis, landmarks and independent seeds before viewing held-out outcomes.</p>
<p>Held-out capacity is up to 18 bound and 18 free-DNA runs. The combined <strong>69-row / 6.9-ns ceiling</strong> is conditional capacity. Moving-trap stiffness and velocity remain unselected.</p></li>
</ol></section>

<section class="section" id="continuity"><h2>07 / Continuity, backups and independent operation</h2><div class="columns"><article class="card"><h3>One continuous replica stream</h3><p>Complete local checkpoints are written, fsynced and verified at intervals of no more than <strong>1,000 steps / 1 ps</strong>. Reviewed recovery uses the native checkpoint and its RNG state. Independent native-state verification checks a resumed stream before onward integration.</p><p>A continuation preserves its own model, seed, references, guard thresholds and cap, using its own native RNG state. The dense diagnostic recordings begin as separately reviewed fresh streams from original coordinates; completed qualification or replica RNG states are not reused.</p></article><article class="card"><h3>Computation and private research storage</h3><p>The owner-only research Library is the permanent home for scientific data and recovery records. Files needed for active computing remain locally available. Local saved checkpoints and independently verified backup receipts describe separate states. Website, browser and storage transport availability do not gate locally durable integration.</p><p>Scientific, integrity and local-storage failures remain stop conditions. A separate <strong>150-minute cloud-controller communication lease</strong> must remain valid; the website never renews it. Storage admission preserves the original 2-GiB reserve plus the reviewed checkpoint and dense-data envelopes.</p></article></div></section>

<section class="section" id="references"><h2>08 / Basis papers and interpretation</h2>
<p>These short coarse-grained trajectories describe structural responses in the model. Binding free energies, equilibrium opening populations and GC-dependent stiffness each require their own measurements. Quantitative rupture predictions also require a specified loading rate, a calibrated kinetic clock and a validated rupture criterion.</p>
<ul class="refs">
<li>The original crystal structure supplies the common scaffold and control DNA sequence. <a href="https://www.rcsb.org/structure/1KX5" target="_blank" rel="noopener noreferrer">Davey et al., PDB 1KX5 (2002)</a></li>
<li>Selection for high-affinity nucleosome positioning explains the choice of Widom 601. The matched construction holds histones and linkers fixed while the full core sequence changes. <a href="https://pubmed.ncbi.nlm.nih.gov/9514715/" target="_blank" rel="noopener noreferrer">Lowary and Widom, J. Mol. Biol. (1998)</a></li>
<li>Optical-tweezer measurements distinguish low-force DNA release from higher-force kinetic transitions. They motivate sampling multiple loads and keeping both force history and structural readouts. <a href="https://doi.org/10.1073/pnas.0607526103" target="_blank" rel="noopener noreferrer">Mihardja et al., PNAS (2006)</a></li>
<li>Force and fluorescence measurements show that DNA flexibility can direct which end unwraps. This motivates tracking each end separately. <a href="https://doi.org/10.1016/j.cell.2015.02.001" target="_blank" rel="noopener noreferrer">Ngo et al., Cell (2015)</a></li>
<li>Coarse-grained free-energy calculations examine tension-dependent unwrapping with 3SPN.2C DNA and AICG proteins. The scouts use AWSEM histones and probe short trajectories under a defined clamp history. <a href="https://doi.org/10.1021/acscentsci.6b00201" target="_blank" rel="noopener noreferrer">Lequieu et al., ACS Cent. Sci. (2016)</a></li>
<li>The DNA model accounts for sequence-dependent equilibrium geometry. The OpenAWSEM/Open3SPN2 framework supplies the simulation implementation. <a href="https://doi.org/10.1063/1.4897649" target="_blank" rel="noopener noreferrer">Freeman et al., J. Chem. Phys. (2014)</a> · <a href="https://doi.org/10.1371/journal.pcbi.1008308" target="_blank" rel="noopener noreferrer">Lu et al., PLOS Comput. Biol. (2021)</a></li>
</ul>
<details><summary>How comparisons stay interpretable</summary><p>Match force histories, simulated times and reference definitions. Report guard stops and the number of branches still observed. Binding free energy requires sampling the appropriate bound and free ensembles. Freeze the confirmation criteria before viewing the held-out results.</p></details>
</section>
<footer><span>Reviewed baseline, staged plans and validation protocol</span><span id="design-checked">Live observations load independently · Europe/Berlin</span></footer>
</div></main><script>
(function(){
  'use strict';
  var data=null,busy=false,failed=false,nf=new Intl.NumberFormat('en-GB');
  var $=function(id){return document.getElementById(id)};
  var validationSummary=(${designValidationSummary.toString()});
  var labels={'601-A':'601 A','control-A':'Control A','601-B':'601 B','control-B':'Control B','601-C':'601 C','control-C':'Control C'};
  var phases={audit:'Input and terminal audit',baseline:'Zero-force bound replicas',components:'Standalone components',pulling:'Clamp discovery',heldout:'Held-out confirmation',conclusions:'Final comparison'};
  function stamp(value){return new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(value))}
  function render(){
    if(!data)return;
    var phase=data.stages.find(function(s){return s.state==='in_progress'||s.state==='guard_stop'}),current=data.jobs.find(function(j){return j.status==='checkpoint'||j.status==='guard_stop'});
    var terminal=data.jobs.every(function(job){return job.status==='completed'||job.status==='guard_stop'});
    var control=(data.controls||[]).find(function(job){return job.status==='checkpoint'||job.status==='guard_stop'});
    var validation=validationSummary(data.validation_data);
    $('design-live-phase').textContent=validation?validation.phase:'Latest phase: '+(phase?(phases[phase.id]||phase.id):'Review study status');
    var summary=current?labels[current.id]+': '+nf.format(current.step)+' saved steps. ':terminal?'All bound branches are terminal. ':'Awaiting the next bound branch. ';
    if(control)summary=control.id.replace('apo-','Apo ').replace('free-601-','601 DNA ').replace('free-control-','Control DNA ')+': '+nf.format(control.step)+' saved steps. ';
    if(validation){
      summary=validation.rows.map(function(row){return row.label+': '+nf.format(row.step)+' / '+nf.format(row.cap)+' steps ('+row.statusLabel.toLowerCase()+')'}).join('; ')+'. ';
      var completed=[];
      if(data.jobs.length===6&&data.jobs.every(function(job){return job.status==='completed'}))completed.push('Six bound baselines complete');
      if(data.controls&&data.controls.length===9&&data.controls.every(function(job){return job.status==='completed'}))completed.push('nine component controls complete');
      if((data.activities||[]).some(function(item){return item.label==='Stage D: numerical qualification'&&item.state==='complete'}))completed.push('numerical qualification complete');
      if(completed.length)summary+=completed.join('; ')+'. ';
      $('design-validation').hidden=false;$('design-validation-awaiting').hidden=true;
      $('design-validation-phase').textContent=validation.phase;
      var container=$('design-validation-runs');container.replaceChildren();
      validation.rows.forEach(function(row){
        var article=document.createElement('article');article.className='design-validation-run';article.dataset.model=row.id;
        var title=document.createElement('div');title.className='design-validation-title';
        var name=document.createElement('strong');name.textContent=row.label;var status=document.createElement('span');status.textContent=row.statusLabel;title.append(name,status);
        var track=document.createElement('div');track.className='design-validation-track';track.setAttribute('role','progressbar');track.setAttribute('aria-label',row.label+' saved steps');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax',String(row.cap));track.setAttribute('aria-valuenow',String(row.step));
        var fill=document.createElement('div');fill.className='design-validation-fill';fill.style.width=row.percent+'%';track.append(fill);
        var stats=document.createElement('div');stats.className='design-validation-stats';var steps=document.createElement('span');steps.textContent=nf.format(row.step)+' / '+nf.format(row.cap)+' steps';var time=document.createElement('span');time.textContent=nf.format(row.timePs)+' / '+nf.format(row.durationPs)+' ps';stats.append(steps,time);
        article.append(title,track,stats);container.append(article);
      });
      $('design-validation-cadence').textContent='Every '+nf.format(data.validation_data.sample_interval_steps)+' steps / '+nf.format(validation.intervalFs)+' fs, including the initial state';
      $('design-validation-target').textContent=validation.rows.map(function(row){return row.label+': '+nf.format(row.cap)+' steps / '+nf.format(row.durationPs)+' ps / '+nf.format(row.samples)+' samples'}).join('; ');
      $('design-validation-budget').textContent=validation.budget?nf.format(validation.budget.cap)+' cumulative steps = '+nf.format(validation.budget.prior)+' prior qualification + '+nf.format(validation.rows[0].cap)+' new data steps':validation.approved?'Cumulative allowance recorded with the approved plan':'Budget review pending';
      $('design-validation-source').textContent='Saved-step observation '+stamp(data.information_updated_at)+' · Berlin. Coverage and statistical validation are assessed separately.';
    }else{$('design-validation').hidden=true;$('design-validation-awaiting').hidden=false}
    $('design-live-summary').textContent=summary+'Source observation '+stamp(data.information_updated_at)+' · Berlin.';
    var stale=Date.now()-Date.parse(data.information_updated_at)>900000;
    $('design-connection').textContent=(failed?'Refresh failed':stale?'Feed update overdue':data.feed_mode==='automatic'?'Feed connected':'Saved snapshot');
    $('design-checked').textContent='Source updated '+stamp(data.information_updated_at)+' · Europe/Berlin';
  }
  async function refresh(){
    if(busy)return;busy=true;
    try{var response=await fetch('/api/nucleosome-progress?at='+Date.now(),{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});if(response.status===401){window.location.assign('/');return}if(!response.ok)throw new Error('Feed unavailable');var next=await response.json();if(!next.jobs||next.jobs.length!==6||!next.information_updated_at)throw new Error('Invalid progress');data=next;failed=false;render()}
    catch{failed=true;if(data)render();else{$('design-connection').textContent='Feed unavailable';$('design-live-summary').textContent='The live feed is unavailable. The reviewed definitions remain available; saved progress will appear when the feed returns.'}}
    finally{busy=false}
  }
  document.addEventListener('visibilitychange',function(){if(!document.hidden)refresh()});window.addEventListener('online',refresh);setInterval(function(){if(!document.hidden)refresh()},30000);setInterval(function(){if(!document.hidden)render()},15000);
  var loadedUiVersion=${JSON.stringify(DASHBOARD_BUILD_VERSION)};
  if(/^[a-f0-9]{24}$/.test(loadedUiVersion)){
    var attempt=null,key='spark-design-update-attempt';
    var monitor=(${createDisplayUpdateMonitor.toString()})({currentVersion:loadedUiVersion,
      loadVersion:async function(){var response=await fetch('/api/display-version?at='+Date.now(),{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});return response.ok?(await response.json()).version:null},
      canReload:function(){return !document.hidden},
      prepareReload:async function(){var response=await fetch('/api/nucleosome-auth?at='+Date.now(),{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});return response.ok&&(await response.json()).authorized===true},
      readAttempt:function(){try{return JSON.parse(window.sessionStorage.getItem(key))||attempt}catch{return attempt}},writeAttempt:function(value){attempt=value;try{window.sessionStorage.setItem(key,JSON.stringify(value))}catch{}},
      reload:function(version){var url=new URL(window.location.href);url.searchParams.set('_display_build',version);window.location.replace(url.toString())}});
    var check=function(){void monitor.check()};setInterval(check,30000);document.addEventListener('visibilitychange',check);window.addEventListener('online',check);check();
  }
  refresh();
})();
</script></body></html>`;

