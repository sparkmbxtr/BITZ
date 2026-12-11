# Cloudflare Workers deployment

This repository deploys the neutral `bitz` display Worker. With the Workers
account subdomain set to `bioengineering`, its public address is
`bitz.bioengineering.workers.dev`.

The display Worker serves the interface and its own build fingerprint. All
protected API routes are forwarded through a private Cloudflare service binding
to the existing credential-bearing backend Worker. Sensor IDs, secrets, pairing
state, and report storage therefore remain in one backend and are not copied to
the public display Worker.

## Cloudflare Builds

- Production branch: `main`
- Build command: `npm run build`
- Deploy command: `npm run deploy`
- Root directory: `/`

The deploy setting must use the npm script exactly as written above; `npx run deploy` is not a valid equivalent.

The neutral display's source configuration is `wrangler.bitz.jsonc`. Vite
selects it automatically in the existing `bitz` linked build. For a local build
targeting this display explicitly, use `npm run build:bitz` before deployment.

## Automatic display updates

After a display loads the updater-enabled page, it checks `/api/display-version`
every 30 seconds. Two consistent observations of a different build trigger an
automatic navigation to the new page, usually within one minute of deployment.
The build fingerprint covers application source, styles, assets and build inputs.
The version endpoint is independent of the sensor connection and uses no-store
headers. Existing tabs that predate this feature adopt it on their next normal
page load; this rollout sends them no restart or recovery command.

Updates wait while a report is open or the page is hidden. The
display preserves its saved login, presentation layout and scroll position.
An in-memory-only login must have a verified persistent cookie before navigating.
Network failures retain the current page, and repeated attempts to load the same
build are limited to prevent reload loops. Browser-native fullscreen remains
subject to the device browser's navigation policy; the dashboard's fitted
presentation layout is restored automatically.

These production secrets stay on the backend Worker. Never copy them to the
`bitz` display Worker and never commit their values to Git:

- `AIRQ_API_KEY`
- `AIRQ_LAB_DEVICE_ID`
- `AIRQ_OFFICE_DEVICE_ID`
- `AIRQ_GAS_CYLINDER_ROOM_DEVICE_ID` (optional)
- `DASHBOARD_PASSWORD_HASH`
- `DASHBOARD_SESSION_SECRET`
- `MONITOR_EXPORT_TOKEN`

Set `AIRQ_GAS_CYLINDER_ROOM_DEVICE_ID` on the existing `spark` backend once
the Gas Cylinder Room device is registered with the air-Q account used by
`AIRQ_API_KEY`. Until then, its display option shows that the sensor is
unconfigured. Its session-protected live feed is requested separately from
the Lab and Office feeds and their weekly export. HCl readings use the air-Q
channel's µg/m³ values and are available wherever the sensor supplies them.

`MONITOR_EXPORT_TOKEN` is a separate server-to-server secret for importing the
weekly sensor history. It is accepted only as a Bearer authorization header for
explicit exports from `GET /api/airq`; it is never sent to dashboard visitors or
stored in the browser. The weekly workflow normally uses a short-lived GitHub
OIDC identity instead of this long-lived fallback token.


The `Publish weekly airQ report` workflow runs on Sunday after the completed
Monday-Saturday period. It retrieves the protected exports, creates the A2
landscape chart report, validates the PDF and its SHA-256 digest, and uploads it
through the same short-lived GitHub OIDC trust path. The Worker stores the PDF
in bounded SQLite chunks inside the existing Durable Object. A single current
pointer is changed only after a complete read-back and hash verification, so a
failed replacement leaves the previous report untouched. The dashboard serves
only the exact most recently completed Monday-Saturday filename and never falls
back to an older week.

When `AIRQ_API_KEY` is configured as a Worker secret, visitors are never asked
for the air-Q API key. They see only the dashboard password gate.
