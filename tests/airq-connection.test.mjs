import assert from "node:assert/strict";
import test from "node:test";
import { loadTypeScriptModule } from "./helpers/typescript-module.mjs";

function fixture(fetch, authorized = true, envOverrides = {}, exportAuthorized = false) {
  const api = loadTypeScriptModule(new URL("../app/api/airq/route.ts", import.meta.url), { globals: {
    fetch, AbortSignal,
    require: (name) => {
      if (name === "cloudflare:workers") return { env: {
        AIRQ_API_KEY: "fixture-key-private", AIRQ_LAB_DEVICE_ID: "fixture-lab-private",
        AIRQ_OFFICE_DEVICE_ID: "fixture-office-private", DASHBOARD_SESSION_SECRET: "fixture-session-private",
        MONITOR_EXPORT_TOKEN: "fixture-export-private",
        ...envOverrides,
      } };
      if (name === "@/lib/dashboard-auth") return {
        isAuthorized: async () => authorized, isBearerAuthorized: async () => exportAuthorized, apiKeyFromRequest: async () => null,
      };
      if (name === "@/lib/airq-key-store") return { readStoredApiKey: async () => null };
      if (name === "@/lib/github-actions-oidc") return { isGitHubActionsExportAuthorized: async () => false };
      throw Error(`Unexpected import: ${name}`);
    },
  } });
  return (query = "") => api.GET(new Request(`https://bitz.example/api/airq${query}`));
}

test("sensor diagnostics require login and never expose upstream credentials or payload values", async () => {
  let calls = 0;
  const upstream = async () => { calls++; return Response.json({ error: "fixture-key-private" }, { status: 401 }); };
  const denied = await fixture(upstream, false)("?diagnostics=1");
  assert.equal(denied.status, 401);
  assert.equal(calls, 0);
  const result = await fixture(upstream)("?diagnostics=1");
  assert.equal(result.status, 200);
  assert.match(result.headers.get("cache-control"), /no-store/);
  const body = await result.json();
  assert.equal(body.rooms.office.latest.status, 401);
  assert.deepEqual(body.rooms.lab.timerange.fields, ["error"]);
  assert.doesNotMatch(JSON.stringify(body), /fixture-/);
  assert.equal(calls, 4);
});

test("diagnostics distinguish an empty LAB from timestamped OFFICE measurements", async () => {
  const now = Date.now();
  const get = fixture(async (url) => Response.json(url.pathname.includes("fixture-lab-private") ? [] : [{ timestamp: now, co2: 500 }]));
  const body = await (await get("?diagnostics=1")).json();
  assert.equal(body.rooms.lab.latest.records, 0);
  assert.equal(body.rooms.office.latest.records, 1);
  assert.equal(body.rooms.office.timerange.latestTimestamp, now);
});

test("a live OFFICE latest sample survives empty or failed history while LAB is offline", async () => {
  for (const failure of ["empty", "http", "network", "invalid-json"]) {
    const now = Date.now();
    const get = fixture(async (url) => {
      if (url.hostname !== "air-q-cloud.de") return Response.json({});
      if (url.pathname.includes("fixture-lab-private")) return Response.json([]);
      if (url.pathname.endsWith("/latest")) return Response.json({ timestamp: now, co2: 515, temperature: 21.5 });
      if (failure === "network") throw Error("upstream unavailable");
      if (failure === "http") return Response.json({ error: "unavailable" }, { status: 503 });
      if (failure === "invalid-json") return new Response("not json");
      return Response.json([]);
    });
    const response = await get();
    assert.equal(response.status, 200, failure);
    const body = await response.json();
    assert.equal(body.rooms.lab.latest, null);
    assert.equal(body.rooms.lab.samples.length, 0);
    assert.equal(body.rooms.office.latest.timestamp, now);
    assert.equal(body.rooms.office.latest.co2, 515);
    assert.equal(body.rooms.office.samples.length, 1);
    assert.equal(body.coverage.to - body.coverage.from, 24 * 60 * 60_000);
  }
});

test("history remains visible when latest fails, and exact exports never substitute a latest sample", async () => {
  const now = Date.now();
  const history = fixture(async (url) => {
    if (url.hostname !== "air-q-cloud.de") return Response.json({});
    return url.pathname.endsWith("/latest") ? Response.json({}, { status: 503 }) : Response.json([{ timestamp: now - 120_000, co2: 510 }]);
  });
  const body = await (await history()).json();
  assert.equal(body.rooms.office.latest.timestamp, now - 120_000);
  const exact = fixture(async (url) => {
    if (url.hostname !== "air-q-cloud.de") return Response.json({});
    assert.ok(!url.pathname.endsWith("/latest"));
    return Response.json([], { status: 503 });
  });
  assert.equal((await exact(`?export=1&f=${now - 3600_000}&t=${now}`)).status, 502);
});

