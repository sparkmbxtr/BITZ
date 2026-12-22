import { useState } from "react";
import "./pilot.css";

const arms = [
  {
    label: "Starting sample", step: "Map the input", cue: "Before incubation",
    detail: "Reserve an aliquot after salt-gradient dialysis. Map its starting dyad distribution to separate assembly preferences from later changes.",
  },
  {
    label: "Mock", step: "Incubate", cue: "ATP and Mg²⁺ without enzyme",
    detail: "Use the same incubation time, buffer, ATP, Mg²⁺ and handling as the active sample. Omit the remodeler. Compare with the starting sample for drift.",
  },
  {
    label: "Active", step: "Remodel", cue: "ATP, Mg²⁺ and enzyme",
    detail: "Test ScChd1 first, then CtINO80ΔN and yeast Isw2 separately on the same DNA with the same histone preparation. The existing Ct maps use Drosophila histones. Compare each reaction with its own time-matched mock.",
  },
];

const verdicts = [
  ["Resolve the dyad map first", "A force transition alone cannot locate a dyad. Verify particle count and map the distribution independently before assigning a mechanical change to position."],
  ["No resolved difference", "Check detection limits, remodeler activity and independent preparations. Similar endpoints can hide transient movement."],
  ["Mechanics differ at similar mapped positions", "Test for altered wrapping, particle loss or residual enzyme binding. A change in extension alone does not establish sliding."],
  ["Positions differ at similar mechanics", "The mapped populations differ even though their force responses overlap. Test whether the assay can distinguish the two registers."],
  ["Both readouts differ", "A position change and a mechanical change co-occur. To test causality, compare position-verified particles and control for histone loss and residual binding."],
  ["Resolve the mechanical comparison", "Use comparable tethers and identical force histories. The dyad distributions alone cannot predict a difference in unwrapping."],
];

