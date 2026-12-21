import { useRef } from "react";
import { area, line } from "d3-shape";
import { scaleLinear } from "d3-scale";
import { ACCENT, SURFACE } from "./theme";
import { useElementWidth } from "./useElementWidth";

interface SparklineProps {
  values: (number | null)[];
  color?: string;
  height?: number;
  ariaLabel?: string;
}

const PAD = 5;

export function Sparkline({ values, color = ACCENT, height = 36, ariaLabel }: SparklineProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const width = useElementWidth(ref, 120);
  const nums = values.filter((v): v is number => v !== null);
  // Shape, not magnitude: the domain hugs the data so small yearly changes stay visible.
  const min = nums.length ? Math.min(...nums) : 0;
  const max = nums.length ? Math.max(...nums) : 1;
  const span = max - min || Math.abs(max) || 1;
  const lo = min - span * 0.25;
  const hi = max + span * 0.15;
  const x = scaleLinear()
    .domain([0, Math.max(1, values.length - 1)])
    .range([PAD, width - PAD]);
  const y = scaleLinear()
    .domain([lo, hi])
    .range([height - PAD, PAD]);
  const pts = values.map((v, i) => ({ i, v }));
  const defined = (p: { v: number | null }) => p.v !== null;
  const d = line<{ i: number; v: number | null }>().defined(defined).x((p) => x(p.i)).y((p) => y(p.v ?? 0))(pts) ?? "";
  const a =
    area<{ i: number; v: number | null }>()
      .defined(defined)
      .x((p) => x(p.i))
      .y0(height - PAD)
      .y1((p) => y(p.v ?? 0))(pts) ?? "";
  const last = [...pts].reverse().find(defined);
  const key = values.join(",");

  return (
    <span ref={ref} className="block w-full">
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block max-w-full"
        {...(ariaLabel ? { role: "img", "aria-label": ariaLabel } : { "aria-hidden": true })}
      >
        <path d={a} fill={color} fillOpacity={0.12} stroke="none" className="chart-fade" key={`a-${key}`} />
        <path
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={1.75}
          strokeLinejoin="round"
          strokeLinecap="round"
          pathLength={1}
          className="chart-draw"
          key={`l-${key}`}
        />
        {last && <circle data-end cx={x(last.i)} cy={y(last.v ?? 0)} r={3.5} fill={color} stroke={SURFACE} strokeWidth={2} />}
      </svg>
    </span>
  );
}
