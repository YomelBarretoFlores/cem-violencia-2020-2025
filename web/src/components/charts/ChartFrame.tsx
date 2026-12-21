import { useState, type ReactNode } from "react";
import { ChartLine, Table2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

interface ChartFrameProps {
  title: string;
  description?: ReactNode;
  table: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

export function ChartFrame({ title, description, table, actions, children }: ChartFrameProps) {
  const [showTable, setShowTable] = useState(false);
  const Icon = showTable ? ChartLine : Table2;
  return (
    <Card
      title={title}
      description={description}
      actions={
        <>
          {actions}
          <Button variant="ghost" size="sm" aria-pressed={showTable} onClick={() => setShowTable((v) => !v)}>
            <Icon aria-hidden className="size-3.5" />
            {showTable ? "Ver gráfico" : "Ver tabla"}
          </Button>
        </>
      }
    >
      {showTable ? table : children}
    </Card>
  );
}
