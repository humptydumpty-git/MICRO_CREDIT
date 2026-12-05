"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateClientKycStatus } from "@/lib/actions/clients";
import type { KycStatus } from "@/types/database";
import { Button } from "@/components/ui/button";

interface Props {
  clientId: string;
  currentStatus: string;
  initialNotes: string;
}

export function KycNotesForm({
  clientId,
  currentStatus,
  initialNotes,
}: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<KycStatus>(
    (["pending", "under_review", "approved", "rejected"].includes(currentStatus)
      ? currentStatus
      : "pending") as KycStatus
  );
  const [notes, setNotes] = useState(initialNotes);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    const res = await updateClientKycStatus(clientId, status, notes);
    setMsg(res.message);
    setLoading(false);
    if (res.success) router.refresh();
  };

  return (
    <form onSubmit={handleSave} className="border-t pt-4 space-y-2.5">
      <p className="text-xs font-medium text-gray-500 uppercase">
        KYC Verification Checklist &amp; Notes
      </p>
      <div className="grid sm:grid-cols-3 gap-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as KycStatus)}
          className="h-9 rounded-lg border border-gray-300 bg-white px-2.5 text-sm"
        >
          <option value="pending">Pending</option>
          <option value="under_review">Under Review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="ID verified, address visited, income confirmed..."
          className="sm:col-span-2 h-9 rounded-lg border border-gray-300 px-3 text-sm"
        />
      </div>
      {msg && <p className="text-xs text-teal-700">{msg}</p>}
      <Button type="submit" size="sm" variant="outline" disabled={loading}>
        {loading ? "Saving..." : "Save KYC Review"}
      </Button>
    </form>
  );
}
