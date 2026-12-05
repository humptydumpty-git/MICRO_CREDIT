import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import { normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { PrintButton } from "@/components/print/PrintButton";

export default async function DisbursementVoucherPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  const supabase = await createClient();

  const { data: loan } = await supabase
    .from("loans")
    .select("*, clients(full_name, phone, national_id, address)")
    .eq("id", id)
    .maybeSingle();

  if (!loan) notFound();

  const client = loan.clients as unknown as {
    full_name: string;
    phone: string;
    national_id: string | null;
    address: string | null;
  } | null;

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="loans"
      />

      <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        <div className="flex items-center justify-between print:hidden">
          <Link
            href={`/dashboard/loans/${loan.id}`}
            className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Loan
          </Link>
          <PrintButton label="Print / Save Voucher PDF" />
        </div>

        <div className="bg-white rounded-xl border border-gray-300 p-8 shadow-sm space-y-6">
          <div className="border-b pb-4 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-teal-900">HUMP CREDIT</h1>
              <p className="text-xs text-gray-500">Official Loan Disbursement Voucher</p>
            </div>
            <div className="text-right text-xs text-gray-600">
              <p className="font-semibold">Voucher #: DISB-{loan.id.slice(0, 8).toUpperCase()}</p>
              <p>
                Date:{" "}
                {new Date(loan.disbursed_at || loan.created_at).toLocaleDateString()}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-xs text-gray-500 block">Borrower</span>
              <span className="font-semibold">{client?.full_name}</span>
            </div>
            <div>
              <span className="text-xs text-gray-500 block">Phone</span>
              <span>{client?.phone}</span>
            </div>
            <div>
              <span className="text-xs text-gray-500 block">National ID</span>
              <span className="font-mono">{client?.national_id || "—"}</span>
            </div>
            <div>
              <span className="text-xs text-gray-500 block">Address</span>
              <span>{client?.address || "—"}</span>
            </div>
            {loan.has_collateral && (
              <div className="col-span-2 rounded-lg bg-teal-50 border border-teal-200 px-3 py-2 text-xs">
                <span className="font-semibold text-teal-900">Pledged Collateral: </span>
                {loan.collateral_type === "cash"
                  ? `Cash Collateral — ${formatCurrency(Number(loan.collateral_cash_amount || 0))}`
                  : loan.collateral_description || "Asset collateral recorded"}
              </div>
            )}
          </div>

          <div className="border-t border-b py-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Principal Disbursed (100%)</span>
              <span className="font-bold text-teal-800">
                {formatCurrency(Number(loan.principal))}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">10% Held Collateral Deposit</span>
              <span>{formatCurrency(Number(loan.deposit_amount))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">3% Processing Fee</span>
              <span>{formatCurrency(Number(loan.processing_fee || 0))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">20% Flat Interest</span>
              <span>{formatCurrency(Number(loan.interest_amount))}</span>
            </div>
            <div className="border-t pt-2 flex justify-between font-semibold">
              <span>Total Repayable (12 Weekly Installments)</span>
              <span>
                {formatCurrency(Number(loan.total_repayable))} (
                {formatCurrency(Number(loan.weekly_installment))}/wk)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 pt-6 text-xs text-gray-600">
            <div className="border-t pt-2">Borrower Signature &amp; Date</div>
            <div className="border-t pt-2">Disbursing Officer Signature &amp; Stamp</div>
          </div>
        </div>
      </main>
    </>
  );
}
