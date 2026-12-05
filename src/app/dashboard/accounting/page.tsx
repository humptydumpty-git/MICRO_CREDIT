import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import { canViewReports, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { CsvExportButton } from "@/components/reports/CsvExportButton";
import { ExpenseForm } from "@/components/accounting/ExpenseForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function AccountingPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!canViewReports(role)) redirect("/dashboard");

  const supabase = await createClient();
  const [
    { data: loans },
    { data: clients },
    { data: transactions },
    { data: expenses },
    { data: salaries },
    { data: branches },
  ] = await Promise.all([
    supabase
      .from("loans")
      .select("*, clients(id, full_name)")
      .order("created_at", { ascending: false }),
    supabase.from("clients").select("id, full_name, form_fee, created_at"),
    supabase
      .from("transactions")
      .select("*, clients(id, full_name)")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("mc_branch_expenses")
      .select("*, branches(name)")
      .order("expense_date", { ascending: false })
      .limit(50),
    supabase.from("staff_salaries").select("net_pay"),
    supabase.from("branches").select("id, name").order("name", { ascending: true }),
  ]);

  const totalAccumulatedInterest = (loans || []).reduce(
    (sum, l) => sum + Number(l.interest_amount || 0),
    0
  );
  const totalProcessingFees = (loans || []).reduce(
    (sum, l) => sum + Number(l.processing_fee || 0),
    0
  );
  const totalPenalties = (loans || []).reduce(
    (sum, l) => sum + Number(l.penalty_amount || 0),
    0
  );
  const totalLoanFormFees = (loans || []).reduce(
    (sum, l) => sum + Number(l.form_fee || 0),
    0
  );
  const totalClientFormFees = (clients || []).reduce(
    (sum, c) => sum + Number(c.form_fee || 0),
    0
  );
  const totalFormFees = totalLoanFormFees + totalClientFormFees;

  const totalRevenue =
    totalAccumulatedInterest +
    totalProcessingFees +
    totalFormFees +
    totalPenalties;

  const totalExpenses = (expenses || [])
    .filter((e) => e.status === "approved")
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const totalPayroll = (salaries || []).reduce(
    (sum, s) => sum + Number(s.net_pay || 0),
    0
  );
  const totalWriteOffs = (loans || [])
    .filter((l) => l.status === "written_off")
    .reduce((sum, l) => sum + Number(l.outstanding_balance || 0), 0);

  const netProfit = totalRevenue - totalExpenses - totalPayroll - totalWriteOffs;

  const depositsHeld = (loans || [])
    .filter((l) => (l.deposit_status || "held") === "held")
    .reduce((sum, l) => sum + Number(l.deposit_amount || 0), 0);
  const depositsApplied = (loans || [])
    .filter((l) => l.deposit_status === "applied")
    .reduce((sum, l) => sum + Number(l.deposit_amount || 0), 0);
  const depositsRefunded = (loans || [])
    .filter((l) => l.deposit_status === "refunded")
    .reduce((sum, l) => sum + Number(l.deposit_amount || 0), 0);

  const csvRows = (loans || []).map((l) => {
    const c = l.clients as unknown as { full_name: string } | null;
    return [
      l.id,
      c?.full_name || "Client",
      Number(l.principal),
      Number(l.interest_amount),
      Number(l.processing_fee || 0),
      Number(l.form_fee || 0),
      Number(l.deposit_amount),
      l.deposit_status || "held",
      l.status,
      l.disbursed_at,
    ];
  });

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="accounting"
      />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Accounting, Branch Expenses &amp; Net P&amp;L
            </h1>
            <p className="text-sm text-gray-500">
              Interest, fees, penalties, operating expenses, payroll outflows, and
              10% collateral deposit liability.
            </p>
          </div>
          <CsvExportButton
            filename={`hump-credit-accounting-${new Date().toISOString().split("T")[0]}.csv`}
            headers={[
              "Loan ID",
              "Client",
              "Principal",
              "Interest (20%)",
              "Processing Fee (3%)",
              "Form Fee",
              "10% Deposit",
              "Deposit Status",
              "Loan Status",
              "Disbursed At",
            ]}
            rows={csvRows}
            label="Export Accounting CSV"
          />
        </div>

        {/* True Profit & Loss Summary */}
        <Card className="border-teal-200 bg-gradient-to-r from-teal-50/60 to-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-teal-950">
              Net Profit &amp; Loss (P&amp;L) Statement
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 lg:grid-cols-5 gap-4 text-sm">
            <div>
              <span className="text-xs text-gray-500 block">Gross Operating Income</span>
              <span className="text-lg font-bold text-teal-700">
                {formatCurrency(totalRevenue)}
              </span>
            </div>
            <div>
              <span className="text-xs text-gray-500 block">Branch Expenses</span>
              <span className="text-lg font-bold text-red-700">
                - {formatCurrency(totalExpenses)}
              </span>
            </div>
            <div>
              <span className="text-xs text-gray-500 block">Staff Payroll Paid</span>
              <span className="text-lg font-bold text-red-700">
                - {formatCurrency(totalPayroll)}
              </span>
            </div>
            <div>
              <span className="text-xs text-gray-500 block">Written-Off Loans</span>
              <span className="text-lg font-bold text-amber-700">
                - {formatCurrency(totalWriteOffs)}
              </span>
            </div>
            <div>
              <span className="text-xs text-gray-500 block">Net Operating Profit</span>
              <span
                className={`text-xl font-extrabold ${
                  netProfit >= 0 ? "text-emerald-700" : "text-red-700"
                }`}
              >
                {formatCurrency(netProfit)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Revenue Breakdown */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs sm:text-sm text-gray-500">
                Accumulated Interest (20%)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold text-teal-700">
                {formatCurrency(totalAccumulatedInterest)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs sm:text-sm text-gray-500">
                Processing Fees (3%)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold text-indigo-700">
                {formatCurrency(totalProcessingFees)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs sm:text-sm text-gray-500">
                Form Fees &amp; Penalties
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold text-amber-700">
                {formatCurrency(totalFormFees + totalPenalties)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs sm:text-sm text-gray-500">
                10% Deposits Held
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold text-gray-900">
                {formatCurrency(depositsHeld)}
              </p>
              <p className="text-[11px] text-gray-500 mt-1">
                Applied: {formatCurrency(depositsApplied)} • Refunded:{" "}
                {formatCurrency(depositsRefunded)}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Operating Expense Entry + Recent Expenses */}
        <div className="grid lg:grid-cols-2 gap-6">
          <ExpenseForm branches={branches || []} />

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Recent Operating Expenses ({(expenses || []).length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!expenses || expenses.length === 0 ? (
                <p className="text-sm text-gray-500 py-4">
                  No operating expenses recorded yet.
                </p>
              ) : (
                <div className="divide-y max-h-[380px] overflow-y-auto text-sm">
                  {expenses.map((e) => {
                    const br = e.branches as unknown as { name?: string } | null;
                    return (
                      <div
                        key={e.id}
                        className="py-2.5 flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-medium text-gray-900">{e.category}</p>
                          <p className="text-xs text-gray-500">
                            {e.expense_date} • {e.description}
                            {br?.name ? ` (${br.name})` : ""}
                          </p>
                        </div>
                        <span className="font-semibold text-red-700">
                          -{formatCurrency(Number(e.amount))}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Loan Revenue Table */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Loan-Level Revenue Ledger</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-gray-500">
                    <th className="py-2 pr-4 font-medium">Client</th>
                    <th className="py-2 pr-4 font-medium">Principal</th>
                    <th className="py-2 pr-4 font-medium">Interest (20%)</th>
                    <th className="py-2 pr-4 font-medium">Processing (3%)</th>
                    <th className="py-2 pr-4 font-medium">Form Fee</th>
                    <th className="py-2 font-medium">Deposit Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(loans || []).map((l) => {
                    const c = l.clients as unknown as {
                      id: string;
                      full_name: string;
                    } | null;
                    return (
                      <tr key={l.id} className="hover:bg-gray-50">
                        <td className="py-2.5 pr-4 font-medium">
                          {c ? (
                            <Link
                              href={`/dashboard/clients/${c.id}`}
                              className="text-teal-800 hover:underline"
                            >
                              {c.full_name}
                            </Link>
                          ) : (
                            "Client"
                          )}
                        </td>
                        <td className="py-2.5 pr-4">
                          {formatCurrency(Number(l.principal))}
                        </td>
                        <td className="py-2.5 pr-4 text-teal-700 font-medium">
                          {formatCurrency(Number(l.interest_amount))}
                        </td>
                        <td className="py-2.5 pr-4 text-indigo-700 font-medium">
                          {formatCurrency(Number(l.processing_fee || 0))}
                        </td>
                        <td className="py-2.5 pr-4">
                          {formatCurrency(Number(l.form_fee || 0))}
                        </td>
                        <td className="py-2.5 capitalize">
                          {l.deposit_status || "held"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Recent Ledger Transactions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Recent Ledger Entries ({(transactions || []).length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y text-sm">
              {(transactions || []).slice(0, 15).map((t) => {
                const c = t.clients as unknown as { full_name: string } | null;
                return (
                  <div
                    key={t.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-medium capitalize">
                        {t.type.replace(/_/g, " ")}
                      </span>
                      <span className="text-xs text-gray-500 ml-2">
                        {c?.full_name || "Client"} • {t.notes || t.payment_method}
                      </span>
                    </div>
                    <span className="font-semibold text-gray-900">
                      {formatCurrency(Number(t.amount))}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </main>
    </>
  );
}
