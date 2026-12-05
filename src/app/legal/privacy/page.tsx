import Link from "next/link";
import { SiteFooter } from "@/components/layout/SiteFooter";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <main className="flex-1 max-w-3xl mx-auto px-4 py-10">
        <Link href="/" className="text-sm text-teal-700 hover:underline">
          ← Back to Home
        </Link>
        <div className="bg-white rounded-2xl border p-6 sm:p-8 mt-4 space-y-4 text-sm text-gray-700 leading-relaxed">
          <h1 className="text-2xl font-bold text-gray-900">Privacy Policy</h1>
          <p className="text-xs text-gray-500">Effective Date: December 2026 • Hump Credit</p>
          <p>
            Hump Credit collects and processes client personal data, Ghana Card identification
            numbers, photographs, guarantor contact details, and loan repayment records solely for
            identity verification (KYC), credit assessment, loan servicing, and statutory compliance.
          </p>
          <h2 className="font-semibold text-gray-900 pt-2">1. Data Security &amp; Access</h2>
          <p>
            KYC images and signed loan agreements are stored in private, access-controlled storage
            buckets. Staff access is restricted strictly to assigned clients and authorized branch
            managers or administrators.
          </p>
          <h2 className="font-semibold text-gray-900 pt-2">2. Communications</h2>
          <p>
            Phone numbers are used to deliver loan status updates, disbursement confirmations,
            payment receipts, and overdue reminders via SMS.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
