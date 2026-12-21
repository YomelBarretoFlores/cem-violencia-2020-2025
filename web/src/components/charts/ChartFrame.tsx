import { useState, type ReactNode } from "react";
import { ChartLine, Table2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

interface ChartFrameProps {
  title: string;
  /** Small label above the title. */
  kicker?: string;
  /** Style the title as a serif finding headline. */
  finding?: boolean;
  /** Show a placeholder of `minHeight` px instead of the chart. */
  loading?: boolean;
  minHeight?: number;
  description?: ReactNode;
  table: ReactNode;
  headingLevel?: "h2" | "h3" | "h4";
  actions?: ReactNode;
  children: ReactNode;
}

export function ChartFrame({
  title,
  headingLevel,
  kicker,
  finding,
  loading,
  minHeight = 220,
  description,
  table,
  actions,
  children,
}: ChartFrameProps) {
  const [showTable, setShowTable] = useState(false);
  const Icon = showTable ? ChartLine : Table2;
  return (
    <Card
      title={title}
      headingLevel={headingLevel}
      kicker={kicker}
      finding={finding}
      description={description}
      actions={
        loading ? undefined : (
          <>
            {actions}
            <Button variant="ghost" size="sm" aria-pressed={showTable} onClick={() => setShowTable((v) => !v)}>
              <Icon aria-hidden className="size-3.5" />
              <span className="max-sm:sr-only">{showTable ? "Ver gráfico" : "Ver tabla"}</span>
            </Button>
          </>
        )
      }
    >
      {loading ? <Skeleton minHeight={minHeight} label={`Cargando ${title}`} /> : showTable ? table : children}
    </Card>
  );
}
