import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { extent, max } from "d3-array";
import { scaleLinear, scaleTime } from "d3-scale";
import { area as areaGen, line } from "d3-shape";
import { Legend } from "./Legend";
import { AXIS_TEXT, BAND, GRID, NEUTRAL_BAND, SIGNAL, SURFACE } from "./theme";
import { useElementWidth } from "./useElementWidth";

export interface LineSeries {
  id: string;
  label: string;
  color: string;
  points: { x: Date; y: number | null }[];
}

export interface LineAnnotation {
  x: Date;
  label: string;
  /** Side of the rule the label sits on. Default "right". */
  align?: "left" | "right";
  /** Circled letter drawn instead of the label; pair with <AnnotationList />. */
  marker?: string;
}

export interface LineBand {
  from: Date;
  to: Date;
  label: string;
}

interface LineChartProps {
  series: LineSeries[];
  height?: number;
  formatX: (x: Date) => string;
  formatY: (y: number) => string;
  /** Axis tick labels; defaults to formatY. */
  formatTick?: (y: number) => string;
  ariaLabel: string;
  highlightX?: { from: Date; to: Date };
  /** Vertical rules with a short label (max 2 lines) or a lettered marker. */
  annotations?: LineAnnotation[];
  /** Neutral shaded ranges with a label, e.g. months without records. */
  bands?: LineBand[];
  /** Flat fill under the line. Default: on when there is exactly one series. */
  area?: boolean;
}

const M = { top: 8, bottom: 22 };
// Approximate glyph width of the 11px tick font, used to fit the y axis labels.
const TICK_CHAR_PX = 7;
const LABEL_MAX = 14;
const NOTE_CHAR_PX = 6;
const NOTE_LINE_PX = 12;
const MARKER_R = 9;

// Greedy wrap; whatever does not fit in two lines is cut with an ellipsis.
function wrapLabel(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= maxChars) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length <= 2) return lines;
  const second = lines.slice(1).join(" ");
  return [lines[0] as string, `${second.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`];
}

