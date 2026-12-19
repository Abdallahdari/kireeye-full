// MapLibre runs its tile work in a Web Worker that it loads from a separate file.
// The bundler doesn't serve that file, so copy it into public/ before dev and build
// (the map code points the library at /maplibre/ with setWorkerUrl).
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("maplibre-gl/package.json")) + "/dist";
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "maplibre");

mkdirSync(out, { recursive: true });
copyFileSync(join(dist, "maplibre-gl-worker.mjs"), join(out, "maplibre-gl-worker.mjs"));
console.log("[map] copied maplibre-gl-worker.mjs to public/maplibre/");
