import Link from "next/link";
import { calculateLoan, formatCurrency } from "@/lib/calculations/loan";

export default function HomePage() {
  // Demo calculation for landing page illustration only
  const example = calculateLoan({ principal: 2000 });

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50 to-white">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-teal-700 flex items-center justify-center text-white font-bold text-lg">
              M
            </div>
            <span className="font-semibold text-teal-900 text-lg">MicroCredit</span>
          </div>
          <nav className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-sm font-medium text-teal-800 hover:text-teal-600"
            >
              Staff Login
            </Link>
            <Link
              href="/login"
              className="text-sm font-medium bg-teal-700 text-white px-4 py-2 rounded-lg hover:bg-teal-800 transition"
            >
              Client Portal
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <main className="max-w-6xl mx-auto px-4 py-16">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h1 className="text-4xl md:text-5xl font-bold text-teal-950 mb-4 leading-tight">
            Simple, Transparent<br />Microcredit Loans
          </h1>
          <p className="text-lg text-teal-800/80 mb-8">
            12-week weekly repayment • Flat 20% interest • 10% refundable deposit
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/login"
              className="inline-flex items-center justify-center px-6 py-3 bg-teal-700 text-white font-medium rounded-lg hover:bg-teal-800 transition"
            >
              Get Started
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center px-6 py-3 border border-teal-300 text-teal-800 font-medium rounded-lg hover:bg-teal-50 transition"
            >
              How it works
            </a>
          </div>
        </div>

        {/* Example Card */}
        <div className="max-w-md mx-auto bg-white rounded-2xl shadow-lg border border-teal-100 p-6 mb-20">
          <p className="text-sm font-medium text-teal-600 mb-1">Example Loan</p>
          <p className="text-3xl font-bold text-teal-950 mb-4">
            {formatCurrency(example.principal)}
          </p>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Deposit (10%)</span>
              <span className="font-medium">{formatCurrency(example.depositAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Interest (20%)</span>
              <span className="font-medium">{formatCurrency(example.interestAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Total to repay</span>
              <span className="font-medium">{formatCurrency(example.totalRepayable)}</span>
            </div>
            <div className="border-t pt-2 flex justify-between text-base">
              <span className="font-semibold text-teal-800">Weekly installment</span>
              <span className="font-bold text-teal-700">
                {formatCurrency(example.weeklyInstallment)}
              </span>
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-4 text-center">
            12 weeks • Deposit refundable after full payment
          </p>
        </div>

        {/* How it works */}
        <section id="how-it-works" className="mb-20">
          <h2 className="text-2xl font-bold text-teal-950 text-center mb-10">
            How it works
          </h2>
          <div className="grid md:grid-cols-4 gap-6">
            {[
              {
                step: "1",
                title: "Apply & KYC",
                desc: "Register, complete digital KYC, and submit your loan application with guarantors.",
              },
              {
                step: "2",
                title: "Approval",
                desc: "Loan officer reviews your application. You receive an SMS when a decision is made.",
              },
              {
                step: "3",
                title: "Disbursement",
                desc: "Pay the 10% deposit, sign the agreement, and receive the full principal.",
              },
              {
                step: "4",
                title: "Weekly Repayment",
                desc: "Pay the same amount every week for 12 weeks. Get SMS receipts and reminders.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="bg-white rounded-xl border border-teal-100 p-5 text-center"
              >
                <div className="w-10 h-10 rounded-full bg-teal-100 text-teal-700 font-bold flex items-center justify-center mx-auto mb-3">
                  {item.step}
                </div>
                <h3 className="font-semibold text-teal-900 mb-2">{item.title}</h3>
                <p className="text-sm text-gray-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t py-8 text-center text-sm text-gray-500">
        <p>Microcredit Loan Management System • Built with Next.js + Supabase + Tailwind</p>
      </footer>
    </div>
  );
}
