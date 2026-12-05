import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/calculations/loan";
import { canApproveLoans, canDisburse, canRecordPayments } from "@/lib/utils/roles";
import { ApproveDisburseActions } from "@/components/loans/ApproveDisburseActions";
import { PaymentForm } from "@/components/forms/PaymentForm";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function LoanDetailPage({ params }: PageProps) {
  const { id } = await params;
  const current = await getCurrentUser();
  const profile = current?.profile;
  const supabase = await createClient();

  const { data: loan } = await supabase
    .from("loans")
    .select(`*, clients(id, full_name, phone, national_id, kyc_status)`)
    .eq("id", id)
    .single();

  let application: any = null;
  let schedules: any[] = [];
  let transactions: any[] = [];

  if (loan) {
    const { data: sched } = await supabase
      .from("repayment_schedules")
      .select("*")
      .eq("loan_id", loan.id)
      .order("week_number", { ascending: true });
    schedules = sched || [];

    const { data: txns } = await supabase
      .from("transactions")
      .select("*")
      .eq("loan_id", loan.id)
      .order("created_at", { ascending: false });
    transactions = txns || [];
  } else {
    const { data: app } = await supabase
      .from("loan_applications")
      .select(`*, clients(id, full_name, phone, national_id, kyc_status)`)
      .eq("id", id)
      .single();
    application = app;
  }

  if (!loan && !application) {
    notFound();
  }

  const role = profile?.role;

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader userName={profile?.full_name} userRole={role} active="loans" />

      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <Link href="/dashboard/loans" className="text-sm text-teal-700 hover:underline">
              ← Back to Loans
            </Link>
            <h1 className="text-2xl font-bold text-gray-900 mt-1">
              {loan ? "Loan Details" : "Loan Application"}
            </h1>
          </div>
        </div>

        {/* Application view */}
        {application && !loan && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Application Summary</CardTitle>
              </CardHeader>
              <CardContent className="grid sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-500">Client</p>
                  <p className="font-semibold">
                    {application.clients?.full_name || "Client"}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Status</p>
                  <p className="font-medium capitalize">{application.status}</p>
                </div>
                <div>
                  <p className="text-gray-500">Requested Principal</p>
                  <p className="font-semibold text-lg">
                    {formatCurrency(Number(application.principal))}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Weekly Installment</p>
                  <p className="font-medium">
                    {formatCurrency(Number(application.weekly_installment))}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Deposit (10%)</p>
                  <p className="font-medium text-amber-700">
                    {formatCurrency(Number(application.deposit_amount))}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Total Interest (20%)</p>
                  <p className="font-medium">
                    {formatCurrency(
                      Number(application.total_repayable) - Number(application.principal)
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Total Repayable</p>
                  <p className="font-medium">
                    {formatCurrency(Number(application.total_repayable))}
                  </p>
                </div>
                {application.guarantor_name && (
                  <div>
                    <p className="text-gray-500">Guarantor</p>
                    <p>
                      {application.guarantor_name} ({application.guarantor_relationship || "Guarantor"}) —{" "}
                      {application.guarantor_phone}
                    </p>
                  </div>
                )}
                {application.purpose && (
                  <div className="sm:col-span-2">
                    <p className="text-gray-500">Purpose</p>
                    <p>{application.purpose}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {(canApproveLoans(role) || canDisburse(role)) && (
              <ApproveDisburseActions
                applicationId={application.id}
                status={application.status}
                canApprove={canApproveLoans(role)}
                canDisburse={canDisburse(role)}
              />
            )}
          </div>
        )}

        {/* Active / Closed loan view */}
        {loan && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardContent className="pt-6">
                  <p className="text-xs text-gray-500 uppercase">Principal</p>
                  <p className="text-xl font-bold">{formatCurrency(Number(loan.principal))}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {loan.clients?.full_name || ""}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <p className="text-xs text-gray-500 uppercase">Outstanding</p>
                  <p className="text-xl font-bold text-teal-700">
                    {formatCurrency(Number(loan.outstanding_balance))}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <p className="text-xs text-gray-500 uppercase">Weekly</p>
                  <p className="text-xl font-bold">
                    {formatCurrency(Number(loan.weekly_installment))}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <p className="text-xs text-gray-500 uppercase">Deposit (10%)</p>
                  <p className="text-xl font-bold capitalize">
                    {loan.status === "closed" ? "settled" : "held"}
                  </p>
                  <p className="text-sm text-gray-500">
                    {formatCurrency(Number(loan.deposit_amount))}
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                {/* Schedule */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Repayment Schedule (12 weeks)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b text-left text-gray-500">
                            <th className="pb-2 font-medium">#</th>
                            <th className="pb-2 font-medium">Due Date</th>
                            <th className="pb-2 font-medium">Amount</th>
                            <th className="pb-2 font-medium">Paid</th>
                            <th className="pb-2 font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {schedules.map((s) => (
                            <tr key={s.id} className="border-b last:border-0">
                              <td className="py-2">{s.week_number}</td>
                              <td className="py-2">{s.due_date}</td>
                              <td className="py-2">{formatCurrency(Number(s.amount_due))}</td>
                              <td className="py-2">{formatCurrency(Number(s.amount_paid))}</td>
                              <td className="py-2">
                                <span
                                  className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                                    s.status === "paid"
                                      ? "bg-green-100 text-green-800"
                                      : s.status === "overdue"
                                      ? "bg-red-100 text-red-800"
                                      : s.status === "partial"
                                      ? "bg-yellow-100 text-yellow-800"
                                      : "bg-gray-100 text-gray-700"
                                  }`}
                                >
                                  {s.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>

                {/* Transactions */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Transaction History</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {transactions.length === 0 ? (
                      <p className="text-sm text-gray-500">No transactions yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {transactions.map((t) => (
                          <div
                            key={t.id}
                            className="flex justify-between py-2 border-b last:border-0 text-sm"
                          >
                            <div>
                              <p className="font-medium capitalize">
                                {(t.type || "transaction").replace("_", " ")}
                              </p>
                              <p className="text-xs text-gray-500">
                                {(t.payment_method || "cash").replace("_", " ")}{" "}
                                {t.reference ? `• ${t.reference}` : ""} •{" "}
                                {new Date(t.created_at).toLocaleString()}
                              </p>
                            </div>
                            <p className="font-semibold text-teal-700">
                              {formatCurrency(Number(t.amount))}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {canRecordPayments(role) && loan.status === "active" && (
                <div>
                  <PaymentForm
                    loanId={loan.id}
                    weeklyAmount={Number(loan.weekly_installment)}
                    outstanding={Number(loan.outstanding_balance)}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
