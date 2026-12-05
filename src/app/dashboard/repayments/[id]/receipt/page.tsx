import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import { normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { PrintButton } from "@/components/print/PrintButton";

export default async function PaymentReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  const supabase = await createClient();

  const { data: txn } = await supabase
    .from("transactions")
    .select("*, clients(full_name, phone), loans(id, outstanding_balance, principal)")
    .eq("id", id)
    .maybeSingle();

  if (!txn) notFound();

  const client = txn.clients as unknown as {
    full_name: string;
    phone: string;
  } | null;
  const loan = txn.loans as unknown as {
    id: string;
    outstanding_balance: number;
    principal: number;
  } | null;

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="repayments"
      />

      <main className="max-w-xl mx-auto px-4 py-8 space-y-6">
        <div className="flex items-center justify-between print:hidden">
          <Link
            href={loan ? `/dashboard/loans/${loan.id}` : "/dashboard/repayments"}
            className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Link>
          <PrintButton label="Print / Save Receipt PDF" />
        </div>

        <div className="bg-white rounded-xl border border-gray-300 p-8 shadow-sm space-y-5">
          <div className="border-b pb-4 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-teal-900">HUMP CREDIT</h1>
              <p className="text-xs text-gray-500">Official Transaction Receipt</p>
            </div>
            <div className="text-right text-xs text-gray-600">
              <p className="font-semibold">
                {txn.reference || `RCP-${txn.id.slice(0, 8).toUpperCase()}`}
              </p>
              <p>{new Date(txn.created_at).toLocaleString()}</p>
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Client Name</span>
              <span className="font-semibold">{client?.full_name || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Phone</span>
              <span>{client?.phone || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Transaction Type</span>
              <span className="capitalize font-medium">
                {txn.type.replace(/_/g, " ")}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Payment Method</span>
              <span className="capitalize">
                {(txn.payment_method || "cash").replace(/_/g, " ")}
              </span>
            </div>
          </div>

          <div className="border-t border-b py-4 flex items-center justify-between">
            <span className="text-base font-semibold text-gray-800">Amount Paid</span>
            <span className="text-2xl font-bold text-teal-700">
              {formatCurrency(Number(txn.amount))}
            </span>
          </div>

          {loan && (
            <div className="flex justify-between text-xs text-gray-600">
              <span>Current Loan Balance</span>
              <span className="font-semibold">
                {formatCurrency(Number(loan.outstanding_balance))}
              </span>
            </div>
          )}

          {txn.notes && (
            <p className="text-xs text-gray-500">Notes: {txn.notes}</p>
          )}

          <p className="text-[11px] text-gray-400 text-center pt-3">
            Thank you for banking with Hump Credit. Retain this receipt for your records.
          </p>
        </div>
      </main>
    </>
  );
}
