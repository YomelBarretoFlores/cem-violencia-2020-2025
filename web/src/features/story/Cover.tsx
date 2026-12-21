import { ArrowDown } from "lucide-react";
import { Delta } from "@/components/ui/Delta";
import { Emphasis } from "@/components/ui/Emphasis";
import { Kicker } from "@/components/ui/Kicker";
import { Stat } from "@/components/ui/Stat";
import type { Cover as CoverModel } from "@/domain/story";

interface CoverProps {
  cover: CoverModel;
  chapters: { id: string; number: number; topic: string }[];
}

// Static: rendered at build time and never hydrated.
export function Cover({ cover, chapters }: CoverProps) {
  return (
    <section aria-labelledby="portada" className="flex flex-col gap-6 pt-1 pb-8 lg:gap-8 lg:pt-6 lg:pb-12">
      <div className="flex max-w-4xl flex-col gap-3 lg:gap-4">
        <Kicker>Casos atendidos · {cover.period}</Kicker>
        <h1 id="portada" className="font-serif text-title font-semibold tracking-tight text-balance text-ink">
          {cover.title}
        </h1>
        <p className="max-w-3xl font-serif text-[clamp(1.125rem,1rem+0.55vw,1.5rem)] leading-snug text-ink">
          {cover.leadParts.map((part, i) =>
            typeof part === "string" ? part : <Emphasis key={i}>{part.emphasis}</Emphasis>,
          )}
        </p>
        <p className="max-w-prose border-l-2 border-accent pl-3 text-body text-ink-muted">{cover.caveat}</p>
      </div>

      <div className="flex flex-col gap-2">
        <ul
          aria-label="Cifras principales"
          className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-line bg-line lg:grid-cols-4"
        >
          {cover.figures.map((figure) => (
            <li key={figure.id} className="min-w-0 bg-surface p-3.5 sm:p-4">
              <Stat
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

      <nav aria-label="Capítulos de Lo que dicen los datos" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <Kicker>Lo que dicen los datos</Kicker>
          <a
            href="#explora"
            className="inline-flex h-9 items-center gap-2 rounded-md bg-accent px-3.5 text-sm font-medium text-white hover:bg-accent-strong"
          >
            Explorar los datos
            <ArrowDown aria-hidden size={16} strokeWidth={2} />
          </a>
        </div>
        <ol className="grid grid-cols-1 gap-x-6 sm:grid-cols-2 lg:grid-cols-5">
          {chapters.map((chapter) => (
            <li key={chapter.id} className="border-t border-line-strong">
              <a
                href={`#capitulo-${chapter.id}`}
                className="group flex items-baseline gap-3 py-2.5 text-ink hover:text-accent-strong"
              >
                <span aria-hidden className="font-serif text-[1.75rem] leading-none font-semibold text-accent tabular-nums">
                  {String(chapter.number).padStart(2, "0")}
                </span>
                <span className="text-body font-medium underline-offset-2 group-hover:underline">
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
