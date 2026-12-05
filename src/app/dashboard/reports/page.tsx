import Link from "next/link";
import { getCurrentUser } from "@/lib/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/calculations/loan";
import { canViewReports, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const current = await getCurrentUser();
  const profile = current?.profile;
  const role = normalizeRole(profile?.role);
  const allowed = canViewReports(role);

  let metrics = {
    totalClients: 0,
    activeLoans: 0,
    outstandingBalance: 0,
    depositsHeld: 0,
    totalCollected: 0,
    overdueCount: 0,
  };

  if (allowed) {
    try {
      const supabase = await createClient();
      const todayDate = new Date().toISOString().slice(0, 10);

      const [
        { count: clientCount },
        { data: loans },
        { data: repayments },
        { count: overdue },
      ] = await Promise.all([
        supabase.from("clients").select("id", { count: "exact", head: true }),
        supabase.from("loans").select("status, outstanding_balance, deposit_amount"),
        supabase.from("transactions").select("amount").eq("type", "repayment"),
        supabase
          .from("repayment_schedules")
          .select("id", { count: "exact", head: true })
          .neq("status", "paid")
          .lt("due_date", todayDate),
      ]);

      const active = (loans || []).filter((l) => l.status === "active");
      metrics = {
        totalClients: clientCount ?? 0,
        activeLoans: active.length,
        outstandingBalance: active.reduce(
          (s, l) => s + Number(l.outstanding_balance || 0),
          0
        ),
        depositsHeld: active.reduce((s, l) => s + Number(l.deposit_amount || 0), 0),
        totalCollected: (repayments || []).reduce(
          (s, t) => s + Number(t.amount || 0),
          0
        ),
        overdueCount: overdue ?? 0,
      };
    } catch {
      // fallback zeros
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader userName={profile?.full_name} userRole={profile?.role} active="reports" />

      <main className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Reports</h1>
        <p className="text-gray-500 text-sm mb-8">
          Portfolio performance and operational reports
        </p>

        {!allowed ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-gray-600">
              Portfolio reports are restricted to Super Admin and Loan Officer roles.{" "}
              <Link href="/dashboard" className="text-teal-700 font-medium hover:underline">
                Return to Overview
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                title: "Portfolio Summary",
                desc: "Active loans & outstanding principal + interest",
                stat: `${metrics.activeLoans} active • ${formatCurrency(
                  metrics.outstandingBalance
                )}`,
              },
              {
                title: "Collection Report",
                desc: "Cumulative repayments collected",
                stat: formatCurrency(metrics.totalCollected),
              },
              {
                title: "Delinquency Report",
                desc: "Unpaid installments past due date",
                stat: `${metrics.overdueCount} overdue installments`,
              },
              {
                title: "Client Register",
                desc: "Registered clients across KYC statuses",
                stat: `${metrics.totalClients} total clients`,
              },
              {
                title: "Deposit Register",
                desc: "10% collateral deposits held on active loans",
                stat: formatCurrency(metrics.depositsHeld),
              },
              {
                title: "Transaction Ledger",
                desc: "Immutable record of disbursements, deposits & repayments",
                stat: "Live in Supabase",
              },
            ].map((r) => (
              <Card key={r.title} className="hover:border-teal-300 transition">
                <CardHeader>
                  <CardTitle className="text-base">{r.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-500">{r.desc}</p>
                  <p className="text-sm text-teal-700 mt-3 font-semibold">{r.stat}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