function Octamer({x, y, size = 1, angle = 0}: {x:number; y:number; size?:number; angle?:number}) {
  return <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`} strokeWidth="1.5">
    <g fill="#8875d9" stroke="#dacfff">
      <ellipse cx="-5" cy="-5" rx="8" ry="7"/><ellipse cx="5" cy="-5" rx="8" ry="7"/>
      <ellipse cx="-5" cy="5" rx="8" ry="7"/><ellipse cx="5" cy="5" rx="8" ry="7"/>
    </g>
    <path d="M-14 -7C-19 -1 16 6 15 -2C14 -9 -16 -12 -15 -3C-14 3 11 12 15 5" stroke="#112c37" strokeWidth="4.8"/>
    <path d="M-14 -7C-19 -1 16 6 15 -2C14 -9 -16 -12 -15 -3C-14 3 11 12 15 5" strokeWidth="2.6"/>
  </g>;
}

// All positions are illustrative. No endpoint or movement is prescribed by the drawing.
function Stage({step, arm}: {step:number; arm:number}) {
  return <svg viewBox="0 0 160 122" className="mt-figure" aria-hidden="true" fill="none" stroke="#59dfc7" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    {step < 2 && <>
      <path d="M44 50C19 79 52 100 80 100C119 100 142 73 117 54" stroke="#9097bd"/>
      <path d="M44 50Q51 40 65 34M96 48Q106 43 117 54"/>
      <Octamer x={80} y={42} size={1.12}/>
      {step === 1 && arm === 2 && <g stroke="#ffce91" fill="#99653d" strokeWidth="1.5">
        <path d="M62 36Q48 31 53 21Q56 14 67 15Q73 6 83 11L87 22Q77 29 66 27Z"/>
        <path d="M84 12Q96 6 103 14L110 24Q114 32 102 37L97 29L87 25Z"/>
      </g>}
      {step === 1 && arm > 0 && <g stroke="#f7bc81" strokeWidth="1.8">
        <circle cx="72" cy="76" r="3"/><circle cx="80" cy="76" r="3"/><circle cx="88" cy="76" r="3"/>
      </g>}
      {step === 1 && !arm && <path d="M58 70H102M72 66V74M80 63V77M88 66V74" stroke="#f7bc81" strokeWidth="1.8"/>}
    </>}
    {step === 2 && <>
      <path d="M13 44C30 38 40 64 63 50M98 65C118 51 130 77 147 68"/>
      <Octamer x={80} y={59} size={1.23}/>
      <path d="M13 35V53M147 59V77" stroke="#ffbf78"/>
      <path d="M13 85V91H147V85M80 91V86" stroke="#8189af" strokeWidth="1.4"/>
    </>}
    {step === 3 && <>
      <g strokeWidth="1.25">
        <rect x="42" y="5" width="32" height="19" rx="3" fill="#924c58" stroke="#ff9d9a"/>
        <rect x="86" y="5" width="32" height="19" rx="3" fill="#425a97" stroke="#99bdff"/>
        <path d="M55 18V11L61 18V11M105 11H99V14.5H105V18H99" stroke="#fff"/>
        <path d="M96 54V33M91 38L96 33L101 38" stroke="#ffbf78" strokeWidth="2"/>
        <circle cx="80" cy="47" r="11" fill="#595e7a" stroke="#d8dcef"/>
        <path d="M74 46Q75 41 80 41" stroke="#f3f5ff" strokeWidth="2.6"/>
        <rect x="29" y="108" width="102" height="8" rx="2" fill="#343a5f" stroke="#8895cd"/>
      </g>
      <path d="M80 58L85 72M76 93L80 108" strokeWidth="2.1"/>
      <Octamer x={80} y={82} size={0.75} angle={90}/>
      <circle cx="80" cy="108" r="2" stroke="#ffbf78"/>
    </>}
  </svg>;
}

function Scenarios() {
  const [dyad, setDyad] = useState(0);
  const [force, setForce] = useState(0);
  const [title, detail] = verdicts[!dyad ? 0 : !force ? 5 : (dyad - 1) * 2 + force];
  return <div className="mt-scenarios">
    {["Independent dyad maps", "Mechanical response"].map((heading,i) =>
      <div key={heading} role="group" aria-label={heading}>
        <strong>{heading}</strong>
        <div className="mt-options">{["Unresolved", "Similar", "Different"].map((value,n) =>
          <button type="button" key={value} aria-pressed={(i ? force : dyad) === n}
            onClick={()=> (i ? setForce : setDyad)(n)}>{value}</button>)}</div>
      </div>
    )}
    <div className="mt-outcome" aria-live="polite">
      <h4>{title}</h4>
      <p>{detail}</p>
    </div>
  </div>;
}

export default function Pilot({locusId, onRecord}: {locusId:string; onRecord:()=>void}) {
  const [arm, setArm] = useState(2);
  const sample = arms[arm];
  const steps = [
    ["Assemble", "Salt-gradient dialysis on circular DNA"],
    [sample.step, sample.cue],
    ["Release", "1,500 bp with native flanks"],
    ["Measure", "Bead extension under force"],
  ];
  return <div className="mt-design">
    <div className="mt-grid">
      <section className="mt-panel">
        <div className="mt-top"><h3>From circular DNA to a single tether</h3><span>{locusId} · proposed</span></div>
        <div className="mt-options mt-arms" role="group" aria-label="Sample arm">
          {arms.map((a,i)=><button type="button" key={a.label} onClick={()=>setArm(i)} aria-pressed={i===arm}>{a.label}</button>)}
        </div>
        <div className="mt-flow">
          <ol>{steps.map(([title, cue],i)=><li key={i}>
            <Stage step={i} arm={arm}/>
            <strong><span>0{i+1}</span> {title}</strong>
            <p>{cue}</p>
          </li>)}</ol>
          <div className="mt-legend"><span>Native DNA</span><span>Histone octamer</span><em>Schematic · no position implied</em></div>
        </div>
        <div className="mt-methods">
          <p aria-live="polite"><b>{sample.label}.</b> {sample.detail}</p>
          <p><b>Before pulling.</b> Verify the complete insert and release boundaries. Check for one intact nucleosome and map its register independently before and after release.</p>
          <p><b>Magnetic tweezers.</b> Record extension over time at calibrated force. Match force histories, compare transition forces and reversibility, and score particle loss separately. Use naked DNA as a tether control.</p>
        </div>
      </section>
      <section className="mt-panel mt-interpret" aria-label="Hypothetical outcomes">
        <div className="mt-top"><h3>Active versus mock</h3><span>Hypothetical</span></div>
        <p>Choose two possible observations to see what they would support.</p>
        <Scenarios key={locusId}/>
        <p>Later, calibrated single-molecule FRET could help assign a transition to a particular DNA segment.</p>
        <button type="button" className="mt-record" onClick={onRecord}>Review pilot record <span aria-hidden="true">→</span></button>
      </section>
    </div>
    <div className="mt-papers">
      <a href="https://doi.org/10.1038/s41467-023-36467-3" target="_blank" rel="noreferrer">Luo et al. (2023) · Magnetic tweezers on a 601 mononucleosome ↗</a>
      <a href="https://doi.org/10.1073/pnas.2206513119" target="_blank" rel="noreferrer">Díaz-Celis et al. (2022) · Optical tweezers with smFRET ↗</a>
    </div>
  </div>;
}
