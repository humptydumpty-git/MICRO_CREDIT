import Link from "next/link";
import { HandCoins, PiggyBank, ShieldCheck, Clock } from "lucide-react";
import { SiteFooter, HumpLogoMark } from "@/components/layout/SiteFooter";
import { AnimatedPeopleBackground } from "@/components/layout/AnimatedPeopleBackground";

export default function HomePage() {
  return (
    <div className="relative min-h-screen flex flex-col">
      <AnimatedPeopleBackground />

      <header className="relative z-10 border-b bg-white/85 backdrop-blur-md sticky top-0">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <HumpLogoMark className="w-9 h-9" />
            <div>
              <h1 className="font-bold text-lg text-teal-950 leading-none">
                Hump Credit
              </h1>
              <p className="text-xs text-gray-500">Loans &amp; Community Savings</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition shadow-sm"
            >
              Sign In / Client Portal
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-6xl mx-auto px-4 py-12 sm:py-20 w-full">
        <div className="text-center max-w-3xl mx-auto mb-14 rounded-2xl bg-white/75 backdrop-blur-sm border border-white/80 p-6 sm:p-10 shadow-sm">
          <span className="inline-block px-3.5 py-1 rounded-full bg-teal-100 text-teal-800 text-xs font-semibold mb-4">
            Welcome to Hump Credit
          </span>
          <h2 className="text-3xl sm:text-5xl font-bold text-gray-900 tracking-tight mb-5">
            Partner With Us for Accessible Loans &amp; Trusted Savings
          </h2>
          <p className="text-base sm:text-lg text-gray-700 mb-8 leading-relaxed">
            Welcome! Whether you are a farmer expanding your harvest, a market trader
            restocking your stall, or a salaried worker building savings for your future,
            Hump Credit is here to support your journey. Speak with one of our Loan
            Officers to apply for an individual or group loan and start saving with
            confidence.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/login"
              className="w-full sm:w-auto px-7 py-3.5 rounded-lg bg-teal-700 text-white font-semibold hover:bg-teal-800 transition shadow"
            >
              Access Client &amp; Staff Portal
            </Link>
          </div>
          <p className="text-xs text-gray-600 mt-4">
            Already have a disbursed loan with us? Open the <strong>Client Portal</strong> tab
            on the sign-in page using your Full Name and Ghana Card.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-gray-200 p-6 shadow-sm">
            <HandCoins className="w-8 h-8 text-teal-700 mb-3" />
            <h3 className="font-semibold text-gray-900 mb-1">
              Business &amp; Personal Loans
            </h3>
            <p className="text-sm text-gray-600">
              Flexible micro-loans designed for farmers, market traders, and office
              workers looking to grow their income.
            </p>
          </div>

          <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-gray-200 p-6 shadow-sm">
            <PiggyBank className="w-8 h-8 text-teal-700 mb-3" />
            <h3 className="font-semibold text-gray-900 mb-1">
              Save &amp; Build Security
            </h3>
            <p className="text-sm text-gray-600">
              Grow your collateral savings alongside every loan cycle, protecting your
              progress and unlocking higher credit limits.
            </p>
          </div>

          <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-gray-200 p-6 shadow-sm">
            <Clock className="w-8 h-8 text-teal-700 mb-3" />
            <h3 className="font-semibold text-gray-900 mb-1">
              Convenient Weekly Terms
            </h3>
            <p className="text-sm text-gray-600">
              Clear, predictable weekly repayments with transparent balances and instant
              SMS confirmations on every payment.
            </p>
          </div>

          <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-gray-200 p-6 shadow-sm">
            <ShieldCheck className="w-8 h-8 text-teal-700 mb-3" />
            <h3 className="font-semibold text-gray-900 mb-1">
              Trusted &amp; Transparent
            </h3>
            <p className="text-sm text-gray-600">
              Every loan agreement, payment receipt, and clearance certificate is securely
              recorded for your peace of mind.
            </p>
          </div>
        </div>
      </main>

      <div className="relative z-10">
        <SiteFooter />
      </div>
    </div>
  );
}
