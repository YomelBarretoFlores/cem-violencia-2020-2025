import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";
import { geoMercator, geoPath } from "d3-geo";
import type { DepartmentProperties } from "@/data/geo";
import { formatInteger } from "@/lib/format";
import { GRID, INK, SIGNAL, SURFACE } from "./theme";
import { useElementWidth } from "./useElementWidth";

interface ChoroplethProps {
  shapes: FeatureCollection<Polygon | MultiPolygon, DepartmentProperties>;
  values: Record<string, number>;
  breaks: number[];
  colors: readonly string[];
  selected: string | null;
  onSelect: (name: string) => void;
  formatValue: (v: number) => string;
  ariaLabel: string;
  /** Categorical mode: fill by category (e.g. traffic-light levels) instead of value classes. */
  categories?: { key: string; label: string; color: string }[];
  categoryOf?: Record<string, string>;
}

// Padding keeps the 2px selected outline inside the viewBox.
const PAD = 8;
const MAX_HEIGHT = 640;
// Shapes smaller than this (Callao) get a ring so a finger or cursor can still hit them.
const SMALL_AREA_PX = 160;
const HIT_RADIUS = 9;

type Anchor = "start" | "center" | "end";
const ANCHOR_SHIFT: Record<Anchor, string> = { start: "-1rem", center: "-50%", end: "calc(-100% + 1rem)" };
const ANCHOR_ARROW: Record<Anchor, string> = { start: "1rem", center: "50%", end: "calc(100% - 1rem)" };

function classOf(value: number, breaks: number[]) {
  const last = breaks.length - 2;
  for (let i = 0; i <= last; i++) if (value <= (breaks[i + 1] as number)) return i;
  return last;
}

