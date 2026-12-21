import { ChartFrame, DataTable } from "@/components/charts";
import { FindingHeading } from "@/components/ui/FindingHeading";
import type { Chapter, Story as StoryModel } from "@/domain/story";
import { ChapterChart } from "./ChapterChart";

function ChapterView({ chapter }: { chapter: Chapter }) {
  const titleId = `capitulo-${chapter.id}-titulo`;
  return (
    <article
      id={`capitulo-${chapter.id}`}
      aria-labelledby={titleId}
      className="grid scroll-mt-4 gap-6 border-t border-line-strong pt-6 lg:min-h-[34rem] lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:gap-12 lg:pt-8"
    >
      <div className="flex max-w-prose flex-col gap-4">
        <FindingHeading
          as="h3"
          size="finding"
          id={titleId}
          kicker={chapter.kicker}
          title={chapter.headline}
          className="[&_h3]:text-[clamp(1.5rem,1.2rem+1vw,2rem)] [&_h3]:leading-tight"
        />
        {chapter.body.map((sentence) => (
          <p key={sentence} className="text-heading leading-7 text-ink-muted">
            {sentence}
          </p>
        ))}
      </div>
      {/* Each chart stays in view while its chapter's text scrolls past; the next chapter's chart replaces it. */}
      <div className="min-w-0 self-start [@media(min-width:1024px)_and_(min-height:760px)]:sticky [@media(min-width:1024px)_and_(min-height:760px)]:top-6">
        <ChartFrame
          headingLevel="h4"
          title={chapter.chartLabel}
          table={
            <DataTable caption={chapter.table.caption} columns={chapter.table.columns} rows={chapter.table.rows} />
          }
        >
          <ChapterChart chapter={chapter} />
        </ChartFrame>
        <p className="mt-2 text-caption text-ink-subtle">{chapter.sources}</p>
      </div>
    </article>
  );
}

export function Story({ story }: { story: StoryModel }) {
  return (
    <section aria-labelledby="datos-titulo" className="flex flex-col gap-8 border-t border-line-strong pt-8 lg:gap-12 lg:pt-12">
      <FindingHeading
        as="h2"
        id="datos-titulo"
        kicker={`El país en ${story.year}`}
        title="Lo que dicen los datos"
        lead="Cinco hallazgos sobre los casos atendidos en todo el país. No cambian con los filtros del panel que está más abajo."
      />
      {story.chapters.map((chapter) => (
        <ChapterView key={chapter.id} chapter={chapter} />
      ))}
    </section>
  );
}
