import cubeBaseJson from "./generated/cube_base.json";
import departmentRatesJson from "./generated/department_rates.json";
import manifestJson from "./generated/manifest.json";
import populationJson from "./generated/population.json";
import { parseArtifact } from "./parse";
import {
  cubeSchema,
  departmentRatesSchema,
  manifestSchema,
  methodologySchemas,
  populationSchema,
  type Cube,
  type MethodologyName,
} from "./schemas";

export const BREAKDOWN_ARTIFACTS = [
  "age_group",
  "aggressor_bond",
  "attention_status",
  "prior_complaint",
  "education_level",
  "disability",
  "paid_work",
] as const;
export type BreakdownName = (typeof BREAKDOWN_ARTIFACTS)[number];

function once<T>(load: () => T): () => T {
  let value: T | undefined;
  return () => (value ??= load());
}

export const loadManifest = once(() => parseArtifact("manifest", manifestSchema, manifestJson));
export const loadCubeBase = once(() => parseArtifact("cube_base", cubeSchema, cubeBaseJson));
export const loadPopulation = once(() => parseArtifact("population", populationSchema, populationJson));
export const loadDepartmentRates = once(() =>
  parseArtifact("department_rates", departmentRatesSchema, departmentRatesJson),
);

const breakdownModules = import.meta.glob<{ default: unknown }>([
  "./generated/cube_*.json",
  "!./generated/cube_base.json",
]);

async function loadCube(name: string): Promise<Cube> {
  const load = breakdownModules[`./generated/${name}.json`];
  if (!load) throw new Error(`Unknown artifact "${name}"`);
  return parseArtifact(name, cubeSchema, (await load()).default);
}

export const loadBreakdownCube = (name: BreakdownName) => loadCube(`cube_${name}`);
export const loadFormsCube = () => loadCube("cube_forms");

const methodologyModules = import.meta.glob<{ default: unknown }>("./generated/methodology_*.json");

export async function loadMethodology(name: MethodologyName) {
  const load = methodologyModules[`./generated/methodology_${name}.json`];
  if (!load) throw new Error(`Unknown methodology report "${name}"`);
  return parseArtifact(`methodology_${name}`, methodologySchemas[name], (await load()).default);
}
