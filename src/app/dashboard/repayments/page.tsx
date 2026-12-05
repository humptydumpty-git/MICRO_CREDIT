import { getCurrentUser } from "@/lib/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { canRecordPayments, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { PaymentForm } from "@/components/forms/PaymentForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/calculations/loan";

export const dynamic = "force-dynamic";

export default async function RepaymentsPage() {
  const current = await getCurrentUser();
  const profile = current?.profile;
  const role = normalizeRole(profile?.role);
  const canRecord = canRecordPayments(role);

  let loanOptions: Array<{
    id: string;
    label: string;
    weeklyAmount: number;
    outstanding: number;
  }> = [];
  let recentPayments: Array<{
    id: string;
    clientName: string;
    amount: number;
    method: string;
    reference: string | null;
    date: string;
  }> = [];

  try {
    const supabase = await createClient();
    const [{ data: activeLoans }, { data: txns }] = await Promise.all([
      supabase
        .from("loans")
        .select("id, weekly_installment, outstanding_balance, clients(full_name)")
        .eq("status", "active")
        .order("created_at", { ascending: false }),
      supabase
        .from("transactions")
        .select("id, amount, payment_method, reference, created_at, clients(full_name, phone, email)")
        .eq("type", "repayment")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    loanOptions = (activeLoans || []).map((l: any) => ({
      id: l.id,
      label: `${l.clients?.full_name || "Client"} — Bal: ${formatCurrency(
        Number(l.outstanding_balance)
      )}`,
      weeklyAmount: Number(l.weekly_installment),
      outstanding: Number(l.outstanding_balance),
    }));

    const userEmail = (profile?.email || current?.user?.email || "").toLowerCase();
    const userPhone = profile?.phone || "";
    const filteredTxns =
      role === "client"
        ? (txns || []).filter(
            (t: any) =>
              (userEmail && t.clients?.email?.toLowerCase() === userEmail) ||
              (userPhone && t.clients?.phone === userPhone)
          )
        : txns || [];

    recentPayments = filteredTxns.map((t: any) => ({
      id: t.id,
      clientName: t.clients?.full_name || "Client",
      amount: Number(t.amount),
      method: (t.payment_method || "cash").replace("_", " "),
      reference: t.reference,
      date: new Date(t.created_at).toLocaleDateString(),
    }));
  } catch {
    // Fallback empty lists
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader userName={profile?.full_name} userRole={profile?.role} active="repayments" />

      <main className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          {canRecord ? "Repayments" : "My Payments"}
        </h1>
        <p className="text-gray-500 text-sm mb-8">
          {canRecord
            ? "Record weekly installments and view recent payments"
            : "Your recorded loan installment payments"}
        </p>

        <div className={canRecord ? "grid lg:grid-cols-3 gap-6" : ""}>
          {canRecord && (
            <div className="lg:col-span-1">
              <PaymentForm loans={loanOptions} />
            </div>
          )}

          <div className={canRecord ? "lg:col-span-2" : ""}>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recent Payments</CardTitle>
              </CardHeader>
              <CardContent>
                {recentPayments.length === 0 ? (
                  <p className="text-sm text-gray-500 py-4">
                    No repayments recorded yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {recentPayments.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between py-3 border-b last:border-0"
                      >
                        <div>
                          <p className="font-medium text-gray-900">{p.clientName}</p>
                          <p className="text-xs text-gray-500 capitalize">
                            {p.method} {p.reference ? `• ${p.reference}` : ""} • {p.date}
                          </p>
                        </div>
                        <p className="font-semibold text-teal-700">
                          {formatCurrency(p.amount)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
