import { loadCubeBase, loadDepartmentRates, loadManifest, loadPopulation } from "@/data/artifacts";
import type { RiskLevel } from "@/data/constants";
import { DepartmentComparison } from "./DepartmentComparison";
import { Field } from "./Field";
import { comparisonDomain } from "./params";
import { useComparisonParams } from "./useComparisonParams";
import { YearComparison } from "./YearComparison";

const cubeBase = loadCubeBase();
const population = loadPopulation();
const published = loadDepartmentRates();
const monthsByYear = loadManifest().months_by_year;
const domain = comparisonDomain(cubeBase, monthsByYear);
const ALL = "";

export function ComparisonPage() {
  const { params, update } = useComparisonParams(domain);
  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Filtros" className="grid grid-cols-1 gap-3 rounded-card border border-line bg-surface p-3 sm:grid-cols-2">
        <Field
          id="comparar-tipo"
          label="Tipo de violencia"
          value={params.violenceType ?? ALL}
          onChange={(value) => update({ violenceType: value || null })}
          options={[{ value: ALL, label: "Todos los tipos" }, ...domain.violenceTypes.map((t) => ({ value: t, label: t }))]}
        />
        <Field
          id="comparar-riesgo"
          label="Nivel de riesgo"
          value={params.risk ?? ALL}
          onChange={(value) => update({ risk: (value || null) as RiskLevel | null })}
          options={[{ value: ALL, label: "Todos los niveles" }, ...domain.risks.map((r) => ({ value: r, label: r }))]}
        />
      </section>
      <YearComparison cubeBase={cubeBase} domain={domain} monthsByYear={monthsByYear} params={params} onChange={update} />
      <DepartmentComparison
        cubeBase={cubeBase}
        population={population}
        published={published}
        domain={domain}
        monthsByYear={monthsByYear}
        params={params}
        onChange={update}
      />
    </div>
  );
}
