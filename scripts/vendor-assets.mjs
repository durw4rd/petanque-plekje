// Copies MapLibre's self-contained web worker to /public so the bundler can't lose it.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const src = require.resolve("maplibre-gl/dist/maplibre-gl-worker.mjs");
const { version } = require("maplibre-gl/package.json");
mkdirSync("public/vendor", { recursive: true });
copyFileSync(src, "public/vendor/maplibre-gl-worker.mjs");
console.log(`maplibre-gl worker ${version} copied to public/vendor/`);
