import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import { normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { PrintButton } from "@/components/print/PrintButton";

export default async function LoanClearancePage({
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

  const isClosed = loan.status === "closed";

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
          {isClosed && <PrintButton label="Print / Save Clearance Letter" />}
        </div>

        <div className="bg-white rounded-xl border border-gray-300 p-8 shadow-sm space-y-6">
          <div className="border-b pb-4 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-teal-900">HUMP CREDIT</h1>
              <p className="text-xs text-gray-500">Certificate of Loan Clearance</p>
            </div>
            <span className="text-xs font-mono text-gray-600">
              CLR-{loan.id.slice(0, 8).toUpperCase()}
            </span>
          </div>

          {!isClosed ? (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-4">
              This loan is currently <strong>{loan.status}</strong> with an outstanding balance of{" "}
              <strong>{formatCurrency(Number(loan.outstanding_balance))}</strong>. A formal
              Clearance Letter is issued only when the loan is fully closed.
            </p>
          ) : (
            <div className="space-y-4 text-sm leading-relaxed text-gray-700">
              <div className="inline-flex items-center gap-2 rounded-full bg-green-100 text-green-800 px-3 py-1 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                LOAN FULLY SETTLED &amp; CLOSED
              </div>

              <p>
                Date: <strong>{new Date().toLocaleDateString()}</strong>
              </p>
              <p>
                This is to formally certify that <strong>{client?.full_name}</strong> (Phone:{" "}
                <strong>{client?.phone}</strong>
                {client?.national_id ? `, ID: ${client.national_id}` : ""}) has fully settled
                all principal, interest, and applicable fees on Microcredit Facility{" "}
                <strong>#{loan.id.slice(0, 8).toUpperCase()}</strong> in the principal sum of{" "}
                <strong>{formatCurrency(Number(loan.principal))}</strong>.
              </p>
              <p>
                Outstanding Balance: <strong>{formatCurrency(0)}</strong>.
                <br />
                10% Collateral Deposit ({formatCurrency(Number(loan.deposit_amount))}) Status:{" "}
                <strong className="capitalize">{loan.deposit_status || "held"}</strong>.
              </p>
              <p>
                The borrower and their guarantor are hereby discharged from all further financial
                obligations under this facility, and the borrower is eligible for future credit
                facilities with Hump Credit.
              </p>

              <div className="pt-8 grid grid-cols-2 gap-8 text-xs text-gray-600">
                <div className="border-t pt-2">Branch Manager / Authorized Signatory</div>
                <div className="border-t pt-2">Official Hump Credit Stamp</div>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
