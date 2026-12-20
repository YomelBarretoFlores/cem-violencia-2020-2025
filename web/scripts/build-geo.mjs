// Builds the Peru departments TopoJSON from Natural Earth admin-1 (public domain).
// Usage: node scripts/build-geo.mjs <path to ne_10m_admin_1_states_provinces.geojson>
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { mergeArcs } from "topojson-client";
import { topology } from "topojson-server";
import { presimplify, quantile, simplify } from "topojson-simplify";

const SOURCE_SHA256 = "22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5";
// Natural Earth splits Lima Metropolitana out; CEM and INEI report one "Lima".
const MERGED_INTO = { "Lima Province": "Lima" };
const KEEP_WEIGHT_QUANTILE = 0.12;
// Callao is ~150 km2: simplifying its arcs collapses it to zero area.
const KEEP_FULL_DETAIL = new Set(["Callao"]);
const OUTPUT = new URL("../src/data/geo/peru-departments.topo.json", import.meta.url);

const [sourcePath] = process.argv.slice(2);
if (!sourcePath) throw new Error("Pass the Natural Earth admin-1 GeoJSON path");

const raw = readFileSync(sourcePath);
const digest = createHash("sha256").update(raw).digest("hex");
if (digest !== SOURCE_SHA256) throw new Error(`Unexpected source checksum ${digest}`);

const features = JSON.parse(raw.toString("utf8"))
  .features.filter((f) => f.properties.adm0_a3 === "PER")
  .map((f) => ({
    type: "Feature",
    geometry: f.geometry,
    properties: { name: MERGED_INTO[f.properties.name] ?? f.properties.name },
  }));

let topo = topology({ departments: { type: "FeatureCollection", features } }, 1e5);
topo = presimplify(topo);
const arcIndexes = (arcs) => (Array.isArray(arcs) ? arcs.flatMap(arcIndexes) : [arcs < 0 ? ~arcs : arcs]);
for (const geometry of topo.objects.departments.geometries) {
  if (!KEEP_FULL_DETAIL.has(geometry.properties.name)) continue;
  for (const index of arcIndexes(geometry.arcs)) {
    for (const point of topo.arcs[index]) point[2] = Infinity;
  }
}
topo = simplify(topo, quantile(topo, KEEP_WEIGHT_QUANTILE));

const geometries = topo.objects.departments.geometries;
const byName = Map.groupBy(geometries, (g) => g.properties.name);
topo.objects.departments.geometries = [...byName].map(([name, parts]) =>
  parts.length === 1 ? parts[0] : { ...mergeArcs(topo, parts), properties: { name } },
);
topo.objects.departments.geometries.sort((a, b) => a.properties.name.localeCompare(b.properties.name, "es"));

writeFileSync(OUTPUT, JSON.stringify(topo));
console.log(`${topo.objects.departments.geometries.length} departments -> ${OUTPUT.pathname}`);
