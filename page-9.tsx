import { getCurrentUser } from "@/lib/actions/auth";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ReportsPage() {
  const current = await getCurrentUser();
  const profile = current?.profile;

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader userName={profile?.full_name} userRole={profile?.role} active="reports" />

      <main className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Reports</h1>
        <p className="text-gray-500 text-sm mb-8">Portfolio performance and operational reports</p>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { title: "Portfolio Summary", desc: "Active loans, outstanding balance, PAR" },
            { title: "Collection Report", desc: "Weekly/monthly collection performance" },
            { title: "Delinquency Report", desc: "Overdue loans and aging analysis" },
            { title: "Client List", desc: "All clients with KYC and loan status" },
            { title: "Transaction Ledger", desc: "Full history of disbursements & repayments" },
            { title: "Deposit Register", desc: "Held, applied, and refunded deposits" },
          ].map((r) => (
            <Card key={r.title} className="hover:border-teal-300 transition cursor-pointer">
              <CardHeader>
                <CardTitle className="text-base">{r.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-500">{r.desc}</p>
                <p className="text-xs text-teal-600 mt-3 font-medium">Coming soon →</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}
