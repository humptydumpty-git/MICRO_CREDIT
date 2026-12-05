import Link from "next/link";
import { getCurrentUser } from "@/lib/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/calculations/loan";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { LoanCalculator } from "@/components/loans/LoanCalculator";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const current = await getCurrentUser();
  const profile = current?.profile;

  let activeLoansCount = 0;
  let outstandingTotal = 0;
  let collectedThisWeek = 0;
  let overdueCount = 0;

  try {
    const supabase = await createClient();
    const weekAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const todayDate = new Date().toISOString().slice(0, 10);

    const [{ data: activeLoans }, { data: recentTxns }, { count: overdueSchedCount }] =
      await Promise.all([
        supabase
          .from("loans")
          .select("id, outstanding_balance")
          .eq("status", "active"),
        supabase
          .from("transactions")
          .select("amount")
          .eq("type", "repayment")
          .gte("created_at", weekAgoIso),
        supabase
          .from("repayment_schedules")
          .select("id", { count: "exact", head: true })
          .neq("status", "paid")
          .lt("due_date", todayDate),
      ]);

    activeLoansCount = activeLoans?.length ?? 0;
    outstandingTotal = (activeLoans || []).reduce(
      (sum, l) => sum + Number(l.outstanding_balance || 0),
      0
    );
    collectedThisWeek = (recentTxns || []).reduce(
      (sum, t) => sum + Number(t.amount || 0),
      0
    );
    overdueCount = overdueSchedCount ?? 0;
  } catch {
    // Fallback to zero values if env/session unavailable
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader
        userName={profile?.full_name}
        userRole={profile?.role}
        active="dashboard"
      />

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">
            Welcome{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Overview of your microcredit portfolio
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: "Active Loans", value: String(activeLoansCount) },
            { label: "Outstanding Portfolio", value: formatCurrency(outstandingTotal) },
            { label: "Collected This Week", value: formatCurrency(collectedThisWeek) },
            { label: "Overdue Installments", value: String(overdueCount) },
          ].map((stat) => (
            <div key={stat.label} className="bg-white rounded-xl border p-4">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                {stat.label}
              </p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <LoanCalculator />

          <div className="bg-white rounded-xl border p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">
              Quick Actions
            </h3>
            <div className="space-y-2">
              <Link href="/dashboard/clients/new" className="block">
                <Button variant="outline" className="w-full justify-start">
                  + Register New Client / KYC
                </Button>
              </Link>
              <Link href="/dashboard/loans/new" className="block">
                <Button variant="outline" className="w-full justify-start">
                  + New Loan Application
                </Button>
              </Link>
              <Link href="/dashboard/repayments" className="block">
                <Button variant="outline" className="w-full justify-start">
                  Record Payment
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
