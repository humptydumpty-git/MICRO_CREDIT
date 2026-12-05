import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import { canRecordPayments, isStaff, normalizeRole } from "@/lib/utils/roles";
import { PaymentForm } from "@/components/forms/PaymentForm";
import { OfflineSyncBar } from "@/components/repayments/OfflineSyncBar";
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
          .from("transactions")
          .select("*")
          .eq("type", "repayment")
          .in(
            "loan_id",
            myLoans.map((l) => l.id)
          )
          .order("created_at", { ascending: false })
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
                    <div key={r.id} className="py-3 flex justify-between items-center">
                      <div>
                        <p className="font-medium capitalize">
                          {(r.payment_method || "cash").replace("_", " ")}
                        </p>
                        <p className="text-xs text-gray-500">
                          {new Date(r.created_at).toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="font-semibold text-teal-700 block">
                          {formatCurrency(Number(r.amount))}
                        </span>
                        <Link
                          href={`/dashboard/repayments/${r.id}/receipt`}
                          className="text-xs text-teal-700 hover:underline"
                        >
                          Receipt
                        </Link>
                      </div>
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
        .from("transactions")
        .select("*, loans(id, clients(id, full_name))")
        .eq("type", "repayment")
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("repayment_schedules")
        .select(
          "id, week_number, due_date, amount_due, amount_paid, loans(id, clients(id, full_name, phone))"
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
            Record weekly installments (with offline field sync), print receipts, and send
            SMS reminders.
          </p>
        </div>

        <OfflineSyncBar />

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
                      const due = Math.max(
                        0,
                        Number(s.amount_due) - Number(s.amount_paid || 0)
                      );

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
                              {(r.payment_method || "cash").replace("_", " ")} •{" "}
                              {new Date(r.created_at).toLocaleString()}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="font-semibold text-teal-700 block">
                              {formatCurrency(Number(r.amount))}
                            </span>
                            <Link
                              href={`/dashboard/repayments/${r.id}/receipt`}
                              className="text-[11px] text-teal-700 hover:underline"
                            >
                              Receipt
                            </Link>
                          </div>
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
