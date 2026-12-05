"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { reassignClientOfficer } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";

interface Officer {
  id: string;
  full_name: string | null;
  email: string | null;
  role: string;
}

interface Props {
  clientId: string;
  currentOfficerId: string | null;
  officers: Officer[];
}

export function ReassignOfficerForm({
  clientId,
  currentOfficerId,
  officers,
}: Props) {
  const router = useRouter();
  const [officerId, setOfficerId] = useState(currentOfficerId || "");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSave = async () => {
    if (!officerId) return;
    setLoading(true);
    setMsg(null);
    const res = await reassignClientOfficer(clientId, officerId);
    setMsg(res.message);
    setLoading(false);
    if (res.success) router.refresh();
  };

  return (
    <div className="border-t pt-4 space-y-2">
      <p className="text-xs font-medium text-gray-500 uppercase">
        Assigned Staff Officer
      </p>
      <div className="flex flex-wrap gap-2">
        <select
          value={officerId}
          onChange={(e) => setOfficerId(e.target.value)}
          className="h-9 flex-1 min-w-[180px] rounded-lg border border-gray-300 bg-white px-2.5 text-sm"
        >
          <option value="" disabled>
            Select staff...
          </option>
          {officers.map((o) => (
            <option key={o.id} value={o.id}>
              {o.full_name || o.email} ({o.role.replace("_", " ")})
            </option>
          ))}
        </select>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleSave}
          disabled={loading || !officerId}
        >
          {loading ? "Saving..." : "Assign"}
        </Button>
      </div>
      {msg && <p className="text-xs text-teal-700">{msg}</p>}
    </div>
  );
}
