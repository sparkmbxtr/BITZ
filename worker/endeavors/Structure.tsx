import React, { useEffect, useRef, useState } from "react";
import { structure6FML } from "./structure6fml";
import "./structure.css";

// The original trace bundled Ies2 (chain H) with the grip. Keep it separate
// from Ies6 and Arp5, following the author chain IDs in the deposited model.
const parts = [
  { label: "Rvb1/2", color: "#b4a1ff", ids: "ABCDEF", detail: "Chains A–F form the Rvb1/2 ring that supports the motor and grip." },
  { label: "Motor", color: "#ff9178", ids: "G", detail: "Chain G is Ino80. Its ATPase motor contacts DNA at superhelical location −6." },
  { label: "Ies2", color: "#ffabda", ids: "H", detail: "Chain H is Ies2. The trace shows only the modelled portions of this subunit." },
  { label: "Arp5–Ies6", color: "#f6ca75", ids: "IJ", detail: "Arp5 (J) and Ies6 (I) grip DNA near superhelical locations −2 and −3." },
  { label: "DNA", color: "#63ceff", ids: "KL", detail: "Chains K and L trace the two strands of the synthetic DNA resolved in this structure." },
  { label: "Histones", color: "#59dfc7", ids: "MNOPQRST", detail: "Human H3.2 (M, Q), H4 (N, R), H2A (O, S) and H2B (P, T) form the octamer." },
];
const chains = structure6FML.map(({ chain, points }) => ({
  part: parts.find(p => p.ids.includes(chain))!,
  points,
}));
type Part = (typeof parts)[number];
const initialView = { yaw: 1.22, pitch: 0.39, zoom: 1 };
type View = typeof initialView;
type Point = { x: number; y: number; z: number };
type Segment = { a: Point; b: Point; part: Part; depth: number };
const clampZoom = (value: number) => Math.min(3, Math.max(.6, Math.round(value * 10) / 10));

function draw(canvas: HTMLCanvasElement, view: View, focus: Part | null, solo: boolean) {
  const ctx = canvas.getContext("2d");
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!ctx || !w || !h) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
  if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw);
  const cx = Math.cos(view.pitch), sx = Math.sin(view.pitch);
  const visible = chains.filter(c => !focus || !solo || c.part === focus);
  const points = visible.flatMap(c => c.points);
  const isolated = focus && solo;
  const center = [0, 1, 2].map(i => isolated ? points.reduce((s, p) => s + p[i], 0) / points.length : 0);
  const radius = isolated ? Math.max(...points.map(([x, y, z]) => Math.hypot(x - center[0], y - center[1], z - center[2]))) : 1;
  const scale = Math.min(w * .47, h * (isolated ? .46 : .54)) * view.zoom / radius;
  function project(p: number[]): Point {
    const x = p[0] - center[0], y = p[1] - center[1], z = p[2] - center[2];
    const u = x * cy + z * sy, v = z * cy - x * sy;
    return { x: w / 2 + u * scale, y: h / 2 - (y * cx - v * sx) * scale, z: (y * sx + v * cx) / radius };
  }
  const lines: Segment[] = [];
  for (const chain of visible) {
    const { points: raw, part } = chain;
    const projected = raw.map(project);
    for (let i = 1; i < projected.length; i++) {
      // Avoid drawing bonds across large gaps in the downsampled coordinates.
      const prev = raw[i - 1], cur = raw[i];
      if (Math.hypot(cur[0] - prev[0], cur[1] - prev[1], cur[2] - prev[2]) > .12) continue;
      const a = projected[i - 1], b = projected[i];
      lines.push({ a, b, part, depth: (a.z + b.z) * .5 });
    }
  }
  lines.sort((a, b) => a.depth - b.depth);
  ctx.lineCap = "round";
  const size = Math.max(2.2, Math.min(8, scale * .021));
  for (const { a, b, part, depth } of lines) {
    const muted = !!focus && part !== focus;
    const width = size * (part.ids === "KL" ? 1.45 : 1) * (muted ? .63 : 1);
    const line = (stroke: string, thickness: number, offset = 0) => {
      ctx.lineWidth = thickness;
      ctx.strokeStyle = stroke;
      ctx.beginPath();
      ctx.moveTo(a.x - offset, a.y - offset);
      ctx.lineTo(b.x - offset, b.y - offset);
      ctx.stroke();
    };
    if (!muted) {
      ctx.globalAlpha = .68;
      line("#070a14", width + 1.2);
    }
    ctx.globalAlpha = muted ? .23 : .69 + depth * .27;
    line(muted ? "#6c708c" : part.color, width);
    if (!muted) {
      ctx.globalAlpha = .14 + depth * .1;
      line("#ffffff", width * .32, width * .11);
    }
  }
  ctx.globalAlpha = 1;
}

