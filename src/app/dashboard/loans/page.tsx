import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import {
  canApproveLoans,
  canCreateLoan,
  canDisburseLoans,
  isStaff,
  normalizeRole,
} from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function LoansPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  const staff = isStaff(role);
  const supabase = await createClient();

  let clientScopeId: string | null = null;
  if (role === "client") {
    const { data: myClient } = await supabase
      .from("clients")
      .select("id")
      .eq("user_id", current.user.id)
      .maybeSingle();
    clientScopeId = myClient?.id || null;
  }

  let loansQuery = supabase
    .from("loans")
    .select("*, clients(id, full_name)")
    .order("created_at", { ascending: false });

  let appsQuery = supabase
    .from("loan_applications")
    .select("*, clients(id, full_name)")
    .order("created_at", { ascending: false });

  if (role === "client") {
    if (clientScopeId) {
      loansQuery = loansQuery.eq("client_id", clientScopeId);
      appsQuery = appsQuery.eq("client_id", clientScopeId);
    } else {
      loansQuery = loansQuery.eq("id", "00000000-0000-0000-0000-000000000000");
      appsQuery = appsQuery.eq("id", "00000000-0000-0000-0000-000000000000");
    }
  }

  const [{ data: loans }, { data: applications }] = await Promise.all([
    loansQuery,
    appsQuery,
  ]);

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      draft: "bg-gray-100 text-gray-800",
      submitted: "bg-blue-100 text-blue-800",
      under_review: "bg-indigo-100 text-indigo-800",
      approved: "bg-teal-100 text-teal-800",
      disbursed: "bg-green-100 text-green-800",
      rejected: "bg-red-100 text-red-800",
      active: "bg-green-100 text-green-800",
      closed: "bg-gray-100 text-gray-800",
    };
    return map[status] || "bg-gray-100 text-gray-700";
  };

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="loans"
      />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {role === "client" ? "My Loans & Applications" : "Loans & Applications"}
            </h1>
            <p className="text-sm text-gray-500">
              20% flat interest • 10% collateral deposit • 3% processing fee • 12 weekly
              installments
            </p>
          </div>
          {canCreateLoan(role) && (
            <Link
              href="/dashboard/loans/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800"
            >
              <Plus className="w-4 h-4" />
              New Loan Application
            </Link>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Active &amp; Closed Loans ({(loans || []).length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!loans || loans.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">No loans found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-gray-500">
                      <th className="py-2 pr-4 font-medium">Client</th>
                      <th className="py-2 pr-4 font-medium">Principal</th>
                      <th className="py-2 pr-4 font-medium">10% Deposit</th>
                      <th className="py-2 pr-4 font-medium">Weekly</th>
                      <th className="py-2 pr-4 font-medium">Balance</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {loans.map((l) => {
                      const c = l.clients as unknown as {
                        id: string;
                        full_name: string;
                      } | null;
                      return (
                        <tr key={l.id} className="hover:bg-gray-50">
                          <td className="py-3 pr-4 font-medium">
                            {staff && c ? (
                              <Link
                                href={`/dashboard/clients/${c.id}`}
                                className="text-teal-800 hover:underline font-semibold"
                              >
                                {c.full_name}
                              </Link>
                            ) : (
                              c?.full_name || "Client"
                            )}
                            {l.group_id && (
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-semibold">
                                GROUP
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            {formatCurrency(Number(l.principal))}
                          </td>
                          <td className="py-3 pr-4 text-amber-700">
                            {formatCurrency(Number(l.deposit_amount))}
                          </td>
                          <td className="py-3 pr-4">
                            {formatCurrency(Number(l.weekly_installment))}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-teal-700">
                            {formatCurrency(Number(l.outstanding_balance))}
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${statusBadge(
                                l.status
                              )}`}
                            >
                              {l.status}
                            </span>
                          </td>
                          <td className="py-3">
                            <Link
                              href={`/dashboard/loans/${l.id}`}
                              className="text-teal-700 hover:underline text-xs font-medium"
                            >
                              Schedule &amp; Agreement
                            </Link>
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

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Loan Applications ({(applications || []).length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!applications || applications.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">No applications yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-gray-500">
                      <th className="py-2 pr-4 font-medium">Client</th>
                      <th className="py-2 pr-4 font-medium">Principal</th>
                      <th className="py-2 pr-4 font-medium">Purpose</th>
                      <th className="py-2 pr-4 font-medium">Guarantor</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 font-medium">Next Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {applications.map((a) => {
                      const c = a.clients as unknown as {
                        id: string;
                        full_name: string;
                      } | null;
                      const actionLabel =
                        a.status === "draft" && canApproveLoans(role)
                          ? "Accept / Approve"
                          : (a.status === "submitted" || a.status === "under_review") &&
                            canApproveLoans(role)
                          ? "Approve / Reject"
                          : a.status === "approved" && canDisburseLoans(role)
                          ? "Disburse Loan"
                          : "Open";

                      return (
                        <tr key={a.id} className="hover:bg-gray-50">
                          <td className="py-3 pr-4 font-medium">
                            {staff && c ? (
                              <Link
                                href={`/dashboard/clients/${c.id}`}
                                className="text-teal-800 hover:underline font-semibold"
                              >
                                {c.full_name}
                              </Link>
                            ) : (
                              c?.full_name || "Client"
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            {formatCurrency(Number(a.principal))}
                          </td>
                          <td className="py-3 pr-4 text-gray-600">{a.purpose}</td>
                          <td className="py-3 pr-4 text-gray-600">
                            {a.guarantor_name}
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${statusBadge(
                                a.status
                              )}`}
                            >
                              {a.status === "draft"
                                ? "Not Submitted"
                                : a.status.replace("_", " ")}
                            </span>
                          </td>
                          <td className="py-3">
                            <Link
                              href={`/dashboard/loans/${a.id}`}
                              className="inline-flex px-2.5 py-1 rounded-md bg-teal-50 border border-teal-200 text-teal-800 hover:bg-teal-100 text-xs font-semibold"
                            >
                              {actionLabel}
                            </Link>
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
      </main>
    </>
  );
}
