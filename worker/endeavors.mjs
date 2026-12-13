import { workspaceNavigation, WORKSPACE_SHELL_CSS } from "./dashboard-tabs.mjs";
import { DASHBOARD_BUILD_VERSION } from "../lib/dashboard-version.ts";

export const ENDEAVORS_HTML = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="spark-ui-build" content="${DASHBOARD_BUILD_VERSION}">
<meta name="robots" content="noindex,nofollow">
<title>SPARK BMC-LMU · ENDEAVORS · Chromatin Machine Lab</title>
<link rel="stylesheet" href="/spark-lab/lab.css?v=${DASHBOARD_BUILD_VERSION}">
<style>${WORKSPACE_SHELL_CSS}</style>
<script type="module" src="/spark-lab/lab.js?v=${DASHBOARD_BUILD_VERSION}"></script>
</head>
<body data-workspace="endeavors">
<header><div class="header-inner"><div class="brand">SPARK BMC-LMU</div><span class="header-note">Interactive models</span></div>
${workspaceNavigation("endeavors")}</header>
<main id="chromatin-lab" aria-labelledby="tab-endeavors">
<noscript>Enable JavaScript to run Chromatin Machine Lab.</noscript>
</main>
</body></html>`;
