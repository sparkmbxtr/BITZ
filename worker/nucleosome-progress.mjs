import { validateDailyProgressSamples, mergeDailyProgressSamples, estimateTimeRange } from './nucleosome-estimates.mjs';
import { validateControls, validateActivities, validateNextActions, validateGuardSummary } from "./nucleosome-controls.mjs";
import { REMODELERS_HTML } from "./remodelers-page.mjs";
import { routeRemodelerData, routeReference } from "./remodelers-data.mjs";
import { ENDEAVORS_HTML } from "./endeavors.mjs";
import { DASHBOARD_HTML } from "./nucleosome-page.mjs";
import { EXPERIMENT_DESIGN_HTML } from "./nucleosome-design.mjs";
import { PILOT_EXPLORER_HTML, UNWRAP_PILOT_HTML } from "./pilot-pages.mjs";
import { INITIAL_SNAPSHOT } from "./nucleosome-snapshot.mjs";
import { progressWriterAuthorized } from "./nucleosome-oidc.mjs";
import { withLoginControls } from "./monitor-login-panel.mjs";
import { passwordPage, accessLabel, readLabStatus, monitorIdentity, monitorAuthorized, routeMonitorAuth, manageLogins } from "./nucleosome-auth.mjs";
import { validateWslConnection, wslConnectionStatus } from "./nucleosome-wsl.mjs";

const IDS = ["601-A", "control-A", "601-B", "control-B", "601-C", "control-C"];
const STATES = ["pending", "in_progress", "complete", "guard_stop"];
const STAGES = ["audit", "baseline", "components", "pulling", "heldout", "conclusions"];
const MAX_BYTES = 100_000;

function instant(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) && value.length <= 40;
}