test("an old latest reading keeps its real age and never enters the 24-hour graph samples", async () => {
  const timestamp = Date.now() - 12 * 24 * 3600_000;
  const get = fixture(async (url) => {
    if (url.hostname !== "air-q-cloud.de") return Response.json({});
    return Response.json(url.pathname.endsWith("/latest") ? { timestamp, co2: 540 } : []);
  });
  const response = await get();
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.rooms.office.latest.timestamp, timestamp);
  assert.equal(body.rooms.office.samples.length, 0);
  assert.ok(body.rooms.office.latest.timestamp < body.coverage.from);
});

test("live HCl readings preserve zero and merge same-timestamp supplemental measurements", async () => {
  const timestamp = Date.now() - 120_000;
  const get = fixture(async (url) => {
    if (url.hostname !== "air-q-cloud.de") return Response.json({});
    const lab = url.pathname.includes("fixture-lab-private");
    if (url.pathname.endsWith("/latest")) return Response.json({ timestamp, hcl: lab ? 125 : 7.5 });
    return Response.json([{ timestamp: timestamp - 120_000 }, { timestamp, ...(lab ? { hcl: [0, 0.1] } : {}) }]);
  });
  const response = await get();
  assert.equal(response.status, 200);
  const { rooms } = await response.json();
  assert.deepEqual(rooms.lab.samples.map(({ hcl }) => hcl), [null, 0]);
  assert.deepEqual(rooms.office.samples.map(({ hcl }) => hcl), [null, 7.5]);
  assert.equal(rooms.office.latest.hcl, 7.5);
});

test("exact exports include HCl once as a standard measurement", async () => {
  const now = Date.now();
  const get = fixture(async (url) => {
    if (url.hostname !== "air-q-cloud.de") return Response.json({});
    assert.ok(url.pathname.endsWith("/timerange"));
    return Response.json([{ timestamp: now - 120_000, HCl: { value: "12.5" }, o3: 30, deviceId: 12345 }]);
  });
  const response = await get(`?export=1&inline=1&f=${now - 3600_000}&t=${now}`);
  assert.equal(response.status, 200);
  const { rooms } = await response.json();
  assert.equal(rooms.lab.samples[0].hcl, 12.5);
  assert.deepEqual(rooms.lab.samples[0].additionalEnvironmental, { o3: 30 });
});

test("the optional gas cylinder room makes no upstream requests until configured", async () => {
  let upstreamCalls = 0;
  const get = fixture(async () => { upstreamCalls++; return Response.json({}); }, true, {
    AIRQ_API_KEY: undefined, AIRQ_LAB_DEVICE_ID: undefined, AIRQ_OFFICE_DEVICE_ID: undefined,
  });
  const response = await get("?room=cylinder");
  assert.equal(response.status, 200);
  const { configured, room, coverage } = await response.json();
  assert.equal(configured, false);
  assert.deepEqual(room, { name: "GAS CYLINDER ROOM", samples: [], latest: null });
  assert.equal(coverage.to - coverage.from, 24 * 60 * 60_000);
  assert.equal(upstreamCalls, 0);
});

test("gas cylinder room is session-only and requests its own sensor feed", async () => {
  const timestamp = Date.now() - 120_000;
  const requests = [];
  const upstream = async (url, options) => {
    requests.push(url.href);
    assert.equal(url.hostname, "air-q-cloud.de");
    assert.match(url.pathname, /\/devices\/fixture-cylinder-private\/sensordata\//);
    assert.equal(options.headers["Api-Key"], "fixture-key-private");
    return Response.json({ timestamp, hcl: 9.5, serialNumber: "fixture-device-serial", token: "fixture-vendor-token" });
  };
  const config = {
    AIRQ_LAB_DEVICE_ID: undefined, AIRQ_OFFICE_DEVICE_ID: undefined,
    AIRQ_GAS_CYLINDER_ROOM_DEVICE_ID: "fixture-cylinder-private",
  };
  const unauthorized = fixture(upstream, false, config, true);
  assert.equal((await unauthorized("?room=cylinder")).status, 401);
  assert.equal((await unauthorized("?room=cylinder&export=1")).status, 401);
  assert.equal(requests.length, 0);

  const response = await fixture(upstream, true, config)("?room=cylinder");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const body = await response.json();
  assert.equal(body.configured, true);
  assert.equal(body.room.latest.hcl, 9.5);
  assert.equal(body.room.samples.length, 1);
  assert.doesNotMatch(JSON.stringify(body), /fixture-|serialNumber|token/);
  assert.equal(requests.length, 2);
});

test("gas cylinder room with an unavailable upstream remains configured and empty", async () => {
  const get = fixture(async () => Response.json({ message: "fixture-private-error" }, { status: 503 }), true, {
    AIRQ_GAS_CYLINDER_ROOM_DEVICE_ID: "fixture-cylinder-private",
  });
  const response = await get("?room=cylinder");
  assert.equal(response.status, 200);
  const { configured, room } = await response.json();
  assert.equal(configured, true);
  assert.deepEqual(room, { name: "GAS CYLINDER ROOM", samples: [], latest: null });
});
