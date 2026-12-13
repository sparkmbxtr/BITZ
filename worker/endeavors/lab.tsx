import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { structure6FML, type StructureGroup } from "./structure6fml";

type Parameter = {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  initial: number;
  direction: 1 | -1;
  help: string;
};

type ModuleDefinition = {
  id: string;
  kicker: string;
  title: string;
  short: string;
  hypothesis: string;
  experiment: string;
  anchor: string;
  readouts: string[];
  falsifier: string;
  phases: string[];
  parameters: Parameter[];
};

type Metric = { label: string; value: number; unit: string; color: string };
type Outcome = {
  probability: number;
  uncertainty: number;
  state: string;
  headline: string;
  mechanism: string;
  metrics: Metric[];
  stage: number;
};

const modules: ModuleDefinition[] = [
  {
    id: "M1",
    kicker: "Substrate atlas",
    title: "Genome-derived substrate atlas",
    short: "Sequence → directional positioning",
    hypothesis: "Genomic DNA mechanics encode distinct bendability and unwrapping profiles that INO80 can convert into directional positioning rules.",
    experiment: "Matched genomic sequences are reconstituted as octasomes or oriented hexasomes, then compared for dyad choice, stability, ATPase coupling, movement and histone retention.",
    anchor: "The 6FML structure places the motor at SHL −6 and the counter-grip at SHL −2/−3, giving sequence mechanics two spatially separated coupling points.",
    readouts: ["Dyad offset", "Coupling efficiency", "Dimer retention", "State enrichment"],
    falsifier: "After starting-state and binding controls, sequence class does not alter coupling, direction, dwell times or final positions.",
    phases: ["bind", "sense", "pump", "reposition"],
    parameters: [
      { key: "bend", label: "DNA bendability", min: 0, max: 1, step: 0.01, unit: "index", initial: 0.58, direction: 1, help: "Composite local deformability of the wrapped sequence." },
      { key: "period", label: "Minor-groove periodicity", min: 0, max: 1, step: 0.01, unit: "match", initial: 0.66, direction: 1, help: "How well ~10 bp groove periodicity matches histone-facing geometry." },
      { key: "poly", label: "poly(dA:dT) burden", min: 0, max: 1, step: 0.01, unit: "fraction", initial: 0.18, direction: -1, help: "Rigid tract burden that disfavors smooth nucleosomal bending." },
      { key: "atp", label: "ATP", min: 0, max: 5, step: 0.05, unit: "mM", initial: 1.2, direction: 1, help: "Fuel concentration; saturating behavior is simulated." },
      { key: "linker", label: "Linker asymmetry", min: -40, max: 40, step: 1, unit: "bp", initial: 18, direction: 1, help: "Signed difference between entry and exit linker lengths." },
    ],
  },
  {
    id: "M2",
    kicker: "Kinetic checkpoints",
    title: "Real-time INO80 state machine",
    short: "Linker sensing → grip → translocation",
    hypothesis: "Linker sensing and the Arp5–Ies6 second grip create discrete checkpoints before productive DNA translocation.",
    experiment: "Multiplexed smFRET geometries report linker engagement, motor-proximal DNA and dyad movement across ATP and interface perturbations.",
    anchor: "6FML resolves a motor at SHL −6, an Arp5–Ies6 grip at SHL −2/−3 and a dyad-spanning grappler—ideal structural anchors for kinetic states.",
    readouts: ["Productive transitions", "Dwell time", "Backsteps", "Grip occupancy"],
    falsifier: "Perturbing either sensor changes only binding or assembly, without selectively changing a transition or its energetic coupling.",
    phases: ["engage", "grip", "ratchet", "release"],
    parameters: [
      { key: "atp", label: "ATP", min: 0, max: 5, step: 0.05, unit: "mM", initial: 1, direction: 1, help: "Controls cycling rate through a saturating term." },
      { key: "sensor", label: "Linker-sensor integrity", min: 0, max: 1, step: 0.01, unit: "fraction", initial: 0.82, direction: 1, help: "Effective integrity of extranucleosomal-DNA sensing." },
      { key: "grip", label: "Arp5–Ies6 grip", min: 0, max: 1, step: 0.01, unit: "fraction", initial: 0.78, direction: 1, help: "Counter-grip capacity across SHL −2/−3." },
      { key: "load", label: "Opposing DNA load", min: 0, max: 8, step: 0.1, unit: "pN", initial: 1.5, direction: -1, help: "Mechanical opposition to forward translocation." },
      { key: "noise", label: "Trace noise", min: 0, max: 0.5, step: 0.01, unit: "σ", initial: 0.08, direction: -1, help: "Measurement noise broadens inferred state boundaries." },
    ],
  },
  {
    id: "M3",
    kicker: "Mechanochemistry",
    title: "Force and torsion as chromatin information",
    short: "Load + topology → product choice",
    hypothesis: "DNA tension, torque and rotational setting reshape INO80 energy coupling and change remodeling product choice.",
    experiment: "Single-nucleosome optical or magnetic tweezers impose calibrated force and torque while sliding, pausing, dimer loss and work per ATP are followed.",
    anchor: "The paper’s proposed entry-DNA pump and counter-grip define a ratchet whose transition barrier should be sensitive to force direction and DNA torque.",
    readouts: ["Forward step", "Pause probability", "Work per ATP", "Dimer loss"],
    falsifier: "Within a physiological force/torque regime, kinetics and outcomes remain load-independent after correcting spontaneous unwrapping.",
    phases: ["preload", "unwrap", "work stroke", "slip/step"],
    parameters: [
      { key: "force", label: "DNA tension", min: 0, max: 12, step: 0.1, unit: "pN", initial: 2.2, direction: -1, help: "Axial tension; high values favor spontaneous unwrapping." },
      { key: "torque", label: "Applied torque", min: -12, max: 12, step: 0.2, unit: "pN·nm", initial: -2.4, direction: 1, help: "Signed torsional load applied to the DNA tether." },
      { key: "atp", label: "ATP", min: 0, max: 5, step: 0.05, unit: "mM", initial: 1.4, direction: 1, help: "Fuel for the motor’s translocation cycle." },
      { key: "rotation", label: "Rotational setting", min: 0, max: 360, step: 5, unit: "°", initial: 110, direction: 1, help: "Orientation of the loaded DNA face relative to the motor." },
      { key: "grip", label: "Counter-grip integrity", min: 0, max: 1, step: 0.01, unit: "fraction", initial: 0.84, direction: 1, help: "Mechanical holding capacity of Arp5–Ies6." },
    ],
  },
  {
    id: "M4",
    kicker: "Functional access",
    title: "Transcription-factor access landscape",
    short: "Remodeling history → TF window",
    hypothesis: "INO80 sculpts time-dependent DNA-access windows whose duration and position—not equilibrium exposure alone—determine TF occupancy.",
    experiment: "TF motifs are moved from linker to dyad across matched nucleosomes; pioneer-like and conventional TFs compete with active INO80.",
    anchor: "Entry-DNA unwrapping by the SHL −6 motor provides a structural route to transiently expose motifs before a stable dyad shift is complete.",
    readouts: ["TF occupancy", "Access-window width", "Initiation", "Rebinding"],
    falsifier: "TF binding follows equilibrium exposure alone and is unchanged by remodeler state, trajectory or substrate identity.",
    phases: ["occluded", "unwrap", "capture", "commit"],
    parameters: [
      { key: "shl", label: "Motif location", min: -7, max: 0, step: 0.5, unit: "SHL", initial: -5.5, direction: 1, help: "Position relative to the nucleosome dyad; 0 is the dyad." },
      { key: "affinity", label: "TF affinity", min: 0, max: 1, step: 0.01, unit: "index", initial: 0.62, direction: 1, help: "Normalized sequence-specific binding affinity." },
      { key: "pioneer", label: "Pioneer character", min: 0, max: 1, step: 0.01, unit: "index", initial: 0.35, direction: 1, help: "Capacity to bind partially wrapped nucleosomal DNA." },
      { key: "atp", label: "ATP", min: 0, max: 5, step: 0.05, unit: "mM", initial: 1.1, direction: 1, help: "Controls access-window generation frequency." },
      { key: "rewrap", label: "Rewrapping rate", min: 0.1, max: 8, step: 0.1, unit: "s⁻¹", initial: 3.4, direction: -1, help: "Rate at which exposed DNA is re-occluded." },
    ],
  },
  {
    id: "M5",
    kicker: "Altered particles",
    title: "Hexasome surveillance and repair",
    short: "Dimer loss → directional recognition",
    hypothesis: "INO80 recognizes oriented H2A–H2B loss as a directional mark linking transcription or replication stress to chromatin repair.",
    experiment: "Orientation-defined hexasomes are placed near lesions, gaps or forks, then challenged with INO80, chaperones and repair factors.",
    anchor: "The 6FML grappler packs near the H2A–H2B acidic patch; loss of that dimer should reconfigure both the grip landscape and motor product.",
    readouts: ["Orientation sensing", "Repair access", "Dimer exchange", "Directed sliding"],
    falsifier: "All hexasome effects reduce to lower stability and lack orientation- or interface-specific INO80 behavior.",
    phases: ["scan", "detect loss", "reorient", "repair access"],
    parameters: [
      { key: "hexa", label: "Hexasome fraction", min: 0, max: 1, step: 0.01, unit: "fraction", initial: 0.68, direction: 1, help: "Fraction of particles missing one H2A–H2B dimer." },
      { key: "orient", label: "Missing-dimer orientation", min: -1, max: 1, step: 0.02, unit: "signed", initial: 0.55, direction: 1, help: "Signed agreement between dimer loss and entry-DNA polarity." },
      { key: "lesion", label: "Lesion distance", min: 0, max: 80, step: 1, unit: "bp", initial: 18, direction: -1, help: "Distance from particle edge to lesion or gap." },
      { key: "chap", label: "Chaperone availability", min: 0, max: 1, step: 0.01, unit: "fraction", initial: 0.52, direction: 1, help: "Effective histone-chaperone availability." },
      { key: "atp", label: "ATP", min: 0, max: 5, step: 0.05, unit: "mM", initial: 1.2, direction: 1, help: "Fuel for directional remodeling." },
    ],
  },
  {
    id: "M6",
    kicker: "Conformational control",
    title: "Flexible-region control of remodeling",
    short: "IDR chemistry → conformer selection",
    hypothesis: "Chemically patterned flexible regions tune INO80 conformer selection, substrate discrimination and partner recruitment.",
    experiment: "Charge-scramble, aromatic-sticker, phosphomimetic and length-preserving variants are tested after folded-domain and stoichiometry controls.",
    anchor: "The resolved 6FML core supplies a rigid reference frame against which unresolved or flexible regions can bias conformational occupancy without being over-interpreted structurally.",
    readouts: ["Assembly integrity", "Open conformer", "ATPase coupling", "Substrate bias"],
    falsifier: "Composition-preserving changes have no reproducible effect after assembly, concentration and folded-domain controls.",
    phases: ["sample", "select", "couple", "recruit"],
    parameters: [
      { key: "charge", label: "Charge patterning", min: 0, max: 1, step: 0.01, unit: "κ", initial: 0.44, direction: 1, help: "Normalized segregation of positive and negative residues." },
      { key: "stickers", label: "Aromatic stickers", min: 0, max: 12, step: 1, unit: "count", initial: 5, direction: 1, help: "Effective aromatic interaction sites in the flexible region." },
      { key: "phospho", label: "Phosphorylation load", min: 0, max: 1, step: 0.01, unit: "fraction", initial: 0.28, direction: -1, help: "Effective fraction of phosphomimetic sites." },
      { key: "length", label: "Flexible-region length", min: 20, max: 300, step: 5, unit: "aa", initial: 140, direction: 1, help: "Length while folded-domain architecture remains fixed." },
      { key: "conc", label: "Complex concentration", min: 1, max: 500, step: 5, unit: "nM", initial: 90, direction: 1, help: "Concentration affects encounter rate and clustering tendency." },
    ],
  },
  {
    id: "M7",
    kicker: "Array context",
    title: "Nucleosome-neighbor and array topology",
    short: "Neighbors + barriers → emergent spacing",
    hypothesis: "INO80 positioning emerges from cooperative sensing of adjacent nucleosomes, linker topology and boundary conditions.",
    experiment: "Matched mono-, di-, tri- and 12-mer arrays vary linker length, nucleosome density, H1, folding and torsional constraint.",
    anchor: "The mononucleosome-bound 6FML architecture is treated as a local interaction kernel; array behavior is explicitly simulated as an extension, not a structure observed in the paper.",
    readouts: ["Spacing order", "Central movement", "Neighbor eviction", "Cooperativity"],
    falsifier: "After matching the central particle and enzyme access, neighbors and boundaries do not alter direction, kinetics or products.",
    phases: ["sample array", "read linker", "coordinate", "space"],
    parameters: [
      { key: "array", label: "Array length", min: 1, max: 12, step: 1, unit: "nucs", initial: 7, direction: 1, help: "Number of nucleosomes in the defined array." },
      { key: "linker", label: "Mean linker length", min: 10, max: 80, step: 1, unit: "bp", initial: 32, direction: 1, help: "Average free DNA between neighboring particles." },
      { key: "density", label: "Nucleosome density", min: 0.2, max: 1, step: 0.01, unit: "fraction", initial: 0.74, direction: 1, help: "Occupancy of intended array positions." },
      { key: "h1", label: "H1 occupancy", min: 0, max: 1, step: 0.01, unit: "fraction", initial: 0.18, direction: -1, help: "Linker-histone occupancy that restricts access." },
      { key: "mg", label: "Mg²⁺", min: 0, max: 8, step: 0.1, unit: "mM", initial: 1.5, direction: -1, help: "Promotes array folding and compaction." },
    ],
  },
  {
    id: "M8",
    kicker: "Nascent chromatin",
    title: "Replication-coupled histone handoff",
    short: "Fork passage → chromatin restoration",
    hypothesis: "INO80 distinguishes nascent octasomes and hexasomes behind forks and coordinates with chaperones without erasing parental information.",
    experiment: "Fork or postreplicative-gap templates combine parental/new histone labels, PCNA, chaperones, histone variants and ordered INO80 addition.",
    anchor: "The altered H2A–H2B contacts and entry-DNA pumping path inferred from 6FML constrain how a remodeler could inspect incompletely assembled nascent particles.",
    readouts: ["Handoff fidelity", "Parental retention", "Gap processing", "Maturation time"],
    falsifier: "Chromatin maturation is unchanged by INO80 perturbation after replication rate and initial deposition are matched.",
    phases: ["fork passage", "deposit", "inspect", "mature"],
    parameters: [
      { key: "fork", label: "Fork speed", min: 0.1, max: 3, step: 0.05, unit: "kb·min⁻¹", initial: 1.35, direction: -1, help: "Replication speed sets the time available for local maturation." },
      { key: "pcna", label: "PCNA engagement", min: 0, max: 1, step: 0.01, unit: "fraction", initial: 0.78, direction: 1, help: "Effective clamp engagement for CAF-1 recruitment." },
      { key: "chap", label: "Chaperone balance", min: 0, max: 1, step: 0.01, unit: "index", initial: 0.68, direction: 1, help: "Combined CAF-1/ASF1/FACT/HIRA support." },
      { key: "delay", label: "INO80 arrival delay", min: 0, max: 180, step: 5, unit: "s", initial: 35, direction: -1, help: "Delay after fork passage before remodeler engagement." },
      { key: "parent", label: "Parental histone fraction", min: 0, max: 1, step: 0.01, unit: "fraction", initial: 0.56, direction: 1, help: "Starting fraction of locally recycled parental histones." },
    ],
  },
  {
    id: "M9",
    kicker: "Cellular mapping",
    title: "In-situ INO80 state localization",
    short: "Purified conformer → nuclear state",
    hypothesis: "Purified INO80 conformations correspond to distinct spatial and temporal chromatin states at promoters, stressed forks and damage sites.",
    experiment: "Endogenous state-sensitive interfaces are combined with single-particle tracking, calibrated chromatin maps and targeted correlative cryogenic imaging.",
    anchor: "Interfaces that distinguish motor, grip and grappler conformations in the structural model become perturbable anchors for cellular state assignment.",
    readouts: ["Bound fraction", "Residence class", "Recruitment lag", "State confidence"],
    falsifier: "Cellular localization or kinetic classes do not depend on structure-defining interfaces and predict no local chromatin transition.",
    phases: ["diffuse", "search", "engage", "resolve"],
    parameters: [
      { key: "damage", label: "Damage signal", min: 0, max: 1, step: 0.01, unit: "index", initial: 0.42, direction: 1, help: "Normalized local DNA-damage or replication-stress signal." },
      { key: "compact", label: "Chromatin compaction", min: 0, max: 1, step: 0.01, unit: "index", initial: 0.48, direction: -1, help: "Physical restriction on target search and entry." },
      { key: "interface", label: "Interface integrity", min: 0, max: 1, step: 0.01, unit: "fraction", initial: 0.84, direction: 1, help: "Integrity of the state-defining interface." },
      { key: "tag", label: "Tagging burden", min: 0, max: 1, step: 0.01, unit: "index", initial: 0.12, direction: -1, help: "Perturbation introduced by the state sensor or label." },
      { key: "frame", label: "Frame interval", min: 5, max: 500, step: 5, unit: "ms", initial: 40, direction: -1, help: "Imaging interval relative to fast and slow residence classes." },
    ],
  },
  {
    id: "M10",
    kicker: "Prospective model",
    title: "Predictive mechanical genome map",
    short: "Mechanistic features → held-out dyads",
    hypothesis: "A model combining DNA mechanics, particle state, linker geometry, barriers and active remodeler concentration predicts positioning better than affinity alone.",
    experiment: "Interpretable physical/statistical models are trained on purified genomic reconstitutions and challenged with untouched sequences and interface perturbations.",
    anchor: "Motor and grip geometry from 6FML supply explicit mechanistic constraints so model features remain perturbable rather than merely correlative.",
    readouts: ["Held-out accuracy", "Calibration", "Feature stability", "Sign reversal"],
    falsifier: "Performance fails prospectively or disappears after controlling density, GC, mappability, preparation and batch.",
    phases: ["featurize", "fit", "predict", "falsify"],
    parameters: [
      { key: "diversity", label: "Training diversity", min: 0, max: 1, step: 0.01, unit: "index", initial: 0.72, direction: 1, help: "Coverage of sequence, particle and boundary conditions." },
      { key: "noise", label: "Feature noise", min: 0, max: 1, step: 0.01, unit: "index", initial: 0.2, direction: -1, help: "Uncertainty in mechanical and biochemical features." },
      { key: "batch", label: "Batch structure", min: 0, max: 1, step: 0.01, unit: "index", initial: 0.26, direction: -1, help: "Confounding carried by preparation batches." },
      { key: "shift", label: "Held-out domain shift", min: 0, max: 1, step: 0.01, unit: "index", initial: 0.34, direction: -1, help: "How unlike the training distribution the prospective set is." },
      { key: "mechanism", label: "Mechanistic constraint", min: 0, max: 1, step: 0.01, unit: "weight", initial: 0.7, direction: 1, help: "Influence of motor/grip/energy constraints on the fit." },
    ],
  },
];

