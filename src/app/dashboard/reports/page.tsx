import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import { canViewReports, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { CsvExportButton } from "@/components/reports/CsvExportButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ReportsPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!canViewReports(role)) redirect("/dashboard");

  const supabase = await createClient();
  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];

  const [
    { data: loans },
    { data: transactions },
    { data: overdueSchedules },
    { count: clientCount },
  ] = await Promise.all([
    supabase.from("loans").select("*, clients(id, full_name)"),
    supabase
      .from("transactions")
      .select("*, clients(id, full_name)")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("repayment_schedules")
      .select("*, loans(id, clients(id, full_name, phone))")
      .lt("due_date", todayStr)
      .neq("status", "paid")
      .order("due_date", { ascending: true }),
    supabase.from("clients").select("*", { count: "exact", head: true }),
  ]);

  const totalDisbursed = (loans || []).reduce(
    (s, l) => s + Number(l.principal),
    0
  );
  const totalRepayable = (loans || []).reduce(
    (s, l) => s + Number(l.total_repayable),
    0
  );
  const totalOutstanding = (loans || []).reduce(
    (s, l) => s + Number(l.outstanding_balance),
    0
  );
  const totalCollected = Math.max(0, totalRepayable - totalOutstanding);

  // Delinquency Aging Buckets
  const aging = { d1_7: 0, d8_30: 0, d31_plus: 0 };
  (overdueSchedules || []).forEach((s) => {
    const dueMs = new Date(s.due_date).getTime();
    const diffDays = Math.floor((today.getTime() - dueMs) / (1000 * 60 * 60 * 24));
    const bal = Math.max(0, Number(s.amount_due) - Number(s.amount_paid || 0));
    if (diffDays <= 7) aging.d1_7 += bal;
    else if (diffDays <= 30) aging.d8_30 += bal;
    else aging.d31_plus += bal;
  });

  const txnCsvRows = (transactions || []).map((t) => {
    const c = t.clients as unknown as { full_name: string } | null;
    return [
      t.created_at,
      c?.full_name || "",
      t.type,
      Number(t.amount),
      t.payment_method,
      t.notes || "",
    ];
  });

  const delinquencyCsvRows = (overdueSchedules || []).map((s) => {
    const loan = s.loans as unknown as {
      id: string;
      clients: { full_name: string; phone: string } | null;
    } | null;
    return [
      loan?.clients?.full_name || "",
      loan?.clients?.phone || "",
      s.week_number,
      s.due_date,
      Number(s.amount_due) - Number(s.amount_paid || 0),
      s.status,
    ];
  });

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="reports"
      />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Portfolio &amp; Delinquency Reports
            </h1>
            <p className="text-sm text-gray-500">
              Live drill-down reports and CSV exports for transactions, delinquency aging,
              and collections.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <CsvExportButton
              filename={`hump-credit-transactions-${todayStr}.csv`}
              headers={["Timestamp", "Client", "Type", "Amount", "Method", "Notes"]}
              rows={txnCsvRows}
              label="Export Ledger CSV"
            />
            <CsvExportButton
              filename={`hump-credit-delinquency-${todayStr}.csv`}
              headers={["Client", "Phone", "Week", "Due Date", "Overdue Balance", "Status"]}
              rows={delinquencyCsvRows}
              label="Export Delinquency CSV"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs sm:text-sm text-gray-500">
                Total Clients
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold">{clientCount ?? 0}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs sm:text-sm text-gray-500">
                Total Disbursed
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold text-teal-700">
                {formatCurrency(totalDisbursed)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs sm:text-sm text-gray-500">
                Total Collected
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold text-green-700">
                {formatCurrency(totalCollected)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs sm:text-sm text-gray-500">
                Outstanding Balance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold text-amber-700">
                {formatCurrency(totalOutstanding)}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Delinquency Aging */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Delinquency Aging ({(overdueSchedules || []).length} Overdue Installments)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="rounded-lg border p-3 bg-amber-50/50">
                <p className="text-xs text-gray-600">1–7 Days Overdue</p>
                <p className="text-lg font-bold text-amber-700">
                  {formatCurrency(aging.d1_7)}
                </p>
              </div>
              <div className="rounded-lg border p-3 bg-orange-50/60">
                <p className="text-xs text-gray-600">8–30 Days Overdue</p>
                <p className="text-lg font-bold text-orange-700">
                  {formatCurrency(aging.d8_30)}
                </p>
              </div>
              <div className="rounded-lg border p-3 bg-red-50/60">
                <p className="text-xs text-gray-600">31+ Days Overdue</p>
                <p className="text-lg font-bold text-red-700">
                  {formatCurrency(aging.d31_plus)}
                </p>
              </div>
            </div>

            {overdueSchedules && overdueSchedules.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-gray-500">
                      <th className="py-2 pr-4 font-medium">Client</th>
                      <th className="py-2 pr-4 font-medium">Week</th>
                      <th className="py-2 pr-4 font-medium">Due Date</th>
                      <th className="py-2 pr-4 font-medium">Arrears</th>
                      <th className="py-2 font-medium">Loan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {overdueSchedules.slice(0, 20).map((s) => {
                      const loan = s.loans as unknown as {
                        id: string;
                        clients: { id: string; full_name: string } | null;
                      } | null;
                      return (
                        <tr key={s.id}>
                          <td className="py-2.5 pr-4 font-medium">
                            {loan?.clients ? (
                              <Link
                                href={`/dashboard/clients/${loan.clients.id}`}
                                className="text-teal-800 hover:underline"
                              >
                                {loan.clients.full_name}
                              </Link>
                            ) : (
                              "Client"
                            )}
                          </td>
                          <td className="py-2.5 pr-4">Week {s.week_number}</td>
                          <td className="py-2.5 pr-4 text-red-600">{s.due_date}</td>
                          <td className="py-2.5 pr-4 font-semibold text-red-700">
                            {formatCurrency(
                              Number(s.amount_due) - Number(s.amount_paid || 0)
                            )}
                          </td>
                          <td className="py-2.5">
                            {loan && (
                              <Link
                                href={`/dashboard/loans/${loan.id}`}
                                className="text-xs text-teal-700 hover:underline"
                              >
                                Open Loan
                              </Link>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Transaction Ledger */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Transaction Ledger ({(transactions || []).length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!transactions || transactions.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">No transactions recorded yet.</p>
            ) : (
              <div className="divide-y text-sm">
                {transactions.slice(0, 40).map((t) => {
                  const c = t.clients as unknown as {
                    id: string;
                    full_name: string;
                  } | null;
                  return (
                    <div
                      key={t.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-medium capitalize">
                          {t.type.replace(/_/g, " ")}
                        </span>
                        {c && (
                          <Link
                            href={`/dashboard/clients/${c.id}`}
                            className="text-xs text-teal-800 hover:underline ml-2 font-medium"
                          >
                            {c.full_name}
                          </Link>
                        )}
                        <p className="text-xs text-gray-500">
                          {t.notes || t.payment_method} •{" "}
                          {new Date(t.created_at).toLocaleString()}
                        </p>
                      </div>
                      <span className="font-semibold text-teal-700">
                        {formatCurrency(Number(t.amount))}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </>
  );
}
