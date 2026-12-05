import Link from "next/link";
import { SiteFooter } from "@/components/layout/SiteFooter";

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <main className="flex-1 max-w-3xl mx-auto px-4 py-10">
        <Link href="/" className="text-sm text-teal-700 hover:underline">
          ← Back to Home
        </Link>
        <div className="bg-white rounded-2xl border p-6 sm:p-8 mt-4 space-y-4 text-sm text-gray-700 leading-relaxed">
          <h1 className="text-2xl font-bold text-gray-900">Terms &amp; Conditions</h1>
          <p className="text-xs text-gray-500">Effective Date: December 2026 • Hump Credit</p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>Loan Terms:</strong> 12-week tenure with weekly repayments, flat 20% interest,
              3% processing fee, and mandatory 10% refundable collateral deposit collected prior to
              disbursement.
            </li>
            <li>
              <strong>Collateral Deposit Usage:</strong> Held collateral may only be applied toward
              loan settlement after at least four (4) weekly repayments have been completed.
            </li>
            <li>
              <strong>Guarantor Eligibility:</strong> Any individual serving as guarantor on an
              active or pending loan cannot obtain a separate loan until the guaranteed borrower
              fully settles and closes their facility.
            </li>
            <li>
              <strong>Group Loans:</strong> Group facilities require 5 to 7 verified members led by
              a Group Head, with mandatory joint and several liability across all members.
            </li>
          </ul>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
