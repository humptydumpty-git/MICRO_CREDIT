import Link from "next/link";
import { SiteFooter } from "@/components/layout/SiteFooter";

export default function ComplianceLegalPage() {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <main className="flex-1 max-w-3xl mx-auto px-4 py-10">
        <Link href="/" className="text-sm text-teal-700 hover:underline">
          ← Back to Home
        </Link>
        <div className="bg-white rounded-2xl border p-6 sm:p-8 mt-4 space-y-4 text-sm text-gray-700 leading-relaxed">
          <h1 className="text-2xl font-bold text-gray-900">Legal &amp; Compliance Terms</h1>
          <p className="text-xs text-gray-500">Hump Credit Operations &amp; Audit Policy</p>
          <p>
            All disbursements, repayments, deposit adjustments, and status approvals are recorded in
            an immutable transaction ledger and audit trail. Once a loan is disbursed, the facility
            is legally binding and cannot be cancelled or rejected.
          </p>
          <p>
            Borrowers and group members agree that digital acceptance of a loan agreement, combined
            with verified Ghana Card identification, constitutes enforceable consent to the
            12-week repayment schedule.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
