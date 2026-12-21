import { useState, type ReactNode } from "react";
import { BarList, Choropleth, LineChart, StackedBarChart } from "@/components/charts";
import { AnnotationList } from "@/components/ui/AnnotationList";
import { loadDepartmentShapes } from "@/data/geo";
import type { Chapter, YearMonth } from "@/domain/story";
import { formatInteger, formatMonthYear, formatPercent, formatRate } from "@/lib/format";
import { ACCENT } from "@/components/charts/theme";
import { MAP_SEQUENTIAL, RISK_COLORS } from "@/styles/palette";

const shapes = loadDepartmentShapes();
const date = ({ year, month }: YearMonth) => new Date(Date.UTC(year, month - 1, 1));
const share = (value: number) => formatPercent(value, 1);

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-caption font-semibold tracking-[0.06em] text-ink-muted uppercase">{label}</p>
      {children}
    </div>
  );
}

function PlaceChart({ chart, label }: { chart: Extract<Chapter, { id: "donde" }>["chart"]; label: string }) {
  const [selected, setSelected] = useState(chart.selected);
  return (
    <div className="flex flex-col gap-4">
      <div className="mx-auto w-full max-w-[21rem]">
        <Choropleth
          shapes={shapes}
          values={chart.values}
          breaks={chart.breaks}
          colors={MAP_SEQUENTIAL}
          selected={selected}
          onSelect={setSelected}
          formatValue={formatRate}
          ariaLabel={label}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Group label="Tasas más altas">
          <BarList ariaLabel="Tres departamentos con la tasa más alta" items={chart.highest} formatValue={formatRate} accent="first" />
        </Group>
        <Group label="Tasas más bajas">
          <BarList ariaLabel="Tres departamentos con la tasa más baja" items={chart.lowest} formatValue={formatRate} accent="none" />
        </Group>
      </div>
    </div>
  );
}

export function ChapterChart({ chapter }: { chapter: Chapter }) {
  switch (chapter.id) {
    case "evolucion": {
      const { points, bands, annotations, notes } = chapter.chart;
      return (
        <div className="flex flex-col gap-4">
          <LineChart
            ariaLabel={chapter.chartLabel}
            height={260}
            series={[{ id: "cases", label: "Casos", color: ACCENT, points: points.map((p) => ({ x: date(p), y: p.cases })) }]}
            formatX={(x) => formatMonthYear(x.getUTCFullYear(), x.getUTCMonth() + 1)}
            formatY={formatInteger}
            bands={bands.map((b) => ({ from: date(b.from), to: date(b.to), label: b.label }))}
            annotations={annotations.map((a) => ({ x: date(a.at), label: a.label, marker: a.marker, align: a.align }))}
          />
          <AnnotationList items={notes} />
        </div>
      );
    }
    case "tipos":
      return (
        <StackedBarChart
          ariaLabel={chapter.chartLabel}
          categories={chapter.chart.categories}
          keys={chapter.chart.keys.map((k) => ({ ...k, color: RISK_COLORS[k.key as keyof typeof RISK_COLORS] }))}
          formatValue={formatInteger}
        />
      );
    case "quienes":
      return (
        <div className="flex flex-col gap-5">
          <Group label="Edad">
            <BarList ariaLabel="Casos según grupo de edad" items={chapter.chart.age} formatValue={share} accent="first" />
          </Group>
          <Group label="Vínculo con el agresor">
            <BarList ariaLabel="Casos según vínculo con el agresor" items={chapter.chart.bond} formatValue={share} accent="first" />
          </Group>
        </div>
      );
    case "donde":
      return <PlaceChart chart={chapter.chart} label={chapter.chartLabel} />;
    case "formas":
      return <BarList ariaLabel={chapter.chartLabel} items={chapter.chart.items} formatValue={share} accent="first" />;
  }
}
