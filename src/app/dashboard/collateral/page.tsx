import { redirect } from "next/navigation";
import { Shield, Lock, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import { isAdminOrManager, isStaff, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import {
  CollateralCustodyRow,
  type CollateralRowData,
} from "@/components/collateral/CollateralCustodyRow";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function CollateralPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!isStaff(role)) redirect("/dashboard");

  const supabase = await createClient();
  const { data: items } = await supabase
    .from("mc_collateral_register")
    .select("*, clients(full_name, phone), loans(status)")
    .order("created_at", { ascending: false });

  const rows: CollateralRowData[] = (items || []).map((r) => {
    const c = r.clients as unknown as { full_name?: string; phone?: string } | null;
    const l = r.loans as unknown as { status?: string } | null;
    return {
      id: r.id,
      loanId: r.loan_id,
      clientId: r.client_id,
      clientName: c?.full_name || "Client",
      clientPhone: c?.phone || "",
      loanStatus: l?.status || "active",
      collateralType: r.collateral_type === "cash" ? "cash" : "asset",
      cashAmount: Number(r.cash_amount || 0),
      description: r.description,
      serialOrRef: r.serial_or_ref,
      estimatedValue: Number(r.estimated_value || 0),
      custodyStatus: r.custody_status,
      custodianNotes: r.custodian_notes,
    };
  });

  const heldCount = rows.filter((r) => r.custodyStatus === "held_in_vault").length;
  const releasedCount = rows.filter((r) => r.custodyStatus === "released").length;
  const totalEstValue = rows
    .filter((r) => r.custodyStatus === "held_in_vault")
    .reduce((s, r) => s + (r.estimatedValue || r.cashAmount), 0);

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="collateral"
      />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Collateral Register &amp; Asset Custody
          </h1>
          <p className="text-sm text-gray-500">
            Track pledged cash collateral and physical assets held in vault, serial
            tags, valuation, and releases upon loan closure.
          </p>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-gray-500 flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-teal-700" />
                Held in Vault
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-teal-700">{heldCount}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-gray-500 flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-indigo-700" />
                Total Vault Collateral Value
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-gray-900">
                {formatCurrency(totalEstValue)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-gray-500 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                Released Items
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-emerald-700">{releasedCount}</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Registered Collateral Items ({rows.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {rows.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">
                No collateral-backed loans disbursed yet.
              </p>
            ) : (
              <div className="divide-y">
                {rows.map((item) => (
                  <CollateralCustodyRow
                    key={item.id}
                    item={item}
                    canManage={isAdminOrManager(role)}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </>
  );
}
