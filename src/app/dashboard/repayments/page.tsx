import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import { canRecordPayments, isStaff, normalizeRole } from "@/lib/utils/roles";
import { PaymentForm } from "@/components/forms/PaymentForm";
import { ReminderSmsButton } from "@/components/repayments/ReminderSmsButton";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function RepaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ loan?: string }>;
}) {
  const { loan: selectedLoanId } = await searchParams;
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  const staff = isStaff(role);
  const supabase = await createClient();
  const today = new Date().toISOString().split("T")[0];

  if (role === "client") {
    const { data: myClient } = await supabase
      .from("clients")
      .select("id")
      .eq("user_id", current.user.id)
      .maybeSingle();

    const { data: myLoans } = myClient
      ? await supabase.from("loans").select("id").eq("client_id", myClient.id)
      : { data: [] };

    const { data: myPayments } = myLoans?.length
      ? await supabase
          .from("repayments")
          .select("*")
          .in(
            "loan_id",
            myLoans.map((l) => l.id)
          )
          .order("paid_at", { ascending: false })
      : { data: [] };

    return (
      <>
        <DashboardHeader
          userName={current.profile?.full_name || current.user.email}
          userRole={role}
          active="repayments"
        />
        <main className="max-w-4xl mx-auto px-4 py-6 sm:py-8 space-y-6">
          <h1 className="text-2xl font-bold text-gray-900">My Repayments</h1>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Payment History ({(myPayments || []).length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!myPayments || myPayments.length === 0 ? (
                <p className="text-sm text-gray-500 py-4">
                  No repayments recorded yet.
                </p>
              ) : (
                <div className="divide-y text-sm">
                  {myPayments.map((r) => (
                    <div key={r.id} className="py-3 flex justify-between">
                      <div>
                        <p className="font-medium capitalize">
                          {r.payment_method.replace("_", " ")}
                        </p>
                        <p className="text-xs text-gray-500">
                          {new Date(r.paid_at).toLocaleString()}
                        </p>
                      </div>
                      <span className="font-semibold text-teal-700">
                        {formatCurrency(Number(r.amount))}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </main>
      </>
    );
  }

  if (!canRecordPayments(role)) redirect("/dashboard");

  const [{ data: activeLoans }, { data: recentRepayments }, { data: dueQueue }] =
    await Promise.all([
      supabase
        .from("loans")
        .select("id, principal, outstanding_balance, weekly_installment, clients(id, full_name)")
        .eq("status", "active")
        .order("created_at", { ascending: false }),
      supabase
        .from("repayments")
        .select("*, loans(id, clients(id, full_name))")
        .order("paid_at", { ascending: false })
        .limit(20),
      supabase
        .from("repayment_schedules")
        .select(
          "id, week_number, due_date, expected_amount, paid_amount, loans(id, clients(id, full_name, phone))"
        )
        .lte("due_date", today)
        .neq("status", "paid")
        .order("due_date", { ascending: true })
        .limit(25),
    ]);

  const loanOptions = (activeLoans || []).map((l) => {
    const c = l.clients as unknown as { full_name: string } | null;
    return {
      id: l.id,
      label: `${c?.full_name || "Client"} — Bal: ${formatCurrency(
        Number(l.outstanding_balance)
      )}`,
      weeklyAmount: Number(l.weekly_installment),
      outstanding: Number(l.outstanding_balance),
    };
  });

  const selectedOption = loanOptions.find((l) => l.id === selectedLoanId);

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="repayments"
      />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Repayments &amp; Collections Queue
          </h1>
          <p className="text-sm text-gray-500">
            Record weekly installments and send one-click SMS reminders for due/overdue
            accounts.
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <PaymentForm
              loanId={selectedOption?.id}
              weeklyAmount={selectedOption?.weeklyAmount}
              outstanding={selectedOption?.outstanding}
              loans={loanOptions}
            />
          </div>

          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Overdue &amp; Due Today Queue ({(dueQueue || []).length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!dueQueue || dueQueue.length === 0 ? (
                  <p className="text-sm text-gray-500 py-4">
                    All due schedules are up to date.
                  </p>
                ) : (
                  <div className="divide-y">
                    {dueQueue.map((s) => {
                      const loan = s.loans as unknown as {
                        id: string;
                        clients: { id: string; full_name: string; phone: string } | null;
                      } | null;
                      const isOverdue = s.due_date < today;
                      const due =
                        Number(s.expected_amount) - Number(s.paid_amount);

                      return (
                        <div
                          key={s.id}
                          className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                        >
                          <div>
                            {staff && loan?.clients ? (
                              <Link
                                href={`/dashboard/clients/${loan.clients.id}`}
                                className="font-semibold text-teal-800 hover:underline"
                              >
                                {loan.clients.full_name}
                              </Link>
                            ) : (
                              <span className="font-semibold">
                                {loan?.clients?.full_name || "Client"}
                              </span>
                            )}
                            <p className="text-xs text-gray-500">
                              Week {s.week_number} • Due {s.due_date} •{" "}
                              <span
                                className={
                                  isOverdue
                                    ? "text-red-600 font-semibold"
                                    : "text-amber-700 font-semibold"
                                }
                              >
                                {isOverdue ? "OVERDUE" : "DUE TODAY"}
                              </span>{" "}
                              • {formatCurrency(due)}
                            </p>
                          </div>
                          <ReminderSmsButton
                            scheduleId={s.id}
                            isOverdue={isOverdue}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recent Collections</CardTitle>
              </CardHeader>
              <CardContent>
                {!recentRepayments || recentRepayments.length === 0 ? (
                  <p className="text-sm text-gray-500 py-4">
                    No repayments recorded yet.
                  </p>
                ) : (
                  <div className="divide-y text-sm">
                    {recentRepayments.map((r) => {
                      const loan = r.loans as unknown as {
                        id: string;
                        clients: { id: string; full_name: string } | null;
                      } | null;
                      return (
                        <div
                          key={r.id}
                          className="py-3 flex items-center justify-between gap-2"
                        >
                          <div>
                            {staff && loan?.clients ? (
                              <Link
                                href={`/dashboard/clients/${loan.clients.id}`}
                                className="font-medium text-teal-800 hover:underline"
                              >
                                {loan.clients.full_name}
                              </Link>
                            ) : (
                              <span className="font-medium">
                                {loan?.clients?.full_name || "Client"}
                              </span>
                            )}
                            <p className="text-xs text-gray-500 capitalize">
                              {r.payment_method.replace("_", " ")} •{" "}
                              {new Date(r.paid_at).toLocaleString()}
                            </p>
                          </div>
                          <span className="font-semibold text-teal-700">
                            {formatCurrency(Number(r.amount))}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </>
  );
}
