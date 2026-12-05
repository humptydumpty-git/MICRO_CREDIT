import Link from "next/link";
import { getCurrentUser } from "@/lib/actions/auth";
import { getLoans, getLoanApplications } from "@/lib/actions/loans";
import { canManageClients, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/calculations/loan";

export const dynamic = "force-dynamic";

export default async function LoansPage() {
  const current = await getCurrentUser();
  const profile = current?.profile;
  const role = normalizeRole(profile?.role);
  const canCreate = canManageClients(role);

  const { data: rawLoans } = await getLoans();
  const { data: rawApps } = await getLoanApplications();

  const userEmail = (profile?.email || current?.user?.email || "").toLowerCase();
  const userPhone = profile?.phone || "";

  const loans =
    role === "client"
      ? (rawLoans || []).filter(
          (l: any) =>
            (userEmail && l.clients?.email?.toLowerCase() === userEmail) ||
            (userPhone && l.clients?.phone === userPhone)
        )
      : rawLoans || [];

  const applications =
    role === "client"
      ? (rawApps || []).filter(
          (a: any) =>
            (userEmail && a.clients?.email?.toLowerCase() === userEmail) ||
            (userPhone && a.clients?.phone === userPhone) ||
            a.created_by === current?.user?.id
        )
      : role === "guarantor"
      ? (rawApps || []).filter(
          (a: any) => userPhone && a.guarantor_phone === userPhone
        )
      : rawApps || [];

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader userName={profile?.full_name} userRole={profile?.role} active="loans" />

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {role === "client"
                ? "My Loans"
                : role === "guarantor"
                ? "Guaranteed Loans"
                : "Loans"}
            </h1>
            <p className="text-gray-500 text-sm">
              {role === "client"
                ? "Your loan applications and active repayment schedules"
                : role === "guarantor"
                ? "Applications and loans linked to your guarantee"
                : "Applications and active loans"}
            </p>
          </div>
          {canCreate && (
            <Link href="/dashboard/loans/new">
              <Button>+ New Loan Application</Button>
            </Link>
          )}
        </div>

        {/* Applications */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-base">
              Loan Applications ({applications.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {applications.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">No applications yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-gray-500">
                      <th className="pb-3 font-medium">Client</th>
                      <th className="pb-3 font-medium">Amount</th>
                      <th className="pb-3 font-medium">Weekly</th>
                      <th className="pb-3 font-medium">Deposit</th>
                      <th className="pb-3 font-medium">Status</th>
                      <th className="pb-3 font-medium">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applications.map((a: any) => (
                      <tr key={a.id} className="border-b last:border-0">
                        <td className="py-3 font-medium text-gray-900">
                          {a.clients?.full_name || "Client"}
                        </td>
                        <td className="py-3 font-medium">
                          <Link
                            href={`/dashboard/loans/${a.id}`}
                            className="text-teal-700 hover:underline"
                          >
                            {formatCurrency(Number(a.principal))}
                          </Link>
                        </td>
                        <td className="py-3">{formatCurrency(Number(a.weekly_installment))}</td>
                        <td className="py-3 text-amber-700">
                          {formatCurrency(Number(a.deposit_amount))}
                        </td>
                        <td className="py-3">
                          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 capitalize">
                            {a.status}
                          </span>
                        </td>
                        <td className="py-3 text-gray-500">
                          {new Date(a.created_at).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Active Loans */}
        {role !== "guarantor" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Active / Closed Loans ({loans.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loans.length === 0 ? (
                <p className="text-sm text-gray-500 py-4">No disbursed loans yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-gray-500">
                        <th className="pb-3 font-medium">Client</th>
                        <th className="pb-3 font-medium">Principal</th>
                        <th className="pb-3 font-medium">Weekly</th>
                        <th className="pb-3 font-medium">Outstanding</th>
                        <th className="pb-3 font-medium">Deposit</th>
                        <th className="pb-3 font-medium">Status</th>
                        <th className="pb-3 font-medium">Disbursed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loans.map((l: any) => (
                        <tr key={l.id} className="border-b last:border-0">
                          <td className="py-3 font-medium text-gray-900">
                            {l.clients?.full_name || "Client"}
                          </td>
                          <td className="py-3 font-medium">
                            <Link
                              href={`/dashboard/loans/${l.id}`}
                              className="text-teal-700 hover:underline"
                            >
                              {formatCurrency(Number(l.principal))}
                            </Link>
                          </td>
                          <td className="py-3">{formatCurrency(Number(l.weekly_installment))}</td>
                          <td className="py-3 font-medium">
                            {formatCurrency(Number(l.outstanding_balance))}
                          </td>
                          <td className="py-3 text-gray-600">
                            {formatCurrency(Number(l.deposit_amount))}
                          </td>
                          <td className="py-3">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                                l.status === "active"
                                  ? "bg-green-100 text-green-800"
                                  : l.status === "closed"
                                  ? "bg-gray-100 text-gray-700"
                                  : "bg-yellow-100 text-yellow-800"
                              }`}
                            >
                              {l.status}
                            </span>
                          </td>
                          <td className="py-3 text-gray-500">
                            {l.disbursed_at
                              ? new Date(l.disbursed_at).toLocaleDateString()
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