export function validateSnapshot(input) {
  if (!input || input.version !== 1 || !instant(input.information_updated_at)
    || Date.parse(input.information_updated_at) > Date.now() + 60_000
    || !/^[a-f0-9]{40}$/.test(input.source_revision ?? "")
    || !Array.isArray(input.jobs) || input.jobs.length !== IDS.length) throw new Error("Snapshot identity rejected");
  const jobs = IDS.map(id => {
    const matches = input.jobs.filter(job => job.id === id);
    if (matches.length !== 1) throw new Error("Job set rejected");
    const job = matches[0];
    if (!Number.isInteger(job.step) || job.step < 0 || job.step > 100_000
      || !["queued", "checkpoint", "completed", "guard_stop"].includes(job.status)
      || (job.step > 0 && (!instant(job.checkpoint_at) || Date.parse(job.checkpoint_at) > Date.parse(input.information_updated_at) + 60_000))
      || (job.step === 0 && job.status !== "queued")
      || (job.status === "completed" && job.step !== 100_000)
      || (job.status === "queued" && job.step !== 0)
      || ![true, false, null].includes(job.guards_pass)
      || (job.step > 0 && typeof job.guards_pass !== "boolean")
      || (job.status === "guard_stop" && job.guards_pass !== false)
      || (job.status !== "guard_stop" && job.guards_pass === false)) throw new Error("Job evidence rejected");
    return { id, step: job.step, cap: 100_000, status: job.status,
      checkpoint_at: job.step ? job.checkpoint_at : null, guards_pass: job.guards_pass };
  });
  const stages = STAGES.map(id => {
    const entry = input.stages?.find(stage => stage.id === id);
    if (!entry || !STATES.includes(entry.state)) throw new Error("Project stages rejected");
    return { id, state: entry.state };
  });
  const baselineComplete = jobs.every(job => ["completed", "guard_stop"].includes(job.status));
  stages.find(stage => stage.id === "baseline").state = baselineComplete ? "complete" : "in_progress";
  if (typeof input.watchdog_armed !== "boolean") throw new Error("Watchdog state rejected");
  const history = Array.isArray(input.history) ? input.history : [];
  if (history.length > 160 || history.some(point => !instant(point.at) || !Number.isInteger(point.step)
    || point.step < 0 || point.step > 600_000 || Date.parse(point.at) > Date.parse(input.information_updated_at) + 60_000)) throw new Error("History rejected");
  for (let i = 1; i < history.length; i++) {
    if (Date.parse(history[i].at) < Date.parse(history[i - 1].at) || history[i].step < history[i - 1].step) throw new Error("History is not monotonic");
  }
  const total = jobs.reduce((sum, job) => sum + job.step, 0);
  if (history.length && history.at(-1).step !== total) throw new Error("History total differs");
  let observation;
  if (input.runtime_observation != null) {
    const row = input.runtime_observation;
    const job = jobs.find(job => job.id === row.job);
    if (!job || !instant(row.at) || Date.parse(row.at) > Date.parse(input.information_updated_at)
      || !Number.isInteger(row.observed_step) || row.observed_step < job.step || row.observed_step > job.cap
      || ["identity_verified", "advancing", "guards_pass"].some(key => typeof row[key] !== "boolean")) throw new Error("Runtime observation rejected");
    observation = { at: row.at, job: row.job, observed_step: row.observed_step,
      identity_verified: row.identity_verified, advancing: row.advancing, guards_pass: row.guards_pass };
  }
  let rate;
  if (input.compute_rate != null) {
    const r = input.compute_rate;
    const elapsed = (Date.parse(r.to) - Date.parse(r.from)) / 1000;
    if (!instant(r.from) || !instant(r.to) || elapsed < 60 || Date.parse(r.to) > Date.parse(input.information_updated_at)
      || !Number.isInteger(r.steps) || r.steps <= 0 || !Number.isFinite(r.steps_per_second)
      || Math.abs(r.steps_per_second - r.steps / elapsed) > 0.000001
      || typeof r.cpu_model !== "string" || r.cpu_model.length > 120 || r.threads !== 4
      || !Number.isInteger(r.logical_cpus) || r.logical_cpus < 4 || r.cpu_quota !== 4 || r.memory_gib !== 16) throw new Error("Compute rate evidence rejected");
    rate = { from: r.from, to: r.to, steps: r.steps, steps_per_second: r.steps_per_second,
      cpu_model: r.cpu_model, threads: 4, logical_cpus: r.logical_cpus, cpu_quota: 4, memory_gib: 16, provider_vm_type: "unavailable" };
  }
  const controlRows = input.controls != null ? validateControls(input.controls, input.information_updated_at) : null;
  const dailyTotal = jobs.reduce((n,j)=>n+j.step,0)+(controlRows??[]).reduce((n,j)=>n+j.step,0);
  const daily = input.daily_progress_samples != null ? validateDailyProgressSamples(input.daily_progress_samples,input.information_updated_at,dailyTotal) : null;
  const activities = input.activities != null ? validateActivities(input.activities, input.information_updated_at) : null;
  // Nested progress travels inside the original publisher's compared activities.
  // The existing pinned workflow verifies and prints this complete object.
  const validationData = activities?.find(activity => activity.validation_data)?.validation_data;
  return { version: 1, information_updated_at: input.information_updated_at, source_revision: input.source_revision,
    jobs, stages, watchdog_armed: input.watchdog_armed,
    ...(input.guard_summary != null ? {guard_summary:validateGuardSummary(input.guard_summary, input.information_updated_at, input.watchdog_armed)} : {}),
    ...(controlRows != null ? { controls: controlRows } : {}),
    ...(validationData ? {validation_data: validationData} : {}),
    ...(daily != null ? { daily_progress_samples: daily } : {}),
    ...(activities != null ? { activities } : {}),
    ...(input.next_actions != null ? { next_actions: validateNextActions(input.next_actions) } : {}),
    ...(input.wsl_connection != null ? { wsl_connection: validateWslConnection(input.wsl_connection) } : {}),
    ...(observation ? { runtime_observation: observation } : {}),
    ...(rate ? { compute_rate: rate } : {}),
    history: history.map(point => ({ at: point.at, step: point.step })) };
}

export function publicSnapshot(snapshot, mode, now = Date.now()) {
  const completed = snapshot.jobs.filter(job => job.status === "completed").length;
  const terminal = snapshot.jobs.filter(job => ["completed", "guard_stop"].includes(job.status)).length;
  const total = snapshot.jobs.reduce((sum, job) => sum + job.step, 0);
  const current = snapshot.jobs.find(job => job.status === "checkpoint") ?? snapshot.jobs.find(job => job.status === "queued") ?? null;
  return { ...snapshot, source_revision: undefined, feed_mode: mode, time_estimate: estimateTimeRange(snapshot),
    wsl_connection: snapshot.wsl_connection ?? null, wsl_status: wslConnectionStatus(snapshot.wsl_connection, now),
    total_steps: total, total_cap: 600_000, percent: total / 6_000,
    completed_runs: completed, terminal_runs: terminal,
    current_job: current?.id ?? null,
    checkpoint_stale: Boolean(current?.checkpoint_at && now - Date.parse(current.checkpoint_at) > 25 * 60_000),
    runtime_confirmed: Boolean(snapshot.runtime_observation?.identity_verified && snapshot.runtime_observation?.advancing
      && snapshot.runtime_observation?.job === current?.id && now - Date.parse(snapshot.runtime_observation.at) <= 6 * 60_000),
    feed_stale: now - Date.parse(snapshot.information_updated_at) > 15 * 60_000 };
}

function json(value, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store, max-age=0, must-revalidate", "CDN-Cache-Control": "no-store", "Pragma": "no-cache", "X-Content-Type-Options": "nosniff" } });
}