const clamp = (n: number, low = 0, high = 1) => Math.min(high, Math.max(low, n));
const sigmoid = (n: number) => 1 / (1 + Math.exp(-n));
const sat = (n: number, km = 0.45) => n / (n + km || 1);
const pct = (n: number) => Math.round(clamp(n) * 100);

function simulate(moduleIndex: number, v: Record<string, number>, time: number): Outcome {
  const pulse = Math.sin(time * 1.8 + moduleIndex * 0.7) * 0.018;
  let p = 0.5;
  let uncertainty = 0.16;
  let state = "sampling";
  let headline = "Mixed outcome ensemble";
  let mechanism = "Competing microscopic paths remain similarly probable.";
  let metrics: Metric[] = [];
  let stage = 0;

  if (moduleIndex === 0) {
    const sequence = 0.52 * v.bend + 0.48 * v.period - 0.62 * v.poly;
    const drive = sat(v.atp) * (0.62 + 0.38 * Math.min(1, Math.abs(v.linker) / 24));
    p = sigmoid((sequence - 0.34) * 4.2 + (drive - 0.52) * 2.1 + Math.sign(v.linker) * 0.32) + pulse;
    uncertainty = 0.1 + 0.14 * Math.abs(0.5 - sequence);
    stage = Math.min(3, Math.floor((time * (0.45 + drive)) % 4));
    state = p > 0.72 ? "directional repositioning" : p > 0.43 ? "heterogeneous sliding" : "weakly coupled";
    headline = p > 0.65 ? "Sequence bias is likely converted into a dyad shift" : "Sequence bias is unlikely to dominate the product";
    mechanism = `The entry-side energy bias is ${v.linker >= 0 ? "aligned" : "opposed"} with the longer linker; ATP drive is ${Math.round(drive * 100)}% of the simulated maximum.`;
    metrics = [
      { label: "Dyad offset", value: (p - 0.5) * 34 + v.linker * 0.11, unit: "bp", color: "violet" },
      { label: "Coupling", value: pct(p * (0.72 + 0.28 * drive)), unit: "%", color: "cyan" },
      { label: "Dimer retained", value: pct(0.96 - 0.2 * drive * (1 - v.bend)), unit: "%", color: "amber" },
      { label: "State enrichment", value: 1 + p * 4.5, unit: "×", color: "green" },
    ];
  } else if (moduleIndex === 1) {
    const drive = sat(v.atp) * v.sensor * v.grip;
    const slip = clamp(v.load / 10 + v.noise * 0.55 + (1 - v.grip) * 0.5);
    p = sigmoid((drive - 0.32) * 5.8 - slip * 2.4) + pulse;
    uncertainty = 0.06 + v.noise * 0.62 + (1 - Math.abs(p - 0.5) * 2) * 0.08;
    stage = Math.min(3, Math.floor((time * (0.5 + sat(v.atp))) % 4));
    state = ["linker engaged", "counter-grip closed", "DNA ratchet", "product release"][stage];
    headline = p > 0.62 ? "A productive grip-to-ratchet transition dominates" : "Backsteps and nonproductive binding dominate";
    mechanism = `Sensor × grip coupling is ${Math.round(v.sensor * v.grip * 100)}%; opposing load contributes ${Math.round(slip * 100)}% simulated slippage pressure.`;
    metrics = [
      { label: "Productive path", value: pct(p), unit: "%", color: "violet" },
      { label: "Median dwell", value: 48 + (1 - p) * 880 + v.load * 22, unit: "ms", color: "cyan" },
      { label: "Backsteps", value: pct(slip * (1 - p * 0.45)), unit: "%", color: "amber" },
      { label: "Grip occupancy", value: pct(v.grip * (0.7 + 0.3 * sat(v.atp))), unit: "%", color: "green" },
    ];
  } else if (moduleIndex === 2) {
    const rot = (1 + Math.cos((v.rotation - 110) * Math.PI / 180)) / 2;
    const torqueAssist = clamp(0.5 + v.torque / 24);
    const spontaneous = sigmoid((v.force - 6.2) * 1.35);
    const motor = sat(v.atp) * v.grip * (0.5 + rot * 0.5) * (0.7 + 0.35 * torqueAssist);
    p = clamp(sigmoid((motor - 0.42) * 5 - v.force * 0.16) * (1 - spontaneous * 0.32) + pulse);
    uncertainty = 0.09 + spontaneous * 0.2 + Math.abs(v.torque) / 100;
    stage = Math.min(3, Math.floor((time * (0.4 + motor)) % 4));
    state = spontaneous > 0.55 ? "spontaneous unwrap risk" : ["preloaded", "entry DNA unwrapped", "work stroke", "forward step"][stage];
    headline = spontaneous > 0.55 ? "Load enters the disruptive-unwrapping regime" : p > 0.58 ? "Load supports a measurable mechanochemical step" : "The motor is likely to pause or slip";
    mechanism = `Rotational alignment is ${Math.round(rot * 100)}%; the model attributes ${Math.round(spontaneous * 100)}% risk to load-driven unwrapping rather than INO80.`;
    metrics = [
      { label: "Forward step", value: 1.1 + p * 7.4, unit: "bp", color: "violet" },
      { label: "Pause probability", value: pct(clamp(1 - p + v.force / 30)), unit: "%", color: "cyan" },
      { label: "Work / ATP", value: Math.max(0, v.force * (1.1 + p * 2.2)), unit: "pN·nm", color: "amber" },
      { label: "Dimer loss", value: pct(clamp(spontaneous * 0.55 + Math.abs(v.torque) / 55)), unit: "%", color: "green" },
    ];
  } else if (moduleIndex === 3) {
    const motifExposure = clamp((Math.abs(v.shl) - 0.6) / 6.4);
    const remodeling = sat(v.atp) * (0.45 + motifExposure * 0.55);
    const capture = v.affinity * (0.4 + 0.6 * v.pioneer) * remodeling;
    const window = (0.25 + remodeling * 2.7) / v.rewrap;
    p = sigmoid((capture * (1 + window) - 0.32) * 5.2) + pulse;
    uncertainty = 0.1 + (1 - v.affinity) * 0.1 + (1 - motifExposure) * 0.08;
    stage = Math.min(3, Math.floor((time * (0.4 + remodeling)) % 4));
    state = ["motif occluded", "transiently unwrapped", "TF captured", "occupancy committed"][stage];
    headline = p > 0.62 ? "INO80 creates a capturable TF-access window" : "Rewrapping usually outruns TF capture";
    mechanism = `The predicted open window is ${window.toFixed(2)} s; pioneer character raises capture during partial rather than complete unwrapping.`;
    metrics = [
      { label: "TF occupancy", value: pct(p), unit: "%", color: "violet" },
      { label: "Access window", value: window, unit: "s", color: "cyan" },
      { label: "Initiation proxy", value: pct(p * v.affinity), unit: "%", color: "amber" },
      { label: "Rebinding", value: (0.5 + v.affinity * 4) * (1 + v.pioneer), unit: "s⁻¹", color: "green" },
    ];
  } else if (moduleIndex === 4) {
    const orientation = (v.orient + 1) / 2;
    const proximity = Math.exp(-v.lesion / 45);
    const sensing = v.hexa * (0.35 + 0.65 * orientation) * proximity;
    const repair = sensing * sat(v.atp) * (0.55 + 0.45 * v.chap);
    p = sigmoid((repair - 0.22) * 6.2) + pulse;
    uncertainty = 0.11 + (1 - v.hexa) * 0.12 + (1 - Math.abs(v.orient)) * 0.1;
    stage = Math.min(3, Math.floor((time * (0.35 + repair)) % 4));
    state = ["particle scanning", "dimer-loss detected", "oriented remodeling", "repair-factor access"][stage];
    headline = p > 0.64 ? "The missing dimer behaves as a directional surveillance mark" : "Instability alone explains most simulated behavior";
    mechanism = `Orientation contributes ${Math.round(orientation * 100)}% alignment and lesion proximity contributes ${Math.round(proximity * 100)}% local coupling.`;
    metrics = [
      { label: "Orientation sensing", value: pct(sensing), unit: "%", color: "violet" },
      { label: "Repair access", value: pct(p), unit: "%", color: "cyan" },
      { label: "Dimer exchange", value: pct(v.chap * p * 0.88), unit: "%", color: "amber" },
      { label: "Directed slide", value: (p - 0.45) * 25 * Math.sign(v.orient || 1), unit: "bp", color: "green" },
    ];
  } else if (moduleIndex === 5) {
    const lengthOpt = Math.exp(-Math.pow((v.length - 150) / 115, 2));
    const pattern = v.charge * 0.46 + clamp(v.stickers / 12) * 0.34 + lengthOpt * 0.2;
    const modification = 1 - v.phospho * (0.25 + v.charge * 0.35);
    const encounter = sat(v.conc / 100, 0.7);
    p = sigmoid((pattern * modification * encounter - 0.27) * 6) + pulse;
    const cluster = clamp(v.stickers / 12 * v.conc / 380 * (1 - v.phospho * 0.6));
    uncertainty = 0.16 + cluster * 0.15 + Math.abs(v.length - 150) / 1200;
    stage = Math.min(3, Math.floor((time * (0.35 + p)) % 4));
    state = ["conformer sampling", "open-state selection", "ATPase coupling", "partner recruitment"][stage];
    headline = p > 0.64 ? "Flexible-region chemistry biases an active conformer" : "Conformer selection remains weak or heterogeneous";
    mechanism = `Patterning score is ${Math.round(pattern * 100)}%; clustering is shown only as a tendency (${Math.round(cluster * 100)}%), not as evidence of phase separation.`;
    metrics = [
      { label: "Assembly intact", value: pct(clamp(0.97 - cluster * 0.18 - Math.max(0, v.length - 250) / 450)), unit: "%", color: "violet" },
      { label: "Open conformer", value: pct(p), unit: "%", color: "cyan" },
      { label: "ATPase coupling", value: pct(p * modification), unit: "%", color: "amber" },
      { label: "Cluster tendency", value: pct(cluster), unit: "%", color: "green" },
    ];
  } else if (moduleIndex === 6) {
    const lengthBonus = clamp((v.array - 1) / 8);
    const linkerOpt = Math.exp(-Math.pow((v.linker - 35) / 24, 2));
    const access = (1 - v.h1 * 0.62) * (1 - clamp(v.mg / 10) * 0.48);
    const cooperation = lengthBonus * v.density * linkerOpt * access;
    p = sigmoid((cooperation - 0.22) * 6) + pulse;
    uncertainty = 0.1 + (1 - v.density) * 0.14 + v.mg * 0.012;
    stage = Math.min(3, Math.floor((time * (0.3 + p)) % 4));
    state = ["array sampled", "linkers measured", "neighbors coordinated", "regular spacing"][stage];
    headline = p > 0.64 ? "A non-additive neighbor-sensing regime emerges" : "Mononucleosome rules remain largely sufficient";
    mechanism = `Array accessibility is ${Math.round(access * 100)}%; linker geometry is ${Math.round(linkerOpt * 100)}% aligned with the simulated ruler optimum.`;
    metrics = [
      { label: "Spacing order", value: pct(p), unit: "%", color: "violet" },
      { label: "Central movement", value: (p - 0.28) * 24, unit: "bp", color: "cyan" },
      { label: "Neighbor eviction", value: pct(clamp(v.mg / 14 + (1 - access) * 0.25)), unit: "%", color: "amber" },
      { label: "Cooperativity", value: 1 + cooperation * 3.8, unit: "×", color: "green" },
    ];
  } else if (moduleIndex === 7) {
    const timeWindow = Math.exp(-v.delay / 130) * Math.exp(-Math.max(0, v.fork - 1.2) / 2.5);
    const handoff = v.pcna * v.chap * timeWindow;
    p = sigmoid((handoff - 0.24) * 6.2) + pulse;
    uncertainty = 0.12 + (1 - v.parent) * 0.1 + Math.max(0, v.fork - 1.5) * 0.05;
    stage = Math.min(3, Math.floor((time * (0.25 + v.fork / 3)) % 4));
    state = ["fork passing", "histones deposited", "INO80 inspection", "chromatin matured"][stage];
    headline = p > 0.62 ? "Ordered handoff restores a positioned nascent particle" : "Fork kinetics outrun coordinated maturation";
    mechanism = `The available post-fork time window is ${Math.round(timeWindow * 100)}%; PCNA–chaperone coordination contributes ${Math.round(v.pcna * v.chap * 100)}%.`;
    metrics = [
      { label: "Handoff fidelity", value: pct(p), unit: "%", color: "violet" },
      { label: "Parental retained", value: pct(v.parent * (0.74 + p * 0.26)), unit: "%", color: "cyan" },
      { label: "Gap processing", value: pct(p * v.pcna), unit: "%", color: "amber" },
      { label: "Maturation", value: 18 + (1 - p) * 165 + v.delay * 0.35, unit: "s", color: "green" },
    ];
  } else if (moduleIndex === 8) {
    const frameFit = Math.exp(-Math.pow((Math.log(v.frame) - Math.log(55)) / 1.35, 2));
    const recruitment = v.damage * (1 - v.compact * 0.55) * v.interface;
    const observation = frameFit * (1 - v.tag * 0.65);
    p = sigmoid((recruitment * observation - 0.18) * 6.5) + pulse;
    uncertainty = 0.11 + (1 - observation) * 0.19 + (1 - v.interface) * 0.11;
    stage = Math.min(3, Math.floor((time * (0.32 + recruitment)) % 4));
    state = ["3D diffusion", "chromatin search", "stable engagement", "state assignment"][stage];
    headline = p > 0.62 ? "A purified conformer maps to a resolvable nuclear class" : "The cellular class cannot be assigned confidently";
    mechanism = `Recruitment drive is ${Math.round(recruitment * 100)}%; temporal sampling retains ${Math.round(frameFit * 100)}% of the simulated state information.`;
    metrics = [
      { label: "Bound fraction", value: pct(clamp(recruitment * 1.35)), unit: "%", color: "violet" },
      { label: "Residence", value: 0.18 + recruitment * 4.8, unit: "s", color: "cyan" },
      { label: "Recruitment lag", value: 8 + (1 - recruitment) * 190, unit: "s", color: "amber" },
      { label: "State confidence", value: pct(p), unit: "%", color: "green" },
    ];
  } else {
    const signal = v.diversity * (1 - v.noise * 0.62) * (1 - v.batch * 0.55);
    const generalization = signal * (1 - v.shift * 0.66) * (0.68 + v.mechanism * 0.32);
    p = sigmoid((generalization - 0.3) * 6) + pulse;
    uncertainty = 0.07 + v.noise * 0.15 + v.shift * 0.15 + v.batch * 0.1;
    stage = Math.min(3, Math.floor((time * 0.42) % 4));
    state = ["features assembled", "physical fit", "held-out prediction", "counterfactual test"][stage];
    headline = p > 0.65 ? "The integrated model should survive a prospective test" : "Apparent fit is unlikely to generalize";
    mechanism = `Effective signal is ${Math.round(signal * 100)}%; mechanistic constraints recover ${Math.round(v.mechanism * v.shift * 18)} percentage points under domain shift.`;
    metrics = [
      { label: "Held-out accuracy", value: pct(p), unit: "%", color: "violet" },
      { label: "Calibration error", value: clamp(uncertainty * 0.62 + v.batch * 0.08) * 100, unit: "%", color: "cyan" },
      { label: "Feature stability", value: pct(signal), unit: "%", color: "amber" },
      { label: "Sign reversal", value: pct(p * v.mechanism * (0.55 + v.shift * 0.25)), unit: "%", color: "green" },
    ];
  }
  return { probability: clamp(p), uncertainty: clamp(uncertainty, 0.04, 0.38), state, headline, mechanism, metrics, stage };
}

