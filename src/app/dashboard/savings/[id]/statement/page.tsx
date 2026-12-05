import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import { normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { PrintButton } from "@/components/print/PrintButton";

export default async function SavingsStatementPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  const supabase = await createClient();

  const [{ data: acc }, { data: txns }] = await Promise.all([
    supabase
      .from("mc_savings_accounts")
      .select("*, clients(full_name, phone, national_id, address)")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("mc_savings_transactions")
      .select("*")
      .eq("account_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (!acc) notFound();

  const client = acc.clients as unknown as {
    full_name: string;
    phone: string;
    national_id: string | null;
    address: string | null;
  } | null;

  const avail = Number(acc.available_balance || 0);
  const locked = Number(acc.locked_deposit_balance || 0);

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="savings"
      />

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div className="flex items-center justify-between print:hidden">
          <Link
            href="/dashboard/savings"
            className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Savings
          </Link>
          <PrintButton label="Print Passbook Statement" />
        </div>

        <div className="bg-white rounded-xl border border-gray-300 p-8 shadow-sm space-y-6">
          <div className="border-b pb-4 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-teal-900">HUMP CREDIT</h1>
              <p className="text-xs text-gray-500">Client Savings &amp; Deposit Passbook</p>
            </div>
            <div className="text-right text-xs text-gray-600">
              <p className="font-mono font-bold text-teal-800">{acc.account_number}</p>
              <p>Printed: {new Date().toLocaleDateString()}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <span className="text-xs text-gray-500 block">Account Holder</span>
              <span className="font-semibold">{client?.full_name}</span>
            </div>
            <div>
              <span className="text-xs text-gray-500 block">Phone</span>
              <span>{client?.phone}</span>
            </div>
            <div>
              <span className="text-xs text-gray-500 block">Ghana Card</span>
              <span className="font-mono">{client?.national_id || "—"}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 rounded-xl bg-teal-50/60 border border-teal-200 p-4 text-sm">
            <div>
              <span className="text-xs text-gray-600 block">Available Savings</span>
              <span className="text-lg font-bold text-emerald-700">
                {formatCurrency(avail)}
              </span>
            </div>
            <div>
              <span className="text-xs text-gray-600 block">Locked 10% Loan Deposit</span>
              <span className="text-lg font-bold text-amber-700">
                {formatCurrency(locked)}
              </span>
            </div>
            <div>
              <span className="text-xs text-gray-600 block">Total Wallet</span>
              <span className="text-lg font-bold text-gray-900">
                {formatCurrency(avail + locked)}
              </span>
            </div>
          </div>

          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-left text-gray-500">
                <th className="py-2 pr-3 font-medium">Date</th>
                <th className="py-2 pr-3 font-medium">Type</th>
                <th className="py-2 pr-3 font-medium">Reference</th>
                <th className="py-2 pr-3 font-medium">Amount</th>
                <th className="py-2 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(txns || []).map((t) => (
                <tr key={t.id}>
                  <td className="py-2 pr-3 text-gray-500">
                    {new Date(t.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-2 pr-3 capitalize font-medium">
                    {String(t.tx_type).replace(/_/g, " ")}
                  </td>
                  <td className="py-2 pr-3 font-mono">{t.reference || "—"}</td>
                  <td className="py-2 pr-3 font-semibold">
                    {formatCurrency(Number(t.amount))}
                  </td>
                  <td className="py-2 text-gray-600">{t.notes || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
