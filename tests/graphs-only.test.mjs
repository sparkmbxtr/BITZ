import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
const route = await readFile(new URL("../app/api/airq/route.ts", import.meta.url), "utf8");
const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
const layout = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");

test("the dashboard defaults to Office and supports only individual room URLs", () => {
  assert.match(page, /useState<BoardView>\("office"\)/);
  assert.doesNotMatch(page, /id: "split"|LAB \+ OFFICE/);
  assert.doesNotMatch(css, /room-views-split/);
  for (const id of ["lab", "office", "cylinder"]) assert.match(page, new RegExp(`id: "${id}"`));
  assert.match(page, /className="room-switcher"/);
  assert.match(page, /searchParams\.set\("view", next\)/);
  assert.match(page, /"\/api\/airq\?room=cylinder"/);
  assert.match(page, /AWAITING GAS CYLINDER ROOM DEVICE/);
  assert.match(page, /<RoomGraphs room=\{room\}/);
  assert.equal((page.match(/<RoomGraphs room=/g) ?? []).length, 1);
  assert.match(page, /lab: normalizeRoom\(payload\.rooms\?\.lab, "LAB"\)/);
  assert.match(page, /office: normalizeRoom\(payload\.rooms\?\.office, "OFFICE"\)/);
});

test("the five core graphs remain available and HCl is displayed when applicable", () => {
  for (const title of [
    "TVOC / HCHO",
    "CO₂ / ABSOLUTE HUMIDITY",
    "TEMPERATURE / RELATIVE HUMIDITY",
    "OXYGEN / CO",
    "PARTICLES / SOUND MAX",
  ]) assert.match(page, new RegExp(title));
  assert.match(page, /room\.name === "GAS CYLINDER ROOM" \|\| latestHcl\(room\) !== null/);
  assert.match(page, /title: "HYDROGEN CHLORIDE",\s+primaryLabel: "HCl",\s+primaryUnit: "µg\/m³"/);
  assert.match(page, /NO HCl READINGS IN THIS WINDOW/);
  assert.match(css, /grid-template-rows: repeat\(5, minmax\(142px, 1fr\)\)/);
});

test("predictive and personnel-facing surfaces are absent", () => {
  assert.doesNotMatch(page, /statusLabel|room\.checks|room\.summary|room\.action|prediction|meaningful action|warning card|calculated alert|evacuate|occupancy|peopleRange|STATE1|STATE2|HEPA STATUS|AIRFLOW CHANGE/i);
  assert.doesNotMatch(css, /meaningful-action|warning-card|alert-card|evacuation|occupancy|hepa-status|airflow-status/i);
  assert.doesNotMatch(route, /analyseRoom|statusLabel|checks:|summary:|action:|Propane-associated/i);
});

test("one unavailable room cannot suppress the other room", () => {
  assert.match(route, /Promise\.allSettled/);
  assert.match(route, /labResult\.status === "fulfilled" \? labResult\.value : \[\]/);
  assert.match(route, /officeResult\.status === "fulfilled" \? officeResult\.value : \[\]/);
  assert.match(route, /if \(!range\.exact && !labHistory\.length && !officeHistory\.length\)/);
  assert.match(route, /if \(range\.exact && \(!labHistory\.length \|\| !officeHistory\.length\)\)/);
});

test("public-facing identity is neutral", () => {
  assert.match(layout, /title: "BITZ Air Monitoring"/);
  for (const source of [page, css, layout]) assert.doesNotMatch(source, /SPARK|RICHARD|sparkmbxtr/i);
});
