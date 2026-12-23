import { verifyGithubWriter } from "./nucleosome-oidc.mjs";
import { LAB_RELEASE, readLabStatus } from "./nucleosome-auth.mjs";

const repository = "sparkmbxtr/transformation-lab";
const ref = "refs/heads/main";
const workflow = repository + "/.github/workflows/release.yml@" + ref;
const maxBytes = 900000;

export function allowedLabRelease(c, now = Math.floor(Date.now() / 1000)) {
  return c.iss === "https://token.actions.githubusercontent.com"
    && c.aud === "spark-lab-release-" + LAB_RELEASE
    && c.repository === repository && c.repository_id === "1508411169"
    && c.repository_owner_id === "324419950" && c.repository_visibility === "private"
    && c.ref === ref && c.ref_type === "branch" && c.workflow_ref === workflow
    && (!c.job_workflow_ref || c.job_workflow_ref === workflow)
    && c.runner_environment === "github-hosted"
    && ["push","workflow_dispatch"].includes(c.event_name)
    && Number.isFinite(c.iat) && Number.isFinite(c.exp)
    && c.iat >= now - 900 && c.iat <= now + 60 && c.exp > now
    && c.exp > c.iat && c.exp - c.iat <= 900
    && (c.nbf === undefined || (Number.isFinite(c.nbf) && c.nbf <= now + 60));
}

const reply = (status, body = {}) => Response.json(body, {status, headers:{"Cache-Control":"no-store"}});
export async function publishLab(request, env) {
  if (request.method !== "POST") return reply(405);
  if (request.headers.has("origin") || request.headers.has("cookie")) return reply(403);
  if (!await verifyGithubWriter(request, allowedLabRelease)) return reply(401);
  if (request.headers.get("content-type") !== "application/octet-stream") return reply(415);
  const size = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(size) || size <= 0 || size > maxBytes || !request.body) return reply(413);
  const bytes = new Uint8Array(size);
  const reader = request.body.getReader();
  let length = 0;
  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    if (value.byteLength > size - length) {
      await reader.cancel();
      return reply(413);
    }
    bytes.set(value, length);
    length += value.byteLength;
  }
  if (length !== size) return reply(400);
  const sha = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const revision = Array.from(sha, v => v.toString(16).padStart(2, "0")).join("");
  if (revision !== LAB_RELEASE) return reply(409);
  const status = await readLabStatus(env);
  if (status.mode === "stopped") return reply(403);
  const store = env.CONTEXT_LOG.getByName("nucleosome-progress");
  if (status.revision !== revision) await store.installLab(revision, bytes.buffer);
  const current = await readLabStatus(env);
  return current.revision === revision && current.mode !== "stopped"
    ? reply(200, {installed: revision}) : reply(503);
}
