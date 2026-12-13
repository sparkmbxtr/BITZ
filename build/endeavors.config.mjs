import { defineConfig } from "vite";

// Build the native React view before Vinext copies the shared static assets.
// The source, simulation and 6FML trace live together in worker/endeavors.
export default defineConfig({
  publicDir: false,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  css: { postcss: { plugins: [] } },
  build: {
    outDir: "public/spark-lab",
    emptyOutDir: true,
    lib: {
      entry: "worker/endeavors/client.tsx",
      formats: ["es"],
      fileName: () => "lab.js",
      cssFileName: "lab",
    },
  },
});
