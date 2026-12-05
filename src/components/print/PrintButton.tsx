"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton({ label = "Print / Save PDF" }: { label?: string }) {
  return (
    <Button
      type="button"
      size="sm"
      onClick={() => window.print()}
      className="gap-1.5 print:hidden"
    >
      <Printer className="w-4 h-4" />
      {label}
    </Button>
  );
}