export default function Structure() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const [focus, setFocus] = useState<Part | null>(null);
  const [solo, setSolo] = useState(false);
  const [view, setView] = useState(initialView);
  const [size, setSize] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(() => setSize(n => n + 1));
    observer.observe(canvas.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const id = requestAnimationFrame(() => { if (canvas.current) draw(canvas.current, view, focus, solo); });
    return () => cancelAnimationFrame(id);
  }, [view, focus, solo, size]);
  const rotate = (yaw: number, pitch: number) => setView(v => ({ ...v, yaw: v.yaw + yaw, pitch: v.pitch + pitch }));
  const zoom = (by: number) => setView(v => ({ ...v, zoom: clampZoom(v.zoom + by) }));
  const reset = () => { setView(initialView); setSolo(false); setFocus(null); };
  const choose = (part: Part | null) => {
    if (!part || focus === part) { setFocus(null); setSolo(false); }
    else setFocus(part);
  };
  const onKey = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case "ArrowLeft": rotate(-.14, 0); break;
      case "ArrowRight": rotate(.14, 0); break;
      case "ArrowUp": rotate(0, -.14); break;
      case "ArrowDown": rotate(0, .14); break;
      case "+": case "=": zoom(.2); break;
      case "-": zoom(-.2); break;
      case "0": case "Home": reset(); break;
      default: return;
    }
    e.preventDefault();
  };
  return <section className="structure-panel" aria-label="INO80 structural reference">
    <div className="structure-head">
      <h3>INO80 core · nucleosome</h3>
      <a href="https://www.rcsb.org/structure/6FML" target="_blank" rel="noreferrer">PDB 6FML ↗</a>
    </div>
    <div className="structure-stage">
      <canvas ref={canvas} tabIndex={0} role="img" aria-label="Rigid INO80 core bound to a nucleosome. Drag or use arrow keys to rotate, plus and minus to zoom, Home to reset."
        onKeyDown={onKey} onDoubleClick={reset}
        onPointerDown={e => {
          if (!e.isPrimary || e.button !== 0) return;
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          const prev = drag.current;
          if (!prev || prev.id !== e.pointerId) return;
          rotate((e.clientX - prev.x) * .01, (e.clientY - prev.y) * .01);
          prev.x = e.clientX; prev.y = e.clientY;
        }}
        onLostPointerCapture={() => { drag.current = null; }} />
      <span className="structure-caption">Cryo-EM · 4.34 Å</span>
      <div className="structure-tools" role="group" aria-label="View controls">
        <button type="button" aria-label="Zoom out" disabled={view.zoom <= .6} onClick={() => zoom(-.2)}>−</button>
        <output>{Math.round(view.zoom * 100)}%</output>
        <button type="button" aria-label="Zoom in" disabled={view.zoom >= 3} onClick={() => zoom(.2)}>+</button>
        <button type="button" onClick={reset}>Reset</button>
      </div>
    </div>
    <div className="structure-info">
      <div className="structure-options" role="group" aria-label="Highlight a structural component">
        <button type="button" aria-pressed={!focus} onClick={() => choose(null)}>All</button>
        {parts.map(p => <button type="button" key={p.ids} aria-pressed={p === focus} onClick={() => choose(p)}
          style={{ "--part": p.color } as React.CSSProperties}><span />{p.label}</button>)}
        <button type="button" aria-pressed={solo} disabled={!focus} onClick={() => setSolo(s => !s)}>Isolate</button>
      </div>
      <p className="structure-detail" aria-live="polite">{focus?.detail ?? "Drag or use the arrow keys to rotate. Select a component to highlight it, then choose Isolate to see its chains alone."}</p>
      <p>Rigid Cα and phosphate trace of fungal INO80 core with human histones and synthetic DNA. This structure provides spatial context only. <a href="https://doi.org/10.1038/s41586-018-0029-y" target="_blank" rel="noreferrer">Eustermann et al., Nature (2018) ↗</a></p>
    </div>
  </section>;
}
