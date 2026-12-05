import Link from "next/link";
import { getCurrentUser } from "@/lib/actions/auth";
import { getClients } from "@/lib/actions/clients";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { LoanApplicationForm } from "@/components/forms/LoanApplicationForm";

export const dynamic = "force-dynamic";

export default async function NewLoanPage() {
  const current = await getCurrentUser();
  const profile = current?.profile;
  const { data: clients } = await getClients();

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader userName={profile?.full_name} userRole={profile?.role} active="loans" />

      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">New Loan Application</h1>
          <Link href="/dashboard/loans" className="text-sm text-teal-700 hover:underline">
            ← Back to Loans
          </Link>
        </div>
        <LoanApplicationForm clients={clients || []} />
      </main>
    </div>
  );
}
