import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import { canManageUsers, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { SalaryForm } from "@/components/payroll/SalaryForm";
import { CsvExportButton } from "@/components/reports/CsvExportButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function PayrollPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!canManageUsers(role)) redirect("/dashboard");

  const supabase = await createClient();
  const [{ data: staffList }, { data: salaries }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, role")
      .neq("role", "client")
      .order("full_name", { ascending: true }),
    supabase
      .from("staff_salaries")
      .select("*, staff:profiles!staff_salaries_staff_id_fkey(full_name, email, role)")
      .order("paid_at", { ascending: false })
      .limit(100),
  ]);

  const totalPayroll = (salaries || []).reduce(
    (sum, s) => sum + Number(s.net_pay || 0),
    0
  );

  const csvRows = (salaries || []).map((s) => {
    const staff = s.staff as unknown as { full_name: string | null; role: string } | null;
    return [
      s.pay_period,
      staff?.full_name || "Staff",
      staff?.role || "",
      Number(s.basic_salary),
      Number(s.allowance),
      Number(s.deductions),
      Number(s.net_pay),
      s.payment_method,
      s.reference_no || "",
      s.paid_at,
    ];
  });

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="payroll"
      />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Staff Payroll &amp; Salary Disbursement
            </h1>
            <p className="text-sm text-gray-500">
              Record staff salaries, issue printable payslips, and send automated salary SMS
              alerts.
            </p>
          </div>
          <CsvExportButton
            filename={`hump-credit-payroll-${new Date().toISOString().split("T")[0]}.csv`}
            headers={[
              "Period",
              "Staff",
              "Role",
              "Basic",
              "Allowance",
              "Deductions",
              "Net Pay",
              "Method",
              "Reference",
              "Paid At",
            ]}
            rows={csvRows}
            label="Export Payroll CSV"
          />
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <SalaryForm staffList={staffList || []} />
          </div>

          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">
                Salary Payment History ({(salaries || []).length})
              </CardTitle>
              <span className="text-sm font-bold text-teal-700">
                Total: {formatCurrency(totalPayroll)}
              </span>
            </CardHeader>
            <CardContent>
              {!salaries || salaries.length === 0 ? (
                <p className="text-sm text-gray-500 py-6 text-center">
                  No staff salary payments recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-gray-500">
                        <th className="py-2 pr-3 font-medium">Staff</th>
                        <th className="py-2 pr-3 font-medium">Period</th>
                        <th className="py-2 pr-3 font-medium">Net Pay</th>
                        <th className="py-2 pr-3 font-medium">Method</th>
                        <th className="py-2 font-medium">Payslip</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {salaries.map((s) => {
                        const staff = s.staff as unknown as {
                          full_name: string | null;
                          role: string;
                        } | null;
                        return (
                          <tr key={s.id} className="hover:bg-gray-50">
                            <td className="py-2.5 pr-3">
                              <p className="font-semibold text-gray-900">
                                {staff?.full_name || "Staff"}
                              </p>
                              <p className="text-xs text-gray-500 capitalize">
                                {(staff?.role || "").replace("_", " ")}
                              </p>
                            </td>
                            <td className="py-2.5 pr-3">{s.pay_period}</td>
                            <td className="py-2.5 pr-3 font-semibold text-teal-700">
                              {formatCurrency(Number(s.net_pay))}
                            </td>
                            <td className="py-2.5 pr-3 capitalize text-xs">
                              {s.payment_method.replace("_", " ")}
                            </td>
                            <td className="py-2.5">
                              <Link
                                href={`/dashboard/payroll/${s.id}/payslip`}
                                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                Payslip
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
        </div>
      </main>
    </>
  );
}