const groupColors: Record<StructureGroup, string> = { stator: "#7467d7", motor: "#ff725c", grip: "#f6be57", dna: "#54d4e5", histone: "#8bd19b" };

function MolecularViewport({ moduleIndex, values, outcome, time }: { moduleIndex: number; values: Record<string, number>; outcome: Outcome; time: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const interaction = useRef({ dragging: false, x: 0, y: 0, rx: -0.25, ry: -0.72, zoom: 1 });
  const [view, setView] = useState({ rx: -0.25, ry: -0.72, zoom: 1 });
  const resetView = useCallback(() => {
    interaction.current = { ...interaction.current, rx: -0.25, ry: -0.72, zoom: 1 };
    setView({ rx: -0.25, ry: -0.72, zoom: 1 });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);
    const gradient = ctx.createRadialGradient(w * 0.48, h * 0.45, 20, w * 0.48, h * 0.45, w * 0.65);
    gradient.addColorStop(0, "#172033"); gradient.addColorStop(0.56, "#0d1422"); gradient.addColorStop(1, "#080e18");
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(133,164,196,.07)"; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 38) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 38) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    const drawNucleosome = (x: number, y: number, r: number, alpha = 1, missing = false) => {
      ctx.save(); ctx.globalAlpha = alpha;
      const g = ctx.createRadialGradient(x - r * .3, y - r * .35, 2, x, y, r);
      g.addColorStop(0, "#b7f3cb"); g.addColorStop(.45, "#6ebd8f"); g.addColorStop(1, "#355b55");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      if (missing) { ctx.fillStyle = "#0b1320"; ctx.beginPath(); ctx.arc(x + r * .58, y - r * .22, r * .34, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = "rgba(84,212,229,.9)"; ctx.lineWidth = Math.max(2, r * .08); ctx.beginPath(); ctx.ellipse(x, y, r * 1.25, r * .66, -.26, .12, Math.PI * 1.88); ctx.stroke(); ctx.restore();
    };

    if (moduleIndex <= 5) {
      const cx = w * 0.48, cy = h * 0.49, scale = Math.min(w, h) * 0.47 * view.zoom;
      const cosX = Math.cos(view.rx), sinX = Math.sin(view.rx), cosY = Math.cos(view.ry), sinY = Math.sin(view.ry);
      const projected = structure6FML.map((chain) => {
        const pts = chain.points.map((p, i) => {
          let [x, y, z] = p;
          if (chain.group === "motor") { const pump = Math.sin(time * 3.1) * 0.018 * (0.3 + outcome.probability); x += pump; y -= pump * .45; }
          if (chain.group === "dna") {
            if (moduleIndex === 0) x += Math.sin(i * .42 + time) * values.bend * .012;
            if (moduleIndex === 2) { x *= 1 + values.force * .008; z += Math.sin(i * .18 + values.torque * .08) * .012; }
            if (moduleIndex === 3) y += Math.sin(time * 2.3 + i * .16) * sat(values.atp) * .009;
          }
          if (moduleIndex === 5 && chain.group === "grip") y += Math.sin(i * .7 + time * 1.7) * values.charge * .012;
          const x1 = x * cosY - z * sinY, z1 = x * sinY + z * cosY;
          const y1 = y * cosX - z1 * sinX, z2 = y * sinX + z1 * cosX;
          const perspective = 1.15 / (1.2 + z2 * .35);
          return { x: cx + x1 * scale * perspective, y: cy + y1 * scale * perspective, z: z2 };
        });
        return { ...chain, pts, depth: pts.reduce((s, p) => s + p.z, 0) / Math.max(1, pts.length) };
      }).sort((a, b) => a.depth - b.depth);
      const focus: StructureGroup[] = ["dna", "motor", "motor", "dna", "histone", "grip"];
      for (const chain of projected) {
        const isMissingDimer = moduleIndex === 4 && ["S", "T"].includes(chain.chain) && values.hexa > .25;
        const alpha = isMissingDimer ? 1 - values.hexa * .88 : chain.group === focus[moduleIndex] ? .98 : .5;
        ctx.globalAlpha = alpha; ctx.strokeStyle = groupColors[chain.group];
        ctx.lineWidth = chain.group === "dna" ? 2.4 : chain.group === focus[moduleIndex] ? 1.7 : 1.05;
        ctx.beginPath(); chain.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
        ctx.fillStyle = groupColors[chain.group]; const dotStride = chain.group === "dna" ? 4 : 9;
        chain.pts.forEach((p, i) => { if (i % dotStride === 0) { ctx.beginPath(); ctx.arc(p.x, p.y, chain.group === focus[moduleIndex] ? 1.8 : 1.2, 0, Math.PI * 2); ctx.fill(); } });
      }
      ctx.globalAlpha = 1;
      const pulseR = 12 + (Math.sin(time * 3) + 1) * 9 + outcome.probability * 10;
      ctx.strokeStyle = "rgba(255,114,92,.55)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(w * .34, h * .32, pulseR, 0, Math.PI * 2); ctx.stroke();
      if (moduleIndex === 3) {
        const tx = w * (.38 + (values.shl + 7) / 18), ty = h * .28 + Math.sin(time * 1.6) * 8;
        ctx.fillStyle = "#f7d985"; ctx.beginPath(); ctx.arc(tx, ty, 11 + values.affinity * 7, 0, Math.PI * 2); ctx.fill(); ctx.font = "600 10px Arial"; ctx.fillText("TF", tx - 7, ty - 17);
      }
      if (moduleIndex === 5) { ctx.strokeStyle = "rgba(246,190,87,.7)"; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.arc(w * .66, h * .42, 30 + values.length * .08, -.8, 2.2); ctx.stroke(); ctx.setLineDash([]); }
      const labels = [
        { x: .23, y: .19, text: "INO80 MOTOR · SHL −6", color: groupColors.motor },
        { x: .66, y: .2, text: "RVB1/2 STATOR", color: groupColors.stator },
        { x: .65, y: .76, text: "ARP5–IES6 GRIP", color: groupColors.grip },
        { x: .18, y: .78, text: "NCP · DNA / HISTONES", color: groupColors.dna },
      ];
      ctx.font = "600 10px Arial"; for (const label of labels) { ctx.fillStyle = label.color; ctx.fillText(label.text, w * label.x, h * label.y); }
    } else if (moduleIndex === 6) {
      const count = Math.max(1, Math.round(values.array)), available = w * .78;
      const spacing = Math.min(88, available / Math.max(1, count - 1)), start = w * .5 - spacing * (count - 1) / 2;
      ctx.strokeStyle = "rgba(84,212,229,.75)"; ctx.lineWidth = 3; ctx.beginPath();
      for (let x = w * .08; x < w * .92; x += 5) { const y = h * .5 + Math.sin(x * .035 + time * .8) * (5 + values.mg * .9); x === w * .08 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke();
      for (let i = 0; i < count; i++) { const settle = Math.sin(time * 1.2 + i) * (1 - outcome.probability) * 9; drawNucleosome(start + i * spacing, h * .5 + settle, 22, i === Math.floor(count / 2) ? 1 : .78); }
      ctx.fillStyle = "#f6be57"; ctx.font = "600 11px Arial"; ctx.fillText(`${count}-MER ARRAY · ${Math.round(values.linker)} bp LINKERS`, w * .08, h * .2);
      ctx.strokeStyle = "rgba(246,190,87,.65)"; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(w * .5, h * .25); ctx.lineTo(w * .5, h * .72); ctx.stroke(); ctx.setLineDash([]);
    } else if (moduleIndex === 7) {
      const forkX = w * .56, forkY = h * .43;
      ctx.strokeStyle = "#54d4e5"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(w * .12, forkY); ctx.lineTo(forkX, forkY); ctx.lineTo(w * .9, h * .18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(forkX, forkY); ctx.lineTo(w * .9, h * .7); ctx.stroke();
      for (let i = 0; i < 4; i++) drawNucleosome(w * .18 + i * w * .09, forkY + Math.sin(time + i) * 3, 19, .68 + i * .08, i === 3 && outcome.probability < .55);
      const particleT = (time * values.fork * .06) % 1;
      ctx.fillStyle = "#f6be57"; ctx.beginPath(); ctx.arc(forkX - 30 - particleT * 110, forkY - 52 + particleT * 50, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#b28cff"; ctx.beginPath(); ctx.arc(forkX - 12 - particleT * 88, forkY + 60 - particleT * 55, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#e9f4ff"; ctx.font = "600 11px Arial"; ctx.fillText("FORK", forkX + 8, forkY - 12); ctx.fillStyle = "#f6be57"; ctx.fillText("PARENTAL", w * .16, h * .2); ctx.fillStyle = "#b28cff"; ctx.fillText("NEW HISTONES", w * .16, h * .78);
    } else if (moduleIndex === 8) {
      const r = Math.min(w, h) * .34, x = w * .5, y = h * .48;
      const ng = ctx.createRadialGradient(x - r * .25, y - r * .25, 10, x, y, r); ng.addColorStop(0, "rgba(42,69,100,.95)"); ng.addColorStop(1, "rgba(12,23,38,.35)");
      ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "rgba(84,212,229,.35)"; ctx.lineWidth = 2; ctx.stroke();
      for (let i = 0; i < 26; i++) { const a = i * 2.399 + time * .03, rr = r * (.15 + ((i * 47) % 83) / 105); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * .78; const hot = i % 7 === 0; ctx.fillStyle = hot ? "#ff725c" : i % 3 === 0 ? "#54d4e5" : "rgba(178,140,255,.56)"; ctx.beginPath(); ctx.arc(px, py, hot ? 4 + values.damage * 5 : 2.2, 0, Math.PI * 2); ctx.fill(); if (hot) { ctx.strokeStyle = "rgba(255,114,92,.24)"; ctx.beginPath(); ctx.arc(px, py, 10 + Math.sin(time * 2 + i) * 4, 0, Math.PI * 2); ctx.stroke(); } }
      ctx.fillStyle = "#e9f4ff"; ctx.font = "600 11px Arial"; ctx.fillText("SINGLE-PARTICLE TRAJECTORIES", w * .12, h * .15);
    } else {
      const cols = 22, rows = 8, cellW = w * .72 / cols, cellH = h * .42 / rows, ox = w * .14, oy = h * .27;
      for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) { const wave = Math.sin(col * .64 + row * .41 + time * .25) * .5 + .5; const predicted = clamp(wave * outcome.probability + (1 - outcome.probability) * ((row * 11 + col * 7) % 13) / 13); ctx.fillStyle = `hsla(${190 + predicted * 90}, ${58 + predicted * 20}%, ${18 + predicted * 38}%, .9)`; ctx.fillRect(ox + col * cellW, oy + row * cellH, cellW - 1.3, cellH - 1.3); }
      ctx.strokeStyle = "#f6be57"; ctx.lineWidth = 2; ctx.beginPath();
      for (let col = 0; col < cols; col++) { const x = ox + col * cellW + cellW / 2, y = oy + h * .49 + Math.sin(col * .58 + time * .18) * 18 * (1 - outcome.uncertainty); col ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
      ctx.fillStyle = "#e9f4ff"; ctx.font = "600 11px Arial"; ctx.fillText("PROSPECTIVE DYAD PROBABILITY", ox, oy - 18); ctx.fillStyle = "#f6be57"; ctx.fillText("COUNTERFACTUAL RESPONSE", ox, oy + h * .61);
    }
  }, [moduleIndex, values, outcome, time, view]);

  return (
    <div className="viewport-shell">
      <canvas ref={canvasRef} className="molecular-canvas" aria-label={`Interactive molecular visualization for ${modules[moduleIndex].title}`}
        onPointerDown={(event) => { interaction.current.dragging = true; interaction.current.x = event.clientX; interaction.current.y = event.clientY; event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={(event) => { if (!interaction.current.dragging || moduleIndex > 5) return; const dx = event.clientX - interaction.current.x, dy = event.clientY - interaction.current.y; interaction.current.x = event.clientX; interaction.current.y = event.clientY; interaction.current.ry += dx * .009; interaction.current.rx += dy * .009; setView({ rx: interaction.current.rx, ry: interaction.current.ry, zoom: interaction.current.zoom }); }}
        onPointerUp={() => { interaction.current.dragging = false; }} onPointerCancel={() => { interaction.current.dragging = false; }}
        onWheel={(event) => { if (moduleIndex > 5) return; event.preventDefault(); interaction.current.zoom = clamp(interaction.current.zoom - event.deltaY * .001, .62, 1.65); setView({ rx: interaction.current.rx, ry: interaction.current.ry, zoom: interaction.current.zoom }); }} onDoubleClick={resetView} />
      <div className="viewport-topline"><span className="live-chip"><i /> live probabilistic model</span><span className="structure-chip">{moduleIndex <= 5 ? "PDB 6FML coordinates" : "mechanistic extension"}</span></div>
      <div className="viewport-bottomline"><span>{moduleIndex <= 5 ? "drag to rotate · wheel to zoom · double-click to reset" : "visual state updates continuously"}</span><span className="frame-state">state · {outcome.state}</span></div>
    </div>
  );
}

function formatValue(value: number, step: number) { if (step >= 1) return Math.round(value).toString(); if (step >= .1) return value.toFixed(1); return value.toFixed(2); }

export default function ChromatinMachineLab() {
  const [moduleIndex, setModuleIndex] = useState(0);
  const [running, setRunning] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [time, setTime] = useState(0);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [snapshot, setSnapshot] = useState<{ moduleIndex: number; outcome: Outcome; values: Record<string, number> } | null>(null);
  const [allValues, setAllValues] = useState<Record<number, Record<string, number>>>(() => Object.fromEntries(modules.map((module, index) => [index, Object.fromEntries(module.parameters.map((p) => [p.key, p.initial]))])));
  const module = modules[moduleIndex], values = allValues[moduleIndex];
  const outcome = useMemo(() => simulate(moduleIndex, values, time), [moduleIndex, values, time]);

  useEffect(() => { if (!running) return; const timer = window.setInterval(() => setTime((t) => t + .075 * speed), 75); return () => window.clearInterval(timer); }, [running, speed]);
  const update = (key: string, value: number) => setAllValues((current) => ({ ...current, [moduleIndex]: { ...current[moduleIndex], [key]: value } }));
  const reset = () => { setAllValues((current) => ({ ...current, [moduleIndex]: Object.fromEntries(module.parameters.map((p) => [p.key, p.initial])) })); setTime(0); };
  const pushMechanism = () => setAllValues((current) => ({ ...current, [moduleIndex]: Object.fromEntries(module.parameters.map((p) => { const target = p.direction === 1 ? p.min + (p.max - p.min) * .78 : p.min + (p.max - p.min) * .22; const stepped = Math.round(target / p.step) * p.step; return [p.key, clamp(stepped, p.min, p.max)]; })) }));
  const randomize = () => setAllValues((current) => ({ ...current, [moduleIndex]: Object.fromEntries(module.parameters.map((p) => { const raw = p.min + Math.random() * (p.max - p.min); return [p.key, Number((Math.round(raw / p.step) * p.step).toFixed(4))]; })) }));

  const distribution = useMemo(() => Array.from({ length: 28 }, (_, i) => { const x = (i - 13.5) / 13.5, sigma = .2 + outcome.uncertainty * 1.4, center = (outcome.probability - .5) * 2; return Math.exp(-Math.pow(x - center, 2) / (2 * sigma * sigma)); }), [outcome.probability, outcome.uncertainty]);
  const maxDistribution = Math.max(...distribution);
  const comparison = snapshot && snapshot.moduleIndex === moduleIndex ? Math.round((outcome.probability - snapshot.outcome.probability) * 100) : null;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-lockup"><div className="brand-mark"><span /><span /><span /></div><div><p>Chromatin Machine Lab</p><span>Interactive INO80 hypothesis environment</span></div></div>
        <div className="topbar-actions"><span className="model-pill"><b>10</b> connected modules</span><a href="https://www.rcsb.org/structure/6FML" target="_blank" rel="noreferrer" className="paper-button">6FML structure</a><a href="https://www.nature.com/articles/s41586-018-0029-y" target="_blank" rel="noreferrer" className="paper-button primary">Nature paper</a></div>
      </header>

      <div className="workspace">
        <nav className="module-rail" aria-label="Research modules">
          <div className="rail-heading"><span>Research space</span><b>M1—M10</b></div>
          <div className="module-list">{modules.map((item, index) => <button key={item.id} className={index === moduleIndex ? "module-button active" : "module-button"} onClick={() => { setModuleIndex(index); setTime(0); }} aria-current={index === moduleIndex ? "page" : undefined}><span className="module-id">{item.id}</span><span><b>{item.kicker}</b><small>{item.short}</small></span><i>›</i></button>)}</div>
          <div className="scope-note"><span>Exploration model</span><p>Probable outcomes are mechanistic hypotheses—not fitted experimental predictions.</p></div>
        </nav>

        <section className="main-stage">
          <div className="module-header"><div><p><span>{module.id}</span> {module.kicker}</p><h1>{module.title}</h1></div><div className="transport"><button className={running ? "pause-button running" : "pause-button"} onClick={() => setRunning((v) => !v)}><span>{running ? "Ⅱ" : "▶"}</span> {running ? "Pause" : "Run"}</button><div className="speed-control" aria-label="Simulation speed">{[.5, 1, 2].map((value) => <button key={value} className={speed === value ? "active" : ""} onClick={() => setSpeed(value)}>{value}×</button>)}</div></div></div>
          <MolecularViewport moduleIndex={moduleIndex} values={values} outcome={outcome} time={time} />
          <div className="state-track" aria-label="Current kinetic state">{module.phases.map((phase, index) => <div key={phase} className={index < outcome.stage ? "complete" : index === outcome.stage ? "current" : ""}><span>{index < outcome.stage ? "✓" : index + 1}</span><b>{phase}</b>{index < module.phases.length - 1 && <i />}</div>)}</div>

          <section className="outcome-zone">
            <div className="probability-card"><div className="probability-ring" style={{ "--value": `${Math.round(outcome.probability * 360)}deg` } as React.CSSProperties}><div><strong>{pct(outcome.probability)}</strong><span>%</span><small>probability</small></div></div><div className="probability-copy"><span className="eyebrow">Most probable interpretation</span><h2>{outcome.headline}</h2><p>{outcome.mechanism}</p><div className="confidence-line"><span>credible interval width</span><b>±{Math.round(outcome.uncertainty * 100)}%</b></div></div></div>
            <div className="metric-grid">{outcome.metrics.map((metric) => <article className={`metric-card ${metric.color}`} key={metric.label}><span>{metric.label}</span><strong>{Math.abs(metric.value) >= 100 ? Math.round(metric.value) : metric.value.toFixed(metric.unit === "%" || metric.unit === "bp" ? 0 : 1)}<small>{metric.unit}</small></strong><i /></article>)}</div>
          </section>

          <section className="distribution-card"><div className="distribution-copy"><span className="eyebrow">Outcome ensemble</span><h3>Probability density across simulated microscopic paths</h3><p>The width expands as measurement noise, confounding or under-constrained parameters increase.</p></div><div className="distribution-bars" aria-label="Probability distribution">{distribution.map((height, index) => <i key={index} style={{ height: `${Math.max(4, height / maxDistribution * 100)}%` }} />)}<span className="zero-label">low</span><span className="one-label">high</span></div></section>

          <section className={detailsOpen ? "details-card open" : "details-card"}>
            <button className="details-toggle" onClick={() => setDetailsOpen((open) => !open)} aria-expanded={detailsOpen}><span><b>Mechanistic basis & experimental decision</b><small>Hypothesis, structural anchor, readouts and falsifier</small></span><i>{detailsOpen ? "−" : "+"}</i></button>
            {detailsOpen && <div className="details-grid"><article><span className="detail-number">01</span><h3>Hypothesis</h3><p>{module.hypothesis}</p></article><article><span className="detail-number">02</span><h3>Experimental build</h3><p>{module.experiment}</p></article><article><span className="detail-number">03</span><h3>Structural anchor</h3><p>{module.anchor}</p></article><article className="falsifier"><span className="detail-number">04</span><h3>Hard falsifier</h3><p>{module.falsifier}</p></article><article className="readouts"><span className="detail-number">05</span><h3>Primary readouts</h3><div>{module.readouts.map((r) => <span key={r}>{r}</span>)}</div></article></div>}
          </section>

          <footer className="lab-footer"><div><b>Structural provenance</b><p>Coordinate trace: PDB 6FML, the 4.34 Å INO80core–nucleosome model associated with Eustermann et al. (2018).</p></div><div><b>Interpretation boundary</b><p>Equations are transparent heuristic transfer functions for brainstorming. They require calibration before quantitative use.</p></div><div className="footer-links"><a href="https://doi.org/10.1038/s41586-018-0029-y" target="_blank" rel="noreferrer">DOI</a><a href="https://www.rcsb.org/structure/6FML" target="_blank" rel="noreferrer">RCSB</a></div></footer>
        </section>

        <aside className="control-panel">
          <div className="control-heading"><div><span>Condition builder</span><b>{module.id} variables</b></div><button onClick={reset}>Reset</button></div>
          <div className="control-presets"><button onClick={pushMechanism}>Favor mechanism</button><button onClick={randomize}><span>⌁</span> Random draw</button></div>
          <div className="sliders">{module.parameters.map((parameter) => { const fraction = (values[parameter.key] - parameter.min) / (parameter.max - parameter.min); return <label className="slider-field" key={parameter.key} title={parameter.help}><span><b>{parameter.label}</b><output>{formatValue(values[parameter.key], parameter.step)} <small>{parameter.unit}</small></output></span><input type="range" min={parameter.min} max={parameter.max} step={parameter.step} value={values[parameter.key]} onChange={(event) => update(parameter.key, Number(event.target.value))} style={{ "--fill": `${fraction * 100}%` } as React.CSSProperties} aria-label={`${parameter.label} in ${parameter.unit}`} /><small>{parameter.help}</small></label>; })}</div>
          <div className="comparison-card"><div><span>Condition comparison</span><p>{comparison === null ? "Capture the current ensemble, then tune any variable." : `Current condition is ${comparison >= 0 ? "+" : ""}${comparison} percentage points from A.`}</p></div>{comparison !== null && <strong className={comparison >= 0 ? "positive" : "negative"}>{comparison >= 0 ? "+" : ""}{comparison}<small>pp</small></strong>}<button onClick={() => setSnapshot({ moduleIndex, outcome, values: { ...values } })}>{comparison === null ? "Capture condition A" : "Replace condition A"}</button></div>
          <div className="parameter-map"><span>Mechanistic transfer function</span><div><b>inputs</b><i>→</i><b>latent states</b><i>→</i><b>outcomes</b></div><p>{module.id === "M10" ? "P(dyad | S, R, F, ΔLk, [ATP], context)" : "P(outcome) = σ(energy bias + coupling − opposition)"}</p></div>
          <div className="model-boundary"><span>Model boundary</span><ul><li>real-time deterministic transfer function</li><li>time-dependent visual microstate sampling</li><li>explicit uncertainty; no fitted-kinetics claim</li></ul></div>
        </aside>
      </div>
    </div>
  );
}
