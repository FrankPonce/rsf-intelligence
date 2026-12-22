// The map library loads its worker as a separate file, so it has to be served from /public.
import fs from "node:fs";
fs.mkdirSync("public/vendor", { recursive: true });
for (const f of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) fs.copyFileSync(`node_modules/maplibre-gl/dist/${f}`, `public/vendor/${f}`);
