# Chromatin Machine Lab

The SPARK workspace serves this interactive INO80 simulator at `/endeavors`.
The ten modules are exploratory models. All parameter changes, animation
and condition comparisons run locally in the browser.

- `lab.tsx` contains the hypotheses, equations, controls and canvas renderer.
- `structure6fml.ts` holds the downsampled structural trace from [PDB 6FML](https://www.rcsb.org/structure/6FML), described by [Eustermann et al. (2018)](https://doi.org/10.1038/s41586-018-0029-y).
- `lab.css` styles the simulator within the workspace content area.
- `client.tsx` mounts the simulator in the page served by [the Worker](../endeavors.mjs).
- [Shared navigation](../dashboard-tabs.mjs) sets header and tab dimensions for every section.

Run `npm ci` at the repository root and `npm run build:spark` for the
complete Worker build. `npm run build:endeavors` rebuilds the lab assets alone.
The standard Git deployment includes the generated client files. Only the
source is tracked.
