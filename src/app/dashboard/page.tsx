import Link from "next/link";
import { getCurrentUser } from "@/lib/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/calculations/loan";
import {
  canManageClients,
  canRecordPayments,
  canViewReports,
  getRoleDefinition,
  normalizeRole,
} from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { LoanCalculator } from "@/components/loans/LoanCalculator";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const current = await getCurrentUser();
  const profile = current?.profile;
  const role = normalizeRole(profile?.role);
  const roleDef = getRoleDefinition(role);

  let stats: Array<{ label: string; value: string }> = [];

  try {
    const supabase = await createClient();
    const weekAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const todayDate = new Date().toISOString().slice(0, 10);

    if (role === "client") {
      const userEmail = profile?.email || current?.user?.email || "";
      const { data: matchedClients } = await supabase
        .from("clients")
        .select("id")
        .or(
          [
            userEmail ? `email.eq.${userEmail}` : null,
            current?.user?.id ? `created_by.eq.${current.user.id}` : null,
          ]
            .filter(Boolean)
            .join(",")
        );

      const clientIds = (matchedClients || []).map((c) => c.id);
      let myLoans: any[] = [];
      let myAppsCount = 0;

      if (clientIds.length > 0) {
        const [{ data: loansData }, { count: appsCount }] = await Promise.all([
          supabase
            .from("loans")
            .select("status, outstanding_balance, weekly_installment, deposit_amount")
            .in("client_id", clientIds),
          supabase
            .from("loan_applications")
            .select("id", { count: "exact", head: true })
            .in("client_id", clientIds),
        ]);
        myLoans = loansData || [];
        myAppsCount = appsCount ?? 0;
      }

      const activeMyLoans = myLoans.filter((l) => l.status === "active");
      const myOutstanding = activeMyLoans.reduce(
        (s, l) => s + Number(l.outstanding_balance || 0),
        0
      );
      const myWeekly = activeMyLoans.reduce(
        (s, l) => s + Number(l.weekly_installment || 0),
        0
      );
      const myDeposit = activeMyLoans.reduce(
        (s, l) => s + Number(l.deposit_amount || 0),
        0
      );

      stats = [
        { label: "My Active Loans", value: String(activeMyLoans.length) },
        { label: "My Outstanding Balance", value: formatCurrency(myOutstanding) },
        { label: "Weekly Installment", value: formatCurrency(myWeekly) },
        {
          label: "Deposit Held (10%)",
          value: myDeposit > 0 ? formatCurrency(myDeposit) : `${myAppsCount} app(s)`,
        },
      ];
    } else if (role === "guarantor") {
      const phone = profile?.phone || "";
      let guaranteedApps: any[] = [];
      if (phone) {
        const { data } = await supabase
          .from("loan_applications")
          .select("id, status, principal")
          .eq("guarantor_phone", phone);
        guaranteedApps = data || [];
      }
      const totalGuaranteed = guaranteedApps.reduce(
        (s, a) => s + Number(a.principal || 0),
        0
      );
      stats = [
        { label: "Guaranteed Applications", value: String(guaranteedApps.length) },
        { label: "Total Guaranteed Principal", value: formatCurrency(totalGuaranteed) },
        {
          label: "Approved / Disbursed",
          value: String(
            guaranteedApps.filter(
              (a) => a.status === "approved" || a.status === "disbursed"
            ).length
          ),
        },
        {
          label: "Pending Review",
          value: String(
            guaranteedApps.filter((a) => a.status === "submitted").length
          ),
        },
      ];
    } else if (role === "collector") {
      const [{ data: activeLoans }, { data: recentTxns }, { count: overdueSched }, { count: pendingSched }] =
        await Promise.all([
          supabase.from("loans").select("id").eq("status", "active"),
          supabase
            .from("transactions")
            .select("amount")
            .eq("type", "repayment")
            .gte("created_at", weekAgoIso),
          supabase
            .from("repayment_schedules")
            .select("id", { count: "exact", head: true })
            .neq("status", "paid")
            .lt("due_date", todayDate),
          supabase
            .from("repayment_schedules")
            .select("id", { count: "exact", head: true })
            .neq("status", "paid"),
        ]);

      const collected = (recentTxns || []).reduce(
        (s, t) => s + Number(t.amount || 0),
        0
      );

      stats = [
        { label: "Active Loans to Collect", value: String(activeLoans?.length ?? 0) },
        { label: "Collected This Week", value: formatCurrency(collected) },
        { label: "Overdue Installments", value: String(overdueSched ?? 0) },
        { label: "Remaining Installments", value: String(pendingSched ?? 0) },
      ];
    } else if (role === "loan_officer") {
      const [{ count: pendingKyc }, { count: pendingApps }, { data: activeLoans }] =
        await Promise.all([
          supabase
            .from("clients")
            .select("id", { count: "exact", head: true })
            .in("kyc_status", ["pending", "under_review"]),
          supabase
            .from("loan_applications")
            .select("id", { count: "exact", head: true })
            .in("status", ["submitted", "under_review", "approved"]),
          supabase
            .from("loans")
            .select("id, outstanding_balance")
            .eq("status", "active"),
        ]);

      const outstanding = (activeLoans || []).reduce(
        (s, l) => s + Number(l.outstanding_balance || 0),
        0
      );

      stats = [
        { label: "Pending KYC Reviews", value: String(pendingKyc ?? 0) },
        { label: "Open Applications", value: String(pendingApps ?? 0) },
        { label: "Active Loans", value: String(activeLoans?.length ?? 0) },
        { label: "Outstanding Portfolio", value: formatCurrency(outstanding) },
      ];
    } else {
      // super_admin
      const [{ data: activeLoans }, { data: recentTxns }, { count: overdueSchedCount }] =
        await Promise.all([
          supabase
            .from("loans")
            .select("id, outstanding_balance")
            .eq("status", "active"),
          supabase
            .from("transactions")
            .select("amount")
            .eq("type", "repayment")
            .gte("created_at", weekAgoIso),
          supabase
            .from("repayment_schedules")
            .select("id", { count: "exact", head: true })
            .neq("status", "paid")
            .lt("due_date", todayDate),
        ]);

      const outstandingTotal = (activeLoans || []).reduce(
        (sum, l) => sum + Number(l.outstanding_balance || 0),
        0
      );
      const collectedThisWeek = (recentTxns || []).reduce(
        (sum, t) => sum + Number(t.amount || 0),
        0
      );

      stats = [
        { label: "Active Loans", value: String(activeLoans?.length ?? 0) },
        { label: "Outstanding Portfolio", value: formatCurrency(outstandingTotal) },
        { label: "Collected This Week", value: formatCurrency(collectedThisWeek) },
        { label: "Overdue Installments", value: String(overdueSchedCount ?? 0) },
      ];
    }
  } catch {
    stats = [
      { label: "Active Loans", value: "0" },
      { label: "Outstanding", value: formatCurrency(0) },
      { label: "Collected", value: formatCurrency(0) },
      { label: "Alerts", value: "0" },
    ];
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader
        userName={profile?.full_name}
        userRole={profile?.role}
        active="dashboard"
      />

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Welcome{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}
            </h1>
            <p className="text-gray-500 text-sm mt-1">{roleDef.summary}</p>
          </div>
          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${roleDef.badgeClass}`}
          >
            Role: {roleDef.label}
          </span>
        </div>

        {/* Role & Responsibilities Card */}
        <div className="bg-white rounded-xl border p-5 mb-6">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
            Your Role Responsibilities
          </p>
          <ul className="grid sm:grid-cols-2 gap-1.5 text-sm text-gray-700">
            {roleDef.responsibilities.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="text-teal-600 font-bold">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-white rounded-xl border p-4">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                {stat.label}
              </p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <LoanCalculator />

          <div className="bg-white rounded-xl border p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">
              Quick Actions
            </h3>
            <div className="space-y-2">
              {canManageClients(role) && (
                <>
                  <Link href="/dashboard/clients/new" className="block">
                    <Button variant="outline" className="w-full justify-start">
                      + Register New Client / KYC
                    </Button>
                  </Link>
                  <Link href="/dashboard/loans/new" className="block">
                    <Button variant="outline" className="w-full justify-start">
                      + New Loan Application
                    </Button>
                  </Link>
                </>
              )}

              {canRecordPayments(role) && (
                <Link href="/dashboard/repayments" className="block">
                  <Button variant="outline" className="w-full justify-start">
                    Record Weekly Payment
                  </Button>
                </Link>
              )}

              <Link href="/dashboard/loans" className="block">
                <Button variant="outline" className="w-full justify-start">
                  {role === "client"
                    ? "View My Loans & Schedule"
                    : role === "guarantor"
                    ? "View Guaranteed Loans"
                    : "View All Loans & Schedules"}
                </Button>
              </Link>

              {role === "client" && (
                <Link href="/dashboard/repayments" className="block">
                  <Button variant="outline" className="w-full justify-start">
                    View My Payment History
                  </Button>
                </Link>
              )}

              {canViewReports(role) && (
                <Link href="/dashboard/reports" className="block">
                  <Button variant="outline" className="w-full justify-start">
                    View Portfolio Reports
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
