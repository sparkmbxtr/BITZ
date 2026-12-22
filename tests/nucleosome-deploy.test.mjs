import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { initializeLabKey, deploymentFailureSummary, initializeWeeklyMonitorVerifier, resolveSparkStorage, sparkDeploymentConfig, sparkMetadataSummary, SPARK_CONTEXT_NAMESPACE, verifyLinkedBuildTarget, verifySparkStorageUnchanged } from "../scripts/deploy-existing-spark.mjs";

const generated = { name: "bitz", main: "index.js", assets: { directory: "../client", binding: "ASSETS" },
  images: { binding: "IMAGES" }, services: [{ binding: "AIRQ_BACKEND", service: "spark" }],
  compatibility_date: "2026-09-03", compatibility_flags: ["nodejs_compat"], vars: { DISPLAY_ONLY: "value" } };
const settings = { compatibility_date: "2026-09-03", migration_tag: "context-log-v1", bindings: [
  { type: "durable_object_namespace", name: "CONTEXT_LOG", namespace_id: SPARK_CONTEXT_NAMESPACE, class_name: "ContextLog" },
  { type: "images", name: "IMAGES" }, { type: "assets", name: "ASSETS" },
  { type: "secret_text", name: "AIRQ_API_KEY" }, { type: "plain_text", name: "KEEP_REMOTE", text: "private" },
] };
const namespaces = [{ id: SPARK_CONTEXT_NAMESPACE, class: "ContextLog", script: "spark", use_sqlite: true }];
const storage = resolveSparkStorage(settings, namespaces);

test("spark deployment retains the existing backend namespace and variables", () => {
  const config = sparkDeploymentConfig(generated, settings, storage);
  assert.equal(config.name, "spark");
  assert.equal(config.keep_vars, true);
  assert.deepEqual(config.durable_objects.bindings, [{ name: "CONTEXT_LOG", class_name: "ContextLog" }]);
  assert.deepEqual(config.migrations, [{ tag: "context-log-v1" }]);
  assert.equal(config.services, undefined);
  assert.equal(config.vars, undefined);
  assert.ok(!JSON.stringify(config).includes("private"));
  assert.equal(generated.name, "bitz");
});

test("provider settings without a namespace ID resolve through the actual inventory", () => {
  const value = structuredClone(settings);
  delete value.bindings[0].namespace_id;
  assert.deepEqual(resolveSparkStorage(value, namespaces), storage);
  const tag = { ...value, migration_tag: "actual-provider-tag-v3" };
  assert.deepEqual(sparkDeploymentConfig(generated, tag, storage).migrations, [{ tag: "actual-provider-tag-v3" }]);
});

test("an existing namespace owned by bitz stays external; it is never recreated under spark", () => {
  const value = structuredClone(settings);
  delete value.bindings[0].class_name;
  const external = resolveSparkStorage(value, [{ ...namespaces[0], script: "bitz" }]);
  assert.equal(external.namespace_id, storage.namespace_id);
  assert.deepEqual(sparkDeploymentConfig(generated, value, external).durable_objects.bindings,
    [{ name: "CONTEXT_LOG", class_name: "ContextLog", script_name: "bitz" }]);
  assert.ok(!JSON.stringify(sparkDeploymentConfig(generated, value, external)).includes("new_sqlite_classes"));
});

test("unavailable, ambiguous, conflicting or incompatible storage blocks deployment", () => {
  assert.throws(() => resolveSparkStorage({ bindings: [] }, []));
  assert.throws(() => resolveSparkStorage(settings, []));
  assert.throws(() => resolveSparkStorage(settings, [...namespaces, ...namespaces]));
  assert.throws(() => resolveSparkStorage(settings, [{ ...namespaces[0], class: "OtherLog" }]));
  assert.throws(() => resolveSparkStorage(settings, [{ ...namespaces[0], use_sqlite: false }]));
  assert.throws(() => resolveSparkStorage(settings, [{ ...namespaces[0], use_sqlite: undefined }]));
  assert.throws(() => sparkDeploymentConfig(generated, { bindings: [] }, { ...storage, namespace_id: "unknown" }));
  assert.throws(() => sparkDeploymentConfig(generated, settings, { ...storage, namespace_id: "replacement" }));
  assert.throws(() => sparkDeploymentConfig(generated, { ...settings, bindings: [...settings.bindings, { type: "unreviewed", name: "OTHER" }] }, storage));
});

test("post-deployment checks require the same namespace, migration tag and existing bindings", () => {
  verifySparkStorageUnchanged(storage, storage, settings, settings);
  verifySparkStorageUnchanged(storage, { ...storage, environment: "production" }, settings, settings);
  assert.throws(() => verifySparkStorageUnchanged(storage, { ...storage, namespace_id: "replacement" }, settings, settings));
  assert.throws(() => verifySparkStorageUnchanged(storage, storage, settings, { ...settings, migration_tag: "changed" }));
  assert.throws(() => verifySparkStorageUnchanged(storage, storage, settings, { ...settings, bindings: settings.bindings.slice(1) }));
});

