import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/actions/auth";
import { getEligibleClientsForLoan } from "@/lib/actions/clients";
import { canCreateLoan, normalizeRole } from "@/lib/utils/roles";
import { LoanApplicationForm } from "@/components/forms/LoanApplicationForm";
import { DashboardHeader } from "@/components/layout/DashboardHeader";

export default async function NewLoanPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!canCreateLoan(role)) redirect("/dashboard/loans");

  const { clients: eligibleClients, excludedReasons } =
    await getEligibleClientsForLoan();
  const excludedCount = Object.keys(excludedReasons).length;

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="loans"
      />

      <main className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <Link
          href="/dashboard/loans"
          className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Loans
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-gray-900">New Loan Application</h1>
          <p className="text-sm text-gray-500">
            20% flat interest • 10% held deposit • 3% processing fee • 12 weekly
            repayments
          </p>
        </div>

        <LoanApplicationForm
          clients={eligibleClients}
          excludedCount={excludedCount}
        />
      </main>
    </>
  );
}