export function Choropleth({
  shapes,
  values,
  breaks,
  colors,
  selected,
  onSelect,
  formatValue,
  ariaLabel,
  categories,
  categoryOf,
}: ChoroplethProps) {
  const ref = useRef<HTMLElement>(null);
  const width = useElementWidth(ref);
  const [hovered, setHovered] = useState<string | null>(null);
  const [activeClass, setActiveClass] = useState<number | null>(null);
  const height = Math.min(Math.round(width * 1.2), MAX_HEIGHT);

  const drawn = useMemo(() => {
    const projection = geoMercator().fitExtent(
      [
        [PAD, PAD],
        [width - PAD, height - PAD],
      ],
      shapes,
    );
    const path = geoPath(projection);
    return shapes.features.map((feature) => {
      const small = path.area(feature) < SMALL_AREA_PX;
      const centroid = path.centroid(feature);
      return { name: feature.properties.name, d: path(feature) ?? "", center: small ? centroid : null, centroid };
    });
  }, [shapes, width, height]);

  // The selected outline is painted last so no neighbour covers it.
  const ordered = [...drawn].sort((a, b) => Number(a.name === selected) - Number(b.name === selected));
  const active = hovered ?? selected;
  const activeValue = active === null ? undefined : values[active];
  const classes = categories ? categories.length : breaks.length - 1;
  const categoryIndex = (name: string) => {
    const key = categoryOf?.[name];
    return categories ? categories.findIndex((c) => c.key === key) : -1;
  };
  const groupOf = (name: string, value: number | undefined) =>
    categories ? categoryIndex(name) : value === undefined ? -1 : classOf(value, breaks);
  const fillOf = (name: string, value: number | undefined) => {
    if (categories) return categories[categoryIndex(name)]?.color ?? GRID;
    return value === undefined ? GRID : (colors[classOf(value, breaks)] ?? GRID);
  };
  const categoryText = (name: string) => {
    const label = categories?.[categoryIndex(name)]?.label;
    return label ? ` (${label.toLocaleLowerCase("es")})` : "";
  };
  const activeShape = active === null ? undefined : drawn.find((shape) => shape.name === active);
  const selectedShape = selected === null ? undefined : drawn.find((shape) => shape.name === selected);
  // Near an edge the callout grows toward the inside of the map, so it never widens the page.
  const anchor: Anchor = !activeShape
    ? "center"
    : activeShape.centroid[0] < width * 0.35
      ? "start"
      : activeShape.centroid[0] > width * 0.65
        ? "end"
        : "center";

  function onKeyDown(e: KeyboardEvent, name: string) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    onSelect(name);
  }

  return (
    <figure ref={ref} className="m-0 flex min-w-0 flex-col gap-2">
      <div className="relative">
      <svg
        role="group"
        aria-label={ariaLabel}
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block max-w-full"
      >
        <g style={{ filter: "drop-shadow(0 6px 10px rgb(31 28 24 / 0.14))" }}>
        {ordered.map(({ name, d }) => {
          const value = values[name];
          const isSelected = name === selected;
          const isHovered = name === hovered;
          const dimmed = activeClass !== null && groupOf(name, value) !== activeClass;
          return (
            <path
              key={name}
              d={d}
              role="button"
              tabIndex={0}
              aria-label={`${name}: ${value === undefined ? "sin datos" : formatValue(value)} casos por 100,000 mujeres${categoryText(name)}`}
              aria-pressed={isSelected}
              data-dimmed={dimmed ? "true" : undefined}
              opacity={dimmed ? 0.25 : 1}
              fill={fillOf(name, value)}
              stroke={isSelected ? SIGNAL : isHovered ? INK : SURFACE}
              strokeWidth={isSelected ? 2 : isHovered ? 1.5 : 1}
              strokeLinejoin="round"
              className="cursor-pointer outline-offset-1 transition-[fill,stroke,opacity] duration-300 focus-visible:outline-2 focus-visible:outline-accent"
              onClick={() => onSelect(name)}
              onKeyDown={(e) => onKeyDown(e, name)}
              onMouseEnter={() => setHovered(name)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(name)}
              onBlur={() => setHovered(null)}
            />
          );
        })}
        </g>
        {drawn.map(({ name, center }) =>
          center ? (
            <circle
              key={name}
              data-hit={name}
              aria-hidden
              cx={center[0]}
              cy={center[1]}
              r={HIT_RADIUS}
              fill="transparent"
              stroke={INK}
              strokeWidth={1}
              strokeDasharray="2 2"
              className="cursor-pointer"
              onClick={() => onSelect(name)}
              onMouseEnter={() => setHovered(name)}
              onMouseLeave={() => setHovered(null)}
            />
          ) : null,
        )}
        {selectedShape && (
          <g aria-hidden pointerEvents="none" data-pin={selectedShape.name}>
            <circle cx={selectedShape.centroid[0]} cy={selectedShape.centroid[1]} r={7} fill={SURFACE} stroke={INK} strokeWidth={2} />
            <circle cx={selectedShape.centroid[0]} cy={selectedShape.centroid[1]} r={3} fill={SIGNAL} />
          </g>
        )}
      </svg>
      {activeShape && activeValue !== undefined && (
        <div
          aria-hidden
          data-callout
          data-anchor={anchor}
          className="pointer-events-none absolute z-10 rounded-lg border border-line bg-surface px-2.5 py-1.5 whitespace-nowrap shadow-lift"
          style={{
            // Percentages of the drawing, so the callout lands right before and after the map is resized.
            left: `${(activeShape.centroid[0] / width) * 100}%`,
            top: `${(activeShape.centroid[1] / height) * 100}%`,
            transform: `translate(${ANCHOR_SHIFT[anchor]}, calc(-100% - 12px))`,
          }}
        >
          <span className="font-serif text-body font-semibold text-ink italic">{active}</span>
          <span className="ml-1.5 text-caption text-ink-muted tabular-nums">{formatValue(activeValue)}</span>
          {categories && active && <span className="ml-1.5 text-caption font-medium text-ink">{categories[categoryIndex(active)]?.label}</span>}
          <span className="absolute top-full size-2 -translate-x-1/2 -translate-y-1 rotate-45 border-r border-b border-line bg-surface" style={{ left: ANCHOR_ARROW[anchor] }} />
        </div>
      )}
      </div>
      <p role="status" className="min-h-5 text-xs text-ink-muted">
        {active === null || activeValue === undefined
          ? "Elige un departamento para ver su información."
          : `${active}: ${formatValue(activeValue)} casos por 100,000 mujeres${categoryText(active)}`}
      </p>
      <ul aria-label="Leyenda del mapa" className="flex flex-wrap gap-1.5 text-caption text-ink-muted">
        {Array.from({ length: classes }, (_, i) => (
          <li key={i}>
            <button
              type="button"
              aria-pressed={activeClass === i}
              onClick={() => setActiveClass((c) => (c === i ? null : i))}
              className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 tabular-nums transition hover:border-line-strong aria-pressed:border-ink aria-pressed:text-ink"
            >
              <span
                aria-hidden
                className="inline-block size-3 shrink-0 rounded-full"
                style={{ backgroundColor: categories ? categories[i]?.color : colors[i] }}
              />
              {categories ? categories[i]?.label : `${formatInteger(breaks[i] as number)}–${formatInteger(breaks[i + 1] as number)}`}
            </button>
          </li>
        ))}
      </ul>
    </figure>
  );
}
