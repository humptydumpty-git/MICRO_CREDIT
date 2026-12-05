"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  filename: string;
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
  label?: string;
}

export function CsvExportButton({
  filename,
  headers,
  rows,
  label = "Download CSV",
}: Props) {
  const handleDownload = () => {
    const escape = (val: string | number | null | undefined) => {
      const s = val == null ? "" : String(val);
      return `"${s.replace(/"/g, '""')}"`;
    };

    const csv = [
      headers.map(escape).join(","),
      ...rows.map((r) => r.map(escape).join(",")),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={handleDownload}
      className="gap-1.5"
    >
      <Download className="w-3.5 h-3.5" />
      {label}
    </Button>
  );
}
