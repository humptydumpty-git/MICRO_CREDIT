import { getCurrentUser } from "@/lib/actions/auth";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { PaymentForm } from "@/components/forms/PaymentForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/calculations/loan";

export default async function RepaymentsPage() {
  const current = await getCurrentUser();
  const profile = current?.profile;

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader userName={profile?.full_name} userRole={profile?.role} active="repayments" />

      <main className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Repayments</h1>
        <p className="text-gray-500 text-sm mb-8">Record weekly installments and view recent payments</p>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <PaymentForm loanId="demo-loan-1" weeklyAmount={200} outstanding={1400} />
          </div>

          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recent Payments</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    { client: "Ama Mensah", amount: 200, method: "Mobile Money", date: "2026-12-01", ref: "MM-88421" },
                    { client: "Abena Osei", amount: 300, method: "Cash", date: "2026-11-28", ref: "CASH-102" },
                    { client: "Ama Mensah", amount: 200, method: "Mobile Money", date: "2026-11-24", ref: "MM-87102" },
                  ].map((p, i) => (
                    <div key={i} className="flex items-center justify-between py-3 border-b last:border-0">
                      <div>
                        <p className="font-medium text-gray-900">{p.client}</p>
                        <p className="text-xs text-gray-500">{p.method} • {p.ref} • {p.date}</p>
                      </div>
                      <p className="font-semibold text-teal-700">{formatCurrency(p.amount)}</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-400 mt-4">Placeholder data. Connect Supabase for live records.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
