"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { updateCollateralCustody } from "@/lib/actions/collateral";
import { formatCurrency } from "@/lib/calculations/loan";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface CollateralRowData {
  id: string;
  loanId: string | null;
  clientId: string;
  clientName: string;
  clientPhone: string;
  loanStatus: string;
  collateralType: "cash" | "asset";
  cashAmount: number;
  description: string | null;
  serialOrRef: string | null;
  estimatedValue: number;
  custodyStatus: "pending_intake" | "held_in_vault" | "released" | "seized";
  custodianNotes: string | null;
}

const STATUS_BADGE: Record<string, string> = {
  pending_intake: "bg-gray-100 text-gray-700",
  held_in_vault: "bg-teal-100 text-teal-800",
  released: "bg-emerald-100 text-emerald-800",
  seized: "bg-red-100 text-red-700",
};

export function CollateralCustodyRow({
  item,
  canManage,
}: {
  item: CollateralRowData;
  canManage: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    const res = await updateCollateralCustody(new FormData(e.currentTarget));
    setMsg(res.message);
    setLoading(false);
    if (res.success) {
      setEditing(false);
      router.refresh();
    }
  };

  return (
    <div className="py-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/dashboard/clients/${item.clientId}`}
              className="font-semibold text-gray-900 hover:text-teal-700"
            >
              {item.clientName}
            </Link>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-800 capitalize">
              {item.collateralType}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-medium capitalize ${
                STATUS_BADGE[item.custodyStatus] || "bg-gray-100"
              }`}
            >
              {item.custodyStatus.replace(/_/g, " ")}
            </span>
          </div>
          <p className="text-xs text-gray-600 mt-0.5">
            {item.collateralType === "cash"
              ? `Cash Collateral: ${formatCurrency(item.cashAmount)}`
              : `Asset: ${item.description || "Physical asset"}`}
            {item.serialOrRef ? ` • Serial/Ref: ${item.serialOrRef}` : ""}
            {item.estimatedValue > 0
              ? ` • Est. Value: ${formatCurrency(item.estimatedValue)}`
              : ""}
          </p>
          {item.custodianNotes && (
            <p className="text-[11px] text-gray-500 mt-0.5">
              Custodian Note: {item.custodianNotes}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {item.loanId && (
            <Link
              href={`/dashboard/loans/${item.loanId}`}
              className="text-xs font-medium text-teal-700 hover:underline"
            >
              View Loan ({item.loanStatus})
            </Link>
          )}
          {canManage && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setEditing((v) => !v)}
            >
              {editing ? "Close" : "Update Custody"}
            </Button>
          )}
        </div>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="rounded-lg bg-gray-50 border p-3 grid sm:grid-cols-5 gap-2 items-end"
        >
          <input type="hidden" name="id" value={item.id} />

          <div>
            <label className="text-[11px] text-gray-600 block mb-1">
              Custody Status
            </label>
            <select
              name="custody_status"
              defaultValue={item.custodyStatus}
              className="flex h-9 w-full rounded-lg border border-gray-300 bg-white px-2 text-xs"
            >
              <option value="held_in_vault">Held in Vault</option>
              <option value="pending_intake">Pending Intake</option>
              <option value="released">Released to Client</option>
              <option value="seized">Seized on Default</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] text-gray-600 block mb-1">
              Serial / Tag #
            </label>
            <Input
              name="serial_or_ref"
              defaultValue={item.serialOrRef || ""}
              placeholder="e.g. SN-4421"
              className="h-9 text-xs"
            />
          </div>

          <div>
            <label className="text-[11px] text-gray-600 block mb-1">
              Est. Value (GHS)
            </label>
            <Input
              name="estimated_value"
              type="number"
              min={0}
              step="0.01"
              defaultValue={item.estimatedValue}
              className="h-9 text-xs"
            />
          </div>

          <div>
            <label className="text-[11px] text-gray-600 block mb-1">
              Custodian Note
            </label>
            <Input
              name="custodian_notes"
              defaultValue={item.custodianNotes || ""}
              placeholder="Vault shelf / release note"
              className="h-9 text-xs"
            />
          </div>

          <Button type="submit" size="sm" className="h-9" disabled={loading}>
            {loading ? "Saving..." : "Save"}
          </Button>
        </form>
      )}

      {msg && <p className="text-xs font-medium text-teal-800">{msg}</p>}
    </div>
  );
}
