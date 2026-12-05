"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, UserCheck } from "lucide-react";
import { searchClients } from "@/lib/actions/clients";
import type { ClientRecord } from "@/types/database";

export function ClientSearchBox() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ClientRecord[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      const rows = await searchClients(trimmed);
      setResults(rows);
      setLoading(false);
      setOpen(true);
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div ref={containerRef} className="relative w-full sm:w-64">
      <div className="relative">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={query}
          onFocus={() => {
            if (results.length > 0) setOpen(true);
          }}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search client name or ID..."
          aria-label="Search clients"
          className="h-9 w-full rounded-lg border border-gray-300 bg-gray-50 pl-9 pr-3 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
        />
      </div>

      {open && query.trim().length >= 2 && (
        <div className="absolute right-0 mt-1.5 w-full sm:w-80 rounded-xl border border-gray-200 bg-white shadow-xl z-50 overflow-hidden">
          {loading ? (
            <p className="px-3 py-3 text-xs text-gray-500">Searching clients...</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-3 text-xs text-gray-500">
              No assigned clients match &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            <ul className="divide-y max-h-72 overflow-y-auto">
              {results.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/dashboard/clients/${c.id}`}
                    onClick={() => {
                      setOpen(false);
                      setQuery("");
                    }}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-teal-50 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {c.full_name}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {c.phone} {c.national_id ? `• ID: ${c.national_id}` : ""}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 shrink-0">
                      <UserCheck className="w-3.5 h-3.5" />
                      Open
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
