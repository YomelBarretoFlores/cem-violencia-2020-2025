import { useRef, useState } from "react";
import { FileDown, Sheet } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { loadBreakdownCube, loadFormsCube } from "@/data/artifacts";
import type { Selection } from "@/domain";
import type { DashboardData } from "../dashboard/viewModel";
import type { MapData } from "../dashboard/mapView";
import { selectionCsv } from "./csv";
import { buildReportModel } from "./reportModel";

type Status = "idle" | "working" | "done" | "error";

const MESSAGES: Record<Status, string> = {
  idle: "",
  working: "Generando reporte…",
  done: "Reporte descargado",
  error: "No se pudo generar el reporte",
};

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const csvName = (selection: Selection) => {
  const parts = [selection.department ?? "pais", selection.year ?? "todos"];
  return `cem-violencia-${parts.join("-").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9-]+/g, "-")}.csv`;
};

interface ReportActionsProps {
  data: DashboardData & { published: MapData["published"] };
  selection: Selection;
  // Charts are read from the page at click time so the PDF reuses exactly what is rendered.
  findSvg: (name: "trend" | "map") => SVGSVGElement | null;
}

export function ReportActions({ data, selection, findSvg }: ReportActionsProps) {
  const [status, setStatus] = useState<Status>("idle");
  const busy = useRef(false);

  async function downloadPdf() {
    if (busy.current) return;
    busy.current = true;
    setStatus("working");
    try {
      const [age, bond, forms] = await Promise.all([
        loadBreakdownCube("age_group"),
        loadBreakdownCube("aggressor_bond"),
        loadFormsCube(),
      ]);
      const model = buildReportModel({ ...data, age, bond, forms }, selection, new Date());
      const { renderReportPdf } = await import("./pdf");
      const blob = await renderReportPdf(model, { trend: findSvg("trend"), map: findSvg("map") });
      download(blob, model.fileName);
      setStatus("done");
    } catch {
      setStatus("error");
    } finally {
      busy.current = false;
    }
  }

  function downloadCsv() {
    const blob = new Blob([selectionCsv(data.cubeBase, selection)], { type: "text/csv;charset=utf-8" });
    download(blob, csvName(selection));
  }

  return (
    <section aria-label="Descargas" className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-center">
      <h2 className="text-caption font-semibold tracking-wide text-ink-subtle uppercase sm:mr-auto">Descargas</h2>
      <p role="status" className="text-caption text-ink-subtle sm:mr-2">
        {MESSAGES[status]}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button size="sm" onClick={downloadPdf} disabled={status === "working"}>
          <FileDown aria-hidden className="size-4" />
          Descargar reporte (PDF)
        </Button>
        <Button size="sm" onClick={downloadCsv}>
          <Sheet aria-hidden className="size-4" />
          Descargar datos (CSV)
        </Button>
      </div>
    </section>
  );
}