export function LineChart({ series, height = 220, formatX, formatY, formatTick = formatY, ariaLabel, highlightX, annotations, bands, area }: LineChartProps) {
  const ref = useRef<HTMLElement>(null);
  const width = useElementWidth(ref);
  const [active, setActive] = useState<number | null>(null);

  // A single series is named by the card title, so it needs no end label.
  const endLabels = series.length >= 2 && series.length <= 4 && width >= 480;
  // The last x tick is centered on the edge, so the margin keeps half a year label inside.
  const right = endLabels ? 96 : 20;
  const innerH = height - M.top - M.bottom;
  const yMax = max(series.flatMap((s) => s.points.map((p) => p.y ?? 0))) || 1;
  const y = scaleLinear().domain([0, yMax]).nice(4).range([innerH, 0]);
  const yTicks = y.ticks(4);
  const left = Math.ceil(Math.max(...yTicks.map((t) => formatTick(t).length)) * TICK_CHAR_PX) + 12;
  const innerW = Math.max(40, width - left - right);

  const xs = useMemo(
    () => [...new Set(series.flatMap((s) => s.points.map((p) => p.x.getTime())))].sort((a, b) => a - b),
    [series],
  );
  const [x0, x1] = extent(xs);
  const x = scaleTime()
    .domain([new Date(x0 ?? 0), new Date(x1 ?? 1)])
    .range([0, innerW]);

  const xTicks = useMemo(() => {
    if (x0 === undefined || x1 === undefined) return [];
    const y0 = new Date(x0).getFullYear();
    const y1 = new Date(x1).getFullYear();
    if (y1 - y0 < 1) return x.ticks(3).map((d) => ({ d, text: formatX(d) }));
    const step = Math.ceil((y1 - y0 + 1) / Math.max(1, Math.floor(innerW / 64)));
    const out = [];
    for (let yr = y0; yr <= y1; yr += step) {
      const d = new Date(yr, 0, 1);
      if (d.getTime() >= x0) out.push({ d, text: String(yr) });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [x0, x1, innerW, formatX]);

  const gen = line<{ x: Date; y: number | null }>()
    .defined((p) => p.y !== null)
    .x((p) => x(p.x))
    .y((p) => y(p.y ?? 0));

  const showArea = area ?? series.length === 1;
  const areaPath = areaGen<{ x: Date; y: number | null }>()
    .defined((p) => p.y !== null)
    .x((p) => x(p.x))
    .y0(innerH)
    .y1((p) => y(p.y ?? 0));

  const activeTime = active === null ? null : (xs[active] ?? null);
  const activeValues =
    activeTime === null
      ? []
      : series.map((s) => ({ s, y: s.points.find((p) => p.x.getTime() === activeTime)?.y ?? null }));

  function onKeyDown(e: KeyboardEvent) {
    if (xs.length === 0) return;
    if (e.key === "Escape") setActive(null);
    else if (e.key === "ArrowRight") setActive((a) => (a === null ? 0 : Math.min(xs.length - 1, a + 1)));
    else if (e.key === "ArrowLeft") setActive((a) => (a === null ? xs.length - 1 : Math.max(0, a - 1)));
    else return;
    e.preventDefault();
  }

  function onPointerMove(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const t = x.invert(e.clientX - box.left - left).getTime();
    let best = 0;
    xs.forEach((v, i) => {
      if (Math.abs(v - t) < Math.abs((xs[best] ?? v) - t)) best = i;
    });
    setActive(xs.length ? best : null);
  }

  // Nudge end labels apart so neighbours stay readable.
  const ends = series
    .flatMap((s) => {
      const last = [...s.points].reverse().find((p) => p.y !== null);
      return last ? [{ s, y: y(last.y ?? 0) }] : [];
    })
    .sort((a, b) => a.y - b.y)
    .reduce<{ s: LineSeries; y: number }[]>((acc, e) => {
      const prev = acc[acc.length - 1];
      acc.push(prev && e.y - prev.y < 12 ? { ...e, y: prev.y + 12 } : e);
      return acc;
    }, []);

  const tipLeft = activeTime === null ? 0 : left + x(new Date(activeTime));
  const flip = tipLeft > width / 2;

  return (
    <figure ref={ref} className="relative m-0 flex flex-col gap-2">
      {series.length >= 2 && <Legend items={series.map((s) => ({ label: s.label, color: s.color }))} />}
      <div className="relative">
        <svg
          role="img"
          aria-label={ariaLabel}
          tabIndex={0}
          width="100%"
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="block max-w-full touch-pan-y outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent"
          onKeyDown={onKeyDown}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
        >
          <g transform={`translate(${left},${M.top})`}>
            {highlightX && (
              <rect
                x={x(highlightX.from)}
                width={Math.max(0, x(highlightX.to) - x(highlightX.from))}
                y={0}
                height={innerH}
                fill={BAND}
              />
            )}
            {bands?.map((band) => {
              const x0b = Math.max(0, x(band.from));
              const x1b = Math.min(innerW, x(band.to));
              if (x1b <= x0b) return null;
              const mid = (x0b + x1b) / 2;
              const anchor = mid < 60 ? "start" : mid > innerW - 60 ? "end" : "middle";
              const textX = anchor === "start" ? x0b : anchor === "end" ? x1b : mid;
              const lines = wrapLabel(band.label, 16);
              return (
                <g key={`${band.from.getTime()}-${band.to.getTime()}`} data-band>
                  <rect x={x0b} width={x1b - x0b} y={0} height={innerH} fill={NEUTRAL_BAND} />
                  <text x={textX} y={innerH - 6 - (lines.length - 1) * NOTE_LINE_PX} textAnchor={anchor} fontSize={11} fill={AXIS_TEXT}>
                    {lines.map((l, i) => (
                      <tspan key={i} x={textX} dy={i === 0 ? 0 : NOTE_LINE_PX}>
                        {l}
                      </tspan>
                    ))}
                  </text>
                </g>
              );
            })}
            {yTicks.map((t) => (
              <g key={t} transform={`translate(0,${y(t)})`}>
                <line x2={innerW} stroke={GRID} />
                <text x={-6} dy="0.32em" textAnchor="end" fontSize={11} fill={AXIS_TEXT}>
                  {formatTick(t)}
                </text>
              </g>
            ))}
            {xTicks.map((t) => (
              <text key={t.d.getTime()} x={x(t.d)} y={innerH + 15} textAnchor="middle" fontSize={11} fill={AXIS_TEXT}>
                {t.text}
              </text>
            ))}
            {series.map((s) => {
              const drawn = s.points.filter((p) => p.y !== null);
              const first = drawn[0];
              const last = drawn[drawn.length - 1];
              const sig = s.points.map((p) => p.y).join(",");
              return (
                <g key={s.id}>
                  {showArea && (
                    <path
                      key={`area-${sig}`}
                      data-area={s.id}
                      d={areaPath(s.points) ?? ""}
                      fill={s.color}
                      fillOpacity={0.09}
                      stroke="none"
                      className="chart-fade"
                    />
                  )}
                  <path
                    key={`line-${sig}`}
                    data-series={s.id}
                    d={gen(s.points) ?? ""}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    pathLength={1}
                    className="chart-draw"
                  />
                  {s.points.map((p, i) =>
                    p.y !== null && s.points[i - 1]?.y == null && s.points[i + 1]?.y == null ? (
                      <circle key={i} cx={x(p.x)} cy={y(p.y)} r={2.5} fill={s.color} />
                    ) : null,
                  )}
                  {first && first !== last && (
                    <circle data-start cx={x(first.x)} cy={y(first.y ?? 0)} r={4} fill={SURFACE} stroke={s.color} strokeWidth={2} />
                  )}
                  {last && (
                    <circle data-end cx={x(last.x)} cy={y(last.y ?? 0)} r={4.5} fill={s.color} stroke={SURFACE} strokeWidth={2} />
                  )}
                </g>
              );
            })}
            {annotations?.map((a) => {
              const ax = x(a.x);
              if (ax < 0 || ax > innerW) return null;
              const wanted = a.align ?? "right";
              // A label that does not fit on its side flips to the other one instead of being cut at the edge.
              const fits = (side: "left" | "right") => (side === "right" ? innerW - ax - 8 : ax - 8) >= Math.min(a.label.length, 8) * NOTE_CHAR_PX;
              const align = fits(wanted) ? wanted : wanted === "right" ? "left" : "right";
              const room = align === "right" ? innerW - ax - 8 : ax - 8;
              const lines = wrapLabel(a.label, Math.max(8, Math.min(24, Math.floor(room / NOTE_CHAR_PX))));
              const textX = align === "right" ? ax + 5 : ax - 5;
              return (
                <g key={`${a.x.getTime()}-${a.label}`} data-annotation>
                  <line x1={ax} x2={ax} y1={0} y2={innerH} stroke="#cbc4b8" strokeWidth={1} strokeDasharray="3 3" />
                  {a.marker ? (
                    <g>
                      <title>{a.label}</title>
                      <circle cx={ax} cy={MARKER_R + 1} r={MARKER_R} fill={SIGNAL} stroke={SURFACE} strokeWidth={2} />
                      <text x={ax} y={MARKER_R + 1} dy="0.35em" textAnchor="middle" fontSize={10} fontWeight={700} fill="#ffffff">
                        {a.marker}
                      </text>
                    </g>
                  ) : (
                    <text
                      x={textX}
                      y={10}
                      textAnchor={align === "right" ? "start" : "end"}
                      fontSize={11}
                      fill={AXIS_TEXT}
                      stroke={SURFACE}
                      strokeWidth={3}
                      paintOrder="stroke"
                    >
                      {lines.map((l, i) => (
                        <tspan key={i} x={textX} dy={i === 0 ? 0 : NOTE_LINE_PX}>
                          {l}
                        </tspan>
                      ))}
                    </text>
                  )}
                </g>
              );
            })}
            {endLabels &&
              ends.map((e) => (
                <text key={e.s.id} x={innerW + 6} y={e.y} dy="0.32em" fontSize={11} fill={AXIS_TEXT}>
                  {e.s.label.length > LABEL_MAX ? `${e.s.label.slice(0, LABEL_MAX - 1)}…` : e.s.label}
                </text>
              ))}
            {activeTime !== null && (
              <g pointerEvents="none">
                <line x1={x(new Date(activeTime))} x2={x(new Date(activeTime))} y2={innerH} stroke={AXIS_TEXT} strokeDasharray="3 3" />
                {activeValues.map(({ s, y: v }) =>
                  v === null ? null : (
                    <circle key={s.id} cx={x(new Date(activeTime))} cy={y(v)} r={5} fill={s.color} stroke={SURFACE} strokeWidth={2} />
                  ),
                )}
              </g>
            )}
          </g>
        </svg>
        <div
          role="status"
          className={
            activeTime === null
              ? "sr-only"
              : "pointer-events-none absolute top-1 z-10 max-w-[60%] rounded-lg border border-line bg-white px-2.5 py-2 text-xs text-ink shadow-[0_8px_24px_-12px_rgb(31_28_24/0.25)]"
          }
          style={activeTime === null ? undefined : { left: flip ? undefined : tipLeft + 8, right: flip ? width - tipLeft + 8 : undefined }}
        >
          {activeTime !== null && (
            <>
              <p className="font-medium">{formatX(new Date(activeTime))}</p>
              {activeValues.map(({ s, y: v }) => (
                <p key={s.id} className="flex items-center gap-1.5 text-ink-muted">
                  <span aria-hidden className="inline-block size-2 shrink-0 rounded-sm" style={{ backgroundColor: s.color }} />
                  <span className="min-w-0 break-words font-semibold tabular-nums text-ink">
                    {series.length > 1 && `${s.label}: `}
                    {v === null ? "Sin datos" : formatY(v)}
                  </span>
                </p>
              ))}
            </>
          )}
        </div>
      </div>
    </figure>
  );
}