test("deployment diagnostics contain identity metadata but exclude secret and plain binding contents", () => {
  const value = structuredClone(settings);
  value.bindings.push({ type: "secret_text", name: "DASHBOARD_PASSWORD_HASH", text: "sensitive-verifier-example" });
  const logged = JSON.stringify(sparkMetadataSummary(value, namespaces));
  assert.ok(logged.includes(SPARK_CONTEXT_NAMESPACE));
  assert.doesNotMatch(logged, /sensitive-verifier-example|private/);
});

test("the missing binding is restored to the provider-verified existing namespace without migration operations", () => {
  const value = structuredClone(settings);
  value.bindings = value.bindings.filter(binding => binding.name !== "CONTEXT_LOG");
  const existing = resolveSparkStorage(value, namespaces);
  const config = sparkDeploymentConfig(generated, value, existing);
  assert.deepEqual(config.durable_objects.bindings, [{ name: "CONTEXT_LOG", class_name: "ContextLog" }]);
  assert.deepEqual(config.migrations, [{ tag: value.migration_tag }]);
  assert.doesNotMatch(JSON.stringify(config), /new_classes|new_sqlite_classes|deleted_classes|transferred_classes/);
  const repaired = { ...value, bindings: [...value.bindings, settings.bindings[0]] };
  verifySparkStorageUnchanged(existing, resolveSparkStorage(repaired, namespaces), value, repaired);
  assert.throws(() => verifySparkStorageUnchanged(existing, existing, value, value), /still missing/);
  assert.throws(() => resolveSparkStorage(value, [{ ...namespaces[0], id: "replacement" }]));
});

test("the wrapper retains the actual Wrangler failure instead of only exit 1", () => {
  const value = deploymentFailureSummary("upload progress\n\u001b[31mERROR\u001b[0m A request to the Cloudflare API failed\nreason example [code: 10000]\nLogs were written\n");
  assert.match(value, /reason example \[code: 10000\]/);
  assert.doesNotMatch(value, /upload progress|\u001b/);
});

test("each Cloudflare build must deploy its own linked Worker", () => {
  verifyLinkedBuildTarget("spark-worker-tag", "spark-worker-tag");
  verifyLinkedBuildTarget("spark-worker-tag", undefined);
  assert.throws(() => verifyLinkedBuildTarget("spark-worker-tag", "bitz-worker-tag"), /linked to another Worker/);
  assert.throws(() => verifyLinkedBuildTarget(undefined, "bitz-worker-tag"), /linked to another Worker/);
});

test("weekly verifier initialization is separate, private and does not reset an existing monitor credential", async () => {
  const writes = [];
  const before = JSON.stringify(settings);
  assert.equal(await initializeWeeklyMonitorVerifier(settings, value => writes.push(value), "fixture-owner"), true);
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0], { name: "NUCLEOSOME_PASSWORD_HASH", type: "secret_text",
    text: createHash("sha256").update("FIXTURE-OWNER").digest("hex") });
  assert.equal(JSON.stringify(settings), before);
  const existing = { ...settings, bindings: [...settings.bindings, { name: "NUCLEOSOME_PASSWORD_HASH", type: "secret_text" }] };
  assert.equal(await initializeWeeklyMonitorVerifier(existing, () => { throw new Error("must not write"); }), false);
  await assert.rejects(initializeWeeklyMonitorVerifier({ bindings: [{ name: "NUCLEOSOME_PASSWORD_HASH", type: "plain_text" }] }, () => {}));
  assert.throws(() => verifySparkStorageUnchanged(storage, storage, settings, existing));
  verifySparkStorageUnchanged(storage, storage, settings, existing, { initializedWeeklyVerifier: true });
  const unrelated = { ...existing, bindings: [...existing.bindings, { name: "OTHER_SECRET", type: "secret_text" }] };
  assert.throws(() => verifySparkStorageUnchanged(storage, storage, settings, unrelated, { initializedWeeklyVerifier: true }));
});

test("lab key is generated only once in the spark deployment",async()=>{
 const writes=[];
 assert.equal(await initializeLabKey(settings,v=>writes.push(v)),true);
 assert.equal(writes[0].name,"LAB_GUEST_KEY");
 assert.equal(writes[0].type,"secret_text");
 assert.match(writes[0].text,/^[a-f0-9]{64}$/);
 const withKey={...settings,bindings:[...settings.bindings,{name:"LAB_GUEST_KEY",type:"secret_text"}]};
 assert.equal(await initializeLabKey(withKey,v=>writes.push(v)),false);
 assert.equal(await initializeLabKey({bindings:[{name:"LAB_PASSWORD",type:"secret_text"}]},v=>writes.push(v)),false);
 assert.equal(writes.length,1);
 verifySparkStorageUnchanged(storage,storage,settings,withKey,{initializedLabKey:true});
 assert.throws(()=>verifySparkStorageUnchanged(storage,storage,settings,withKey));
 await assert.rejects(initializeLabKey({bindings:[{name:"LAB_GUEST_KEY",type:"plain_text"}]},()=>{}));
});