export async function routeNucleosomeProgress(request, env, authorize = progressWriterAuthorized) {
  const url = new URL(request.url);
  if (url.hostname !== "spark.bioengineering.workers.dev") return null;
  if (url.pathname === "/api/nucleosome-logins") return manageLogins(request,env);
  if (url.pathname === "/api/nucleosome-auth") return routeMonitorAuth(request, env);
  if (url.pathname === "/api/remodeler-reference") return routeReference(request, env);
  if (url.pathname === "/api/remodeler-dyads") return routeRemodelerData(request, env);
  const api = url.pathname === "/api/nucleosome-progress";
  const pages = { "/": DASHBOARD_HTML, "/nucleosome": DASHBOARD_HTML, "/experiment-design": EXPERIMENT_DESIGN_HTML,
    "/pilot-explorer": PILOT_EXPLORER_HTML, "/unwrap-pilot": UNWRAP_PILOT_HTML, "/endeavors": ENDEAVORS_HTML, "/remodelers": REMODELERS_HTML };
  if (!api && !Object.hasOwn(pages, url.pathname)) return null;
  if (!api) {
    if (!["GET", "HEAD"].includes(request.method)) return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    if(request.headers.get("X-Access-State")==="1")return json({label:accessLabel(await readLabStatus(env).catch(()=>null))});
    const identity = await monitorIdentity(request, env).catch(()=>null);
    return new Response(request.method === "HEAD" ? null : identity ? withLoginControls(pages[url.pathname],identity) : await passwordPage(request,env), { headers: {
      "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store, max-age=0, must-revalidate", "CDN-Cache-Control": "no-store", "Pragma": "no-cache",
      "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", "X-Robots-Tag": "noindex, nofollow" } });
  }
  const stub = env.CONTEXT_LOG?.getByName("nucleosome-progress");
  if (request.method === "GET") {
    const readerAuthorized = await monitorAuthorized(request, env);
    if (!readerAuthorized && !await authorize(request)) return json({ error: "Monitor login required" }, 401);
    // The earlier page already handles a401 by navigating to the root. Use
    // that compatibility hook only for its identifiable old browser poll.
    // Keep the valid weekly cookie; the root immediately opens the new UI.
    let source;
    try { source = new URL(request.headers.get("referer")); } catch { /* API client without a page referrer. */ }
    const legacyPagePoll = readerAuthorized && !url.searchParams.has("at")
      && request.headers.get("sec-fetch-site") === "same-origin" && request.headers.get("sec-fetch-dest") === "empty"
      && source?.origin === url.origin && ["/", "/nucleosome"].includes(source.pathname);
    if (legacyPagePoll) return new Response(JSON.stringify({ error: "Dashboard update available", reload: "/" }), {
      status: 401, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "CDN-Cache-Control": "no-store", "X-Spark-Client-Refresh": "/" } });
    let stored;
    try { stored = stub ? await stub.readNucleosomeProgress() : null; } catch { stored = null; }
    let data;
    try { data = stored ? validateSnapshot(JSON.parse(stored)) : null; } catch { data = null; }
    return json(publicSnapshot(data ?? INITIAL_SNAPSHOT, data ? "automatic" : "initial_snapshot"));
  }
  if (request.method !== "PUT") return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, PUT" } });
  if (!await authorize(request)) return json({ error: "Unauthorized publisher" }, 401);
  if (request.headers.get("content-type")?.split(";", 1)[0].trim() !== "application/json") return json({ error: "JSON required" }, 415);
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return json({ error: "Payload too large" }, 413);
  if (!stub) return json({ error: "Persistent progress storage unavailable" }, 503);
  let data;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Missing body");
    let length = 0;
    const chunks = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > MAX_BYTES) { await reader.cancel(); return json({ error: "Payload too large" }, 413); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    data = validateSnapshot(JSON.parse(new TextDecoder().decode(bytes)));
  } catch { return json({ error: "Progress validation failed" }, 400); }
  try {
    let previous;
    try { previous = JSON.parse(await stub.readNucleosomeProgress()); } catch { previous = null; }
    data.daily_progress_samples = mergeDailyProgressSamples(previous?.daily_progress_samples, data.daily_progress_samples, data);
    const raw = JSON.stringify(data);
    await stub.writeNucleosomeProgress(raw, Date.parse(data.information_updated_at));
    const saved = await stub.readNucleosomeProgress();
    if (saved !== raw) return json({ error: "Newer progress already stored" }, 409);
    return json({ published: true, information_updated_at: data.information_updated_at,
      source_revision: data.source_revision, total_steps: data.jobs.reduce((sum, job) => sum + job.step, 0) });
  } catch { return json({ error: "Progress publication unavailable" }, 503); }
}

