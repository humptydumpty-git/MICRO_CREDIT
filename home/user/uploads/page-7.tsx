import Link from "next/link";
import { getCurrentUser } from "@/lib/actions/auth";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { LoanCalculator } from "@/components/loans/LoanCalculator";
import { Button } from "@/components/ui/button";

export default async function DashboardPage() {
  const current = await getCurrentUser();
  const profile = current?.profile;

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader
        userName={profile?.full_name}
        userRole={profile?.role}
        active="dashboard"
      />

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">
            Welcome{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Overview of your microcredit portfolio
          </p>
        </div>

        {/* Stats placeholders */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: "Active Loans", value: "—" },
            { label: "Outstanding Portfolio", value: "—" },
            { label: "Collected This Week", value: "—" },
            { label: "Delinquent", value: "—" },
          ].map((stat) => (
            <div key={stat.label} className="bg-white rounded-xl border p-4">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                {stat.label}
              </p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <LoanCalculator />

          <div className="bg-white rounded-xl border p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">
              Quick Actions
            </h3>
            <div className="space-y-2">
              <Link href="/dashboard/clients/new" className="block">
                <Button variant="outline" className="w-full justify-start">
                  + Register New Client / KYC
                </Button>
              </Link>
              <Link href="/dashboard/loans/new" className="block">
                <Button variant="outline" className="w-full justify-start">
                  + New Loan Application
                </Button>
              </Link>
              <Link href="/dashboard/repayments" className="block">
                <Button variant="outline" className="w-full justify-start">
                  Record Payment
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
