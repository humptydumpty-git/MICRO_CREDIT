import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import {
  canApproveLoans,
  canDisburseLoans,
  canRecordPayments,
  isStaff,
  normalizeRole,
} from "@/lib/utils/roles";
import { ApproveDisburseActions } from "@/components/loans/ApproveDisburseActions";
import { DepositActionsCard } from "@/components/loans/DepositActionsCard";
import { LoanAgreementCard } from "@/components/loans/LoanAgreementCard";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function LoanOrApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  const staff = isStaff(role);
  const supabase = await createClient();

  // Try as disbursed loan first
  const { data: loan } = await supabase
    .from("loans")
    .select("*, clients(id, full_name, phone, national_id, address)")
    .eq("id", id)
    .maybeSingle();

  if (loan) {
    const [{ data: schedules }, { data: repayments }, { data: agreement }] =
      await Promise.all([
        supabase
          .from("repayment_schedules")
          .select("*")
          .eq("loan_id", loan.id)
          .order("week_number", { ascending: true }),
        supabase
          .from("repayments")
          .select("*")
          .eq("loan_id", loan.id)
          .order("paid_at", { ascending: false }),
        supabase
          .from("loan_agreements")
          .select("*")
          .eq("loan_id", loan.id)
          .maybeSingle(),
      ]);

    const client = loan.clients as unknown as {
      id: string;
      full_name: string;
      phone: string;
      national_id: string | null;
      address: string | null;
    } | null;

    const paidWeeksCount = (schedules || []).filter(
      (s) => s.status === "paid"
    ).length;

    const fallbackAgreement =
      agreement?.agreement_text ||
      `HUMP CREDIT MICROCREDIT LOAN AGREEMENT\nBorrower: ${
        client?.full_name || "Client"
      }\nPrincipal: ${formatCurrency(
        Number(loan.principal)
      )}\nInterest (20% flat): ${formatCurrency(
        Number(loan.interest_amount)
      )}\nCollateral Deposit (10%): ${formatCurrency(
        Number(loan.deposit_amount)
      )}\nProcessing Fee (3%): ${formatCurrency(
        Number(loan.processing_fee || 0)
      )}\nWeekly Installment (12 weeks): ${formatCurrency(
        Number(loan.weekly_installment)
      )}`;

    return (
      <>
        <DashboardHeader
          userName={current.profile?.full_name || current.user.email}
          userRole={role}
          active="loans"
        />

        <main className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/dashboard/loans"
              className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Loans
            </Link>

            {canRecordPayments(role) && loan.status === "active" && (
              <Link
                href={`/dashboard/repayments?loan=${loan.id}`}
                className="px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800"
              >
                Record Repayment
              </Link>
            )}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-gray-500">Client</CardTitle>
              </CardHeader>
              <CardContent>
                {staff && client ? (
                  <Link
                    href={`/dashboard/clients/${client.id}`}
                    className="font-semibold text-teal-800 hover:underline block"
                  >
                    {client.full_name}
                  </Link>
                ) : (
                  <p className="font-semibold">{client?.full_name}</p>
                )}
                <p className="text-xs text-gray-500">{client?.phone}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-gray-500">Principal</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-bold">
                  {formatCurrency(Number(loan.principal))}
                </p>
                <p className="text-xs text-gray-500 capitalize">
                  Status: {loan.status}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-gray-500">
                  Outstanding Balance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-bold text-teal-700">
                  {formatCurrency(Number(loan.outstanding_balance))}
                </p>
                <p className="text-xs text-gray-500">
                  Of {formatCurrency(Number(loan.total_repayable))}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-gray-500">
                  10% Deposit Held
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-bold text-amber-700">
                  {formatCurrency(Number(loan.deposit_amount))}
                </p>
                <p className="text-xs text-gray-500 capitalize">
                  {loan.deposit_status || "held"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-gray-500">
                  Fees (3% + Form)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-bold text-indigo-700">
                  {formatCurrency(
                    Number(loan.processing_fee || 0) + Number(loan.form_fee || 0)
                  )}
                </p>
                <p className="text-xs text-gray-500">Collected revenue</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    12-Week Repayment Schedule ({paidWeeksCount}/12 Paid)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left text-gray-500">
                          <th className="py-2 pr-4 font-medium">Week</th>
                          <th className="py-2 pr-4 font-medium">Due Date</th>
                          <th className="py-2 pr-4 font-medium">Expected</th>
                          <th className="py-2 pr-4 font-medium">Paid</th>
                          <th className="py-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {(schedules || []).map((s) => (
                          <tr key={s.id}>
                            <td className="py-2.5 pr-4 font-medium">
                              Week {s.week_number}
                            </td>
                            <td className="py-2.5 pr-4 text-gray-600">{s.due_date}</td>
                            <td className="py-2.5 pr-4">
                              {formatCurrency(Number(s.expected_amount))}
                            </td>
                            <td className="py-2.5 pr-4 text-teal-700 font-medium">
                              {formatCurrency(Number(s.paid_amount))}
                            </td>
                            <td className="py-2.5">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                                  s.status === "paid"
                                    ? "bg-green-100 text-green-800"
                                    : s.status === "partial"
                                    ? "bg-amber-100 text-amber-800"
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

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Recorded Repayments ({(repayments || []).length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!repayments || repayments.length === 0 ? (
                    <p className="text-sm text-gray-500">No repayments yet.</p>
                  ) : (
                    <div className="divide-y text-sm">
                      {repayments.map((r) => (
                        <div
                          key={r.id}
                          className="py-2.5 flex items-center justify-between"
                        >
                          <div>
                            <span className="font-medium capitalize">
                              {r.payment_method.replace("_", " ")}
                            </span>
                            {r.reference_no && (
                              <span className="text-xs text-gray-500 ml-2">
                                Ref: {r.reference_no}
                              </span>
                            )}
                            <span className="text-xs text-gray-400 block">
                              {new Date(r.paid_at).toLocaleString()}
                            </span>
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
            </div>

            <div className="space-y-6">
              <DepositActionsCard
                loanId={loan.id}
                loanStatus={loan.status}
                depositAmount={Number(loan.deposit_amount)}
                depositStatus={loan.deposit_status || "held"}
                paidWeeksCount={paidWeeksCount}
                canApply={canRecordPayments(role) || canApproveLoans(role)}
                canRefund={canDisburseLoans(role) || canApproveLoans(role)}
              />

              <LoanAgreementCard
                loanId={loan.id}
                agreementText={fallbackAgreement}
                status={agreement?.status || "pending"}
                signedAt={agreement?.signed_at || null}
              />
            </div>
          </div>
        </main>
      </>
    );
  }

  // Otherwise try as loan application
  const { data: app } = await supabase
    .from("loan_applications")
    .select("*, clients(id, full_name, phone, national_id, kyc_status)")
    .eq("id", id)
    .maybeSingle();

  if (!app) notFound();

  const client = app.clients as unknown as {
    id: string;
    full_name: string;
    phone: string;
    national_id: string | null;
    kyc_status: string;
  } | null;

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="loans"
      />

      <main className="max-w-4xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <Link
          href="/dashboard/loans"
          className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Loans
        </Link>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Loan Application Review</CardTitle>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium capitalize bg-blue-100 text-blue-800">
                {app.status === "draft"
                  ? "Not Submitted"
                  : app.status.replace("_", " ")}
              </span>
            </div>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-500 text-xs block">Client</span>
              {staff && client ? (
                <Link
                  href={`/dashboard/clients/${client.id}`}
                  className="font-semibold text-teal-800 hover:underline"
                >
                  {client.full_name}
                </Link>
              ) : (
                <span className="font-semibold">{client?.full_name}</span>
              )}
              <span className="text-xs text-gray-500 block">{client?.phone}</span>
            </div>
            <div>
              <span className="text-gray-500 text-xs block">Requested Principal</span>
              <span className="font-bold text-lg text-teal-700">
                {formatCurrency(Number(app.principal))}
              </span>
            </div>
            <div>
              <span className="text-gray-500 text-xs block">
                10% Deposit / 3% Processing Fee / Form Fee
              </span>
              <span className="font-medium">
                {formatCurrency(Number(app.deposit_required))} /{" "}
                {formatCurrency(Number(app.processing_fee || 0))} /{" "}
                {formatCurrency(Number(app.form_fee || 0))}
              </span>
            </div>
            <div>
              <span className="text-gray-500 text-xs block">
                Total Repayable (12 wks)
              </span>
              <span className="font-medium">
                {formatCurrency(Number(app.total_repayable))} (
                {formatCurrency(Number(app.weekly_installment))}/wk)
              </span>
            </div>
            <div>
              <span className="text-gray-500 text-xs block">Guarantor</span>
              <span className="font-medium">
                {app.guarantor_name} ({app.guarantor_phone})
              </span>
              <span className="text-xs text-gray-500 block">
                {app.guarantor_relationship}
                {app.guarantor_national_id ? ` • ID: ${app.guarantor_national_id}` : ""}
              </span>
            </div>
            <div>
              <span className="text-gray-500 text-xs block">Purpose</span>
              <span className="font-medium">{app.purpose}</span>
            </div>
            {app.rejection_reason && (
              <div className="sm:col-span-2 rounded-lg bg-red-50 border border-red-200 p-3 text-red-700 text-xs">
                Rejection reason: {app.rejection_reason}
              </div>
            )}
          </CardContent>
        </Card>

        {staff && (
          <ApproveDisburseActions
            applicationId={app.id}
            status={app.status}
            canApprove={canApproveLoans(role)}
            canDisburse={canDisburseLoans(role)}
          />
        )}
      </main>
    </>
  );
}
