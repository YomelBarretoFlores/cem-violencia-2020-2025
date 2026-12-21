import { Activity, ArrowRight, BookOpen, GitCompareArrows, LayoutDashboard, MapPinned, ShieldAlert, Users, type LucideIcon } from "lucide-react";
import { Delta } from "@/components/ui/Delta";
import { Emphasis } from "@/components/ui/Emphasis";
import { IconChip } from "@/components/ui/IconChip";
import { Kicker } from "@/components/ui/Kicker";
import { Stat } from "@/components/ui/Stat";
import type { Cover as CoverModel } from "@/domain/story";

interface CoverProps {
  cover: CoverModel;
  chapters: { id: string; number: number; topic: string }[];
}

const FIGURE_ICONS: Record<string, { icon: LucideIcon; tone: "accent" | "blue" | "signal" | "ochre"; bar: string }> = {
  casos: { icon: Users, tone: "accent", bar: "border-t-accent" },
  tasa: { icon: Activity, tone: "blue", bar: "border-t-blue" },
  severo: { icon: ShieldAlert, tone: "signal", bar: "border-t-signal" },
  departamento: { icon: MapPinned, tone: "ochre", bar: "border-t-ochre" },
};

const ENTRIES = [
  { href: "/explorar", icon: LayoutDashboard, title: "Explora el panel", text: "Filtra por año, departamento, tipo de violencia y riesgo.", primary: true },
  { href: "/comparar", tone: "blue", icon: GitCompareArrows, title: "Compara años y departamentos", text: "Siempre con los mismos meses en ambos lados." },
  { href: "/metodologia/datos", tone: "ochre", icon: BookOpen, title: "Cómo se calcularon las cifras", text: "Datos, pruebas estadísticas y modelos." },
] as const;

// Static: rendered at build time and never hydrated.
export function Cover({ cover, chapters }: CoverProps) {
  return (
    <section aria-labelledby="portada" className="flex flex-col gap-6 pt-1 pb-8 lg:gap-8 lg:pt-4 lg:pb-12">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center lg:gap-10">
        <div className="flex flex-col gap-3 lg:col-span-7 lg:gap-4">
          <Kicker>Casos atendidos · {cover.period}</Kicker>
          <h1 id="portada" className="font-serif text-title font-semibold tracking-tight text-balance text-ink">
            {cover.title}
          </h1>
          <p className="font-serif text-[clamp(1.0625rem,0.98rem+0.45vw,1.375rem)] leading-snug text-ink">
            {cover.leadParts.map((part, i) =>
              typeof part === "string" ? part : <Emphasis key={i}>{part.emphasis}</Emphasis>,
            )}
          </p>
          <p className="max-w-prose border-l-2 border-signal pl-3 text-body text-ink-muted">{cover.caveat}</p>
        </div>
        <nav aria-label="Accesos" className="rounded-tray bg-tray p-2 lg:col-span-5">
          <ul className="flex flex-col gap-2">
            {ENTRIES.map((entry) => (
              <li key={entry.href}>
                <a
                  href={entry.href}
                  className={`group flex items-center gap-3 rounded-card border p-3.5 shadow-card transition hover:-translate-y-px hover:shadow-lift ${
                    "primary" in entry ? "border-accent-strong bg-accent text-white" : "border-line/80 bg-surface text-ink"
                  }`}
                >
                  {"primary" in entry ? (
                    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/15">
                      <entry.icon className="size-4" strokeWidth={2} />
                    </span>
                  ) : (
                    <IconChip icon={entry.icon} tone={"tone" in entry ? entry.tone : "accent"} />
                  )}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-body font-semibold">{entry.title}</span>
                    <span className={`text-caption ${"primary" in entry ? "text-white/85" : "text-ink-subtle"}`}>{entry.text}</span>
                  </span>
                  <ArrowRight aria-hidden className="size-4 shrink-0 transition group-hover:translate-x-0.5" strokeWidth={2} />
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="flex flex-col gap-2">
        <ul aria-label="Cifras principales" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cover.figures.map((figure, i) => (
            <li
              key={figure.id}
              className={`min-w-0 animate-rise overflow-hidden rounded-card border border-t-[3px] border-line/80 bg-surface p-4 shadow-card sm:p-5 ${FIGURE_ICONS[figure.id]?.bar ?? ""}`}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <Stat
                icon={FIGURE_ICONS[figure.id]?.icon}
                iconTone={FIGURE_ICONS[figure.id]?.tone}
                label={figure.label}
                value={figure.value}
                size={figure.size}
                delta={figure.change ? <Delta change={figure.change.value} reference={figure.change.reference} /> : undefined}
                context={figure.context}
              />
            </li>
          ))}
        </ul>
        <p className="text-caption text-ink-subtle">
          {cover.dataDate}. Fuente: registros de los Centros Emergencia Mujer.{" "}
          <a className="font-medium text-accent underline underline-offset-2" href="/metodologia/datos">
            Cómo se calcularon las cifras
          </a>
        </p>
      </div>

      <nav aria-label="Capítulos de Lo que dicen los datos" className="flex flex-col gap-3">
        <Kicker>Lo que dicen los datos</Kicker>
        <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {chapters.map((chapter) => (
            <li key={chapter.id}>
              <a
                href={`#capitulo-${chapter.id}`}
                className="group flex h-full items-center gap-3 rounded-card border border-line/80 bg-surface px-3.5 py-3 text-ink shadow-card transition hover:-translate-y-px hover:shadow-lift"
              >
                <span aria-hidden className="font-serif text-[1.625rem] leading-none font-semibold text-accent italic tabular-nums">
                  {String(chapter.number).padStart(2, "0")}
                </span>
                <span className="text-body font-medium">
                  <span className="sr-only">Capítulo {chapter.number}: </span>
                  {chapter.topic}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </section>
  );
}
