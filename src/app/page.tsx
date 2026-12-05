import Link from "next/link";
import { ShieldCheck, Users, CalendarCheck, TrendingUp, Smartphone } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-teal-50 via-white to-amber-50">
      <header className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-teal-700 flex items-center justify-center text-white font-bold text-lg">
              H
            </div>
            <div>
              <h1 className="font-bold text-lg text-teal-950 leading-none">
                Hump Credit
              </h1>
              <p className="text-xs text-gray-500">Microcredit Operations System</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="px-3.5 py-2 text-sm font-medium text-teal-700 hover:bg-teal-50 rounded-lg transition"
            >
              Sign In / Client Portal
            </Link>
            <Link
              href="/signup"
              className="px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition shadow-sm"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto px-4 py-12 sm:py-16 w-full">
        <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-100 text-teal-800 text-xs font-semibold mb-4">
            <Smartphone className="w-3.5 h-3.5" />
            Installable Mobile &amp; Tablet Microcredit PWA
          </span>
          <h2 className="text-3xl sm:text-5xl font-bold text-gray-900 tracking-tight mb-4">
            Smart Microcredit Management for Growing Communities
          </h2>
          <p className="text-base sm:text-lg text-gray-600 mb-8">
            Manage KYC portraits &amp; camera capture, individual &amp; 5–7 member group loans,
            20% flat interest &amp; 10% collateral deposits, 12-week schedules, accounting ledgers,
            SMS reminders, and Client Portal access in one unified workspace.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/login"
              className="w-full sm:w-auto px-6 py-3 rounded-lg bg-teal-700 text-white font-medium hover:bg-teal-800 transition shadow"
            >
              Open Staff or Client Portal
            </Link>
            <Link
              href="/signup"
              className="w-full sm:w-auto px-6 py-3 rounded-lg border border-gray-300 bg-white text-gray-700 font-medium hover:bg-gray-50 transition"
            >
              Create Staff Account
            </Link>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <Users className="w-8 h-8 text-teal-700 mb-3" />
            <h3 className="font-semibold text-gray-900 mb-1">
              Scoped KYC &amp; Group Loans
            </h3>
            <p className="text-sm text-gray-600">
              Unique client profiles with live camera KYC portraits, staff ownership, and 5–7
              member mutually guaranteed groups.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <ShieldCheck className="w-8 h-8 text-teal-700 mb-3" />
            <h3 className="font-semibold text-gray-900 mb-1">
              10% Deposit &amp; 3% Fee Controls
            </h3>
            <p className="text-sm text-gray-600">
              Held deposits settle after 4+ weekly payments or refund on closure, plus 3%
              processing fee and e-signed agreements.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <CalendarCheck className="w-8 h-8 text-teal-700 mb-3" />
            <h3 className="font-semibold text-gray-900 mb-1">
              12-Week Schedules &amp; SMS
            </h3>
            <p className="text-sm text-gray-600">
              Automated weekly payment schedules, overdue collections queue, and one-click SMS
              reminders.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <TrendingUp className="w-8 h-8 text-teal-700 mb-3" />
            <h3 className="font-semibold text-gray-900 mb-1">
              Accounting &amp; Client Portal
            </h3>
            <p className="text-sm text-gray-600">
              Track interest, form fees &amp; 3% processing fees, export CSV reports, and let
              clients sign in with Full Name + Ghana Card.
            </p>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
