import Link from "next/link";
import { redirect } from "next/navigation";
import { PiggyBank, Lock, Wallet, Printer } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import { isStaff, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { SavingsManager } from "@/components/savings/SavingsManager";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function SavingsPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  const staff = isStaff(role);
  const supabase = await createClient();

  const [{ data: accounts }, { data: clients }, { data: recentTx }] =
    await Promise.all([
      supabase
        .from("mc_savings_accounts")
        .select("*, clients(id, full_name, phone, user_id)")
        .order("created_at", { ascending: false }),
      staff
        ? supabase
            .from("clients")
            .select("id, full_name, phone")
            .order("full_name", { ascending: true })
        : Promise.resolve({ data: [] as Array<{ id: string; full_name: string; phone: string }> }),
      supabase
        .from("mc_savings_transactions")
        .select("*, clients(full_name)")
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

  const accountRows = (accounts || []).map((a) => {
    const c = a.clients as unknown as {
      id: string;
      full_name: string;
      phone: string;
      user_id?: string | null;
    } | null;
    return {
      ...a,
      client_name: c?.full_name || "Client",
      client_phone: c?.phone || "",
    };
  });

  const existingClientIds = new Set(accountRows.map((a) => a.client_id));
  const clientsWithoutSavings = (clients || []).filter(
    (c) => !existingClientIds.has(c.id)
  );

  const totalAvailable = accountRows.reduce(
    (s, a) => s + Number(a.available_balance || 0),
    0
  );
  const totalLocked = accountRows.reduce(
    (s, a) => s + Number(a.locked_deposit_balance || 0),
    0
  );

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="savings"
      />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {staff ? "Client Savings & Susu Wallets" : "My Savings & Held Deposits"}
          </h1>
          <p className="text-sm text-gray-500">
            Savings is optional to apply for a loan, and clients can save without taking
            a loan. Any approved loan automatically holds its 10% collateral deposit in
            the client&apos;s Savings Account.
          </p>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-gray-500 flex items-center gap-1.5">
                <PiggyBank className="w-4 h-4 text-teal-700" />
                Savings Accounts
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-gray-900">{accountRows.length}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-gray-500 flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-emerald-700" />
                Available Voluntary / Susu
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-emerald-700">
                {formatCurrency(totalAvailable)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-gray-500 flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-amber-700" />
                Locked 10% Loan Deposits
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-amber-700">
                {formatCurrency(totalLocked)}
              </p>
            </CardContent>
          </Card>
        </div>

        {staff && (
          <SavingsManager
            clientsWithoutSavings={clientsWithoutSavings}
            accounts={accountRows.map((a) => ({
              id: a.id,
              account_number: a.account_number,
              client_id: a.client_id,
              available_balance: Number(a.available_balance || 0),
              locked_deposit_balance: Number(a.locked_deposit_balance || 0),
              client_name: a.client_name,
            }))}
          />
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Savings Accounts ({accountRows.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {accountRows.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">No savings accounts yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-gray-500">
                      <th className="py-2 pr-4 font-medium">Account #</th>
                      <th className="py-2 pr-4 font-medium">Client</th>
                      <th className="py-2 pr-4 font-medium">Plan</th>
                      <th className="py-2 pr-4 font-medium">Available Balance</th>
                      <th className="py-2 pr-4 font-medium">Locked 10% Deposit</th>
                      <th className="py-2 pr-4 font-medium">Total Balance</th>
                      <th className="py-2 font-medium">Passbook</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {accountRows.map((acc) => {
                      const avail = Number(acc.available_balance || 0);
                      const locked = Number(acc.locked_deposit_balance || 0);
                      return (
                        <tr key={acc.id} className="hover:bg-gray-50">
                          <td className="py-3 pr-4 font-mono text-xs font-semibold text-teal-800">
                            {acc.account_number}
                          </td>
                          <td className="py-3 pr-4">
                            <p className="font-medium text-gray-900">
                              {acc.client_name}
                            </p>
                            <p className="text-xs text-gray-500">{acc.client_phone}</p>
                          </td>
                          <td className="py-3 pr-4 capitalize text-xs">
                            <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                              {String(acc.account_type).replace(/_/g, " ")}
                            </span>
                          </td>
                          <td className="py-3 pr-4 font-semibold text-emerald-700">
                            {formatCurrency(avail)}
                          </td>
                          <td className="py-3 pr-4 font-medium text-amber-700">
                            {formatCurrency(locked)}
                          </td>
                          <td className="py-3 pr-4 font-bold text-gray-900">
                            {formatCurrency(avail + locked)}
                          </td>
                          <td className="py-3">
                            <Link
                              href={`/dashboard/savings/${acc.id}/statement`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Passbook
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
            <CardTitle className="text-base">Recent Savings Ledger</CardTitle>
          </CardHeader>
          <CardContent>
            {!recentTx || recentTx.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">
                No savings transactions recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-gray-500">
                      <th className="py-2 pr-4 font-medium">Date</th>
                      <th className="py-2 pr-4 font-medium">Client</th>
                      <th className="py-2 pr-4 font-medium">Type</th>
                      <th className="py-2 pr-4 font-medium">Amount</th>
                      <th className="py-2 pr-4 font-medium">Method</th>
                      <th className="py-2 font-medium">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {recentTx.map((t) => {
                      const c = t.clients as unknown as { full_name?: string } | null;
                      return (
                        <tr key={t.id} className="hover:bg-gray-50">
                          <td className="py-2.5 pr-4 text-xs text-gray-500">
                            {new Date(t.created_at).toLocaleString()}
                          </td>
                          <td className="py-2.5 pr-4 font-medium">
                            {c?.full_name || "Client"}
                          </td>
                          <td className="py-2.5 pr-4 capitalize text-xs font-medium">
                            {String(t.tx_type).replace(/_/g, " ")}
                          </td>
                          <td className="py-2.5 pr-4 font-semibold">
                            {formatCurrency(Number(t.amount))}
                          </td>
                          <td className="py-2.5 pr-4 capitalize text-xs">
                            {String(t.payment_method).replace(/_/g, " ")}
                          </td>
                          <td className="py-2.5 text-xs text-gray-600">
                            {t.notes || t.reference || "—"}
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
