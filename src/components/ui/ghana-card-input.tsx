"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";

export function formatGhanaCardDigits(rawInput: string): string {
  // Remove leading GHA- if present, then extract digits only (max 10 digits: 9 + 1 check digit)
  const stripped = rawInput.replace(/^GHA-?/i, "");
  const digits = stripped.replace(/[^0-9]/g, "").slice(0, 10);
  if (digits.length <= 9) {
    return digits;
  }
  return `${digits.slice(0, 9)}-${digits.slice(9, 10)}`;
}

export function toFullGhanaCard(rawInput: string): string {
  const body = formatGhanaCardDigits(rawInput);
  return body ? `GHA-${body}` : "";
}

interface GhanaCardInputProps {
  id?: string;
  name: string;
  defaultValue?: string;
  required?: boolean;
  secretToggle?: boolean;
  onFormattedChange?: (fullValue: string) => void;
}

export function GhanaCardInput({
  id = "national_id",
  name,
  defaultValue = "",
  required = false,
  secretToggle = false,
  onFormattedChange,
}: GhanaCardInputProps) {
  const [body, setBody] = React.useState(() =>
    formatGhanaCardDigits(defaultValue)
  );
  const [visible, setVisible] = React.useState(!secretToggle);

  const fullValue = body ? `GHA-${body}` : "";

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextBody = formatGhanaCardDigits(e.target.value);
    setBody(nextBody);
    onFormattedChange?.(nextBody ? `GHA-${nextBody}` : "");
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center rounded-lg border border-gray-300 bg-white focus-within:ring-2 focus-within:ring-teal-600 focus-within:border-teal-600 overflow-hidden">
        <span
          className="px-3 h-10 inline-flex items-center bg-gray-100 border-r border-gray-300 text-sm font-mono font-bold text-teal-900 select-none shrink-0"
          aria-hidden="true"
        >
          GHA-
        </span>
        <input
          id={id}
          type={visible ? "text" : "password"}
          inputMode="numeric"
          value={body}
          onChange={handleChange}
          placeholder="000000000-0"
          maxLength={11}
          required={required}
          pattern="[0-9]{9}-[0-9]"
          title="Enter 10 digits — automatically formatted as GHA-000000000-0"
          className="flex-1 h-10 px-3 text-sm font-mono tracking-wider bg-white focus:outline-none min-w-0"
        />
        {secretToggle && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide Ghana Card" : "Show Ghana Card"}
            title={visible ? "Hide Ghana Card" : "Show Ghana Card"}
            className="px-2.5 h-10 text-gray-500 hover:text-gray-800 hover:bg-gray-50 transition shrink-0"
          >
            {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>
      <input type="hidden" name={name} value={fullValue} />
      <p className="text-[11px] text-gray-500">
        Prefix <span className="font-mono font-semibold">GHA-</span> is fixed — enter the
        10 digits only (arranged as <span className="font-mono">GHA-000000000-0</span>).
      </p>
    </div>
  );
}
