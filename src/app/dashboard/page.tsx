import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Users,
  Wallet,
  CalendarClock,
  AlertTriangle,
  Plus,
  Layers,
  Calculator,
  CheckCircle2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import {
  canApproveLoans,
  canCreateClient,
  canCreateLoan,
  canDisburseLoans,
  canRecordPayments,
  canViewReports,
  getRoleDefinition,
  isAdminOrManager,
  isStaff,
  normalizeRole,
} from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReminderSmsButton } from "@/components/repayments/ReminderSmsButton";

export default async function DashboardPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const { user, profile } = current;
  const role = normalizeRole(profile?.role);
  const roleDef = getRoleDefinition(role);
  const supabase = await createClient();

  const today = new Date().toISOString().split("T")[0];

  // Client Portal view
  if (role === "client") {
    const { data: myClient } = await supabase
      .from("clients")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

  const [{ data: myLoans }, { data: myApps }, { data: mySavings }] = myClient
    ? await Promise.all([
        supabase
          .from("loans")
          .select("*")
          .eq("client_id", myClient.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("loan_applications")
          .select("*")
          .eq("client_id", myClient.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("mc_savings_accounts")
          .select("*")
          .eq("client_id", myClient.id)
          .maybeSingle(),
      ])
    : [{ data: [] }, { data: [] }, { data: null }];

    const { data: mySchedules } = myLoans?.length
      ? await supabase
          .from("repayment_schedules")
          .select("*")
          .in(
            "loan_id",
            myLoans.map((l) => l.id)
          )
          .neq("status", "paid")
          .order("due_date", { ascending: true })
          .limit(6)
      : { data: [] };

    const activeLoan = myLoans?.find((l) => l.status === "active");

    return (
      <>
        <DashboardHeader
          userName={myClient?.full_name || profile?.full_name || user.email}
          userRole={role}
          active="dashboard"
        />

        <main className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-6">
          <div className="rounded-xl bg-gradient-to-r from-teal-700 to-teal-800 text-white p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-teal-100 font-semibold">
                {roleDef.label}
              </p>
              <h1 className="text-xl sm:text-2xl font-bold mt-1">
                Welcome, {myClient?.full_name || profile?.full_name || "Client"}
              </h1>
              <p className="text-sm text-teal-100 mt-1">{roleDef.summary}</p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Link
                href="/dashboard/savings"
                className="px-4 py-2 rounded-lg bg-teal-600 border border-teal-400 text-white text-sm font-semibold hover:bg-teal-500 text-center"
              >
                My Savings ({mySavings ? formatCurrency(Number(mySavings.available_balance || 0) + Number(mySavings.locked_deposit_balance || 0)) : "GHS 0.00"})
              </Link>
              <Link
                href="/dashboard/support"
                className="px-4 py-2 rounded-lg bg-white text-teal-800 text-sm font-semibold hover:bg-teal-50 text-center"
              >
                Request Renewal / Help
              </Link>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-gray-500">
                  Outstanding Balance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-teal-700">
                  {activeLoan
                    ? formatCurrency(Number(activeLoan.outstanding_balance))
                    : formatCurrency(0)}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {activeLoan ? "Active loan balance" : "No active loan"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-gray-500">
                  Held 10% Deposit
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-amber-700">
                  {activeLoan
                    ? formatCurrency(Number(activeLoan.deposit_amount))
                    : formatCurrency(0)}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Usable after 4 weekly payments or refundable on closure
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-gray-500">
                  KYC &amp; Applications
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-gray-900 capitalize">
                  {myClient?.kyc_status || "Pending"}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {(myApps || []).length} application(s) on file
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Upcoming Weekly Installments</CardTitle>
            </CardHeader>
            <CardContent>
              {!mySchedules || mySchedules.length === 0 ? (
                <p className="text-sm text-gray-500 py-4">
                  No upcoming repayments due.
                </p>
              ) : (
                <div className="divide-y">
                  {mySchedules.map((s) => (
                    <div
                      key={s.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <div>
                        <p className="font-medium">
                          Week {s.week_number} • Due {s.due_date}
                        </p>
                        <p className="text-xs text-gray-500 capitalize">
                          Status: {s.status}
                        </p>
                      </div>
                      <p className="font-semibold text-teal-700">
                        {formatCurrency(
                          Number(s.amount_due) - Number(s.amount_paid || 0)
                        )}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </main>
      </>
    );
  }

  // Staff Dashboard (scoped automatically by RLS!)
  const [
    { count: clientCount },
    { data: activeLoans },
    { data: pendingApps },
    { data: approvedApps },
    { data: overdueSchedules },
    { data: dueTodaySchedules },
  ] = await Promise.all([
    supabase.from("clients").select("*", { count: "exact", head: true }),
    supabase
      .from("loans")
      .select("id, principal, outstanding_balance, deposit_amount, interest_amount")
      .eq("status", "active"),
    supabase
      .from("loan_applications")
      .select("id, principal, status, created_at, clients(id, full_name)")
      .in("status", ["draft", "submitted", "under_review"])
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("loan_applications")
      .select("id, principal, status, created_at, clients(id, full_name)")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("repayment_schedules")
      .select("id, week_number, due_date, amount_due, amount_paid, loans(id, clients(id, full_name, phone))")
      .lt("due_date", today)
      .neq("status", "paid")
      .order("due_date", { ascending: true })
      .limit(6),
    supabase
      .from("repayment_schedules")
      .select("id, week_number, due_date, amount_due, amount_paid, loans(id, clients(id, full_name, phone))")
      .eq("due_date", today)
      .neq("status", "paid")
      .limit(6),
  ]);

  const totalOutstanding = (activeLoans || []).reduce(
    (sum, l) => sum + Number(l.outstanding_balance || 0),
    0
  );
  const totalHeldDeposits = (activeLoans || []).reduce(
    (sum, l) => sum + Number(l.deposit_amount || 0),
    0
  );

  return (
    <>
      <DashboardHeader
        userName={profile?.full_name || user.email}
        userRole={role}
        active="dashboard"
      />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900">
                {roleDef.label} Dashboard
              </h1>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${roleDef.badgeClass}`}
              >
                {isAdminOrManager(role) ? "All Branch Clients" : "Assigned Clients Only"}
              </span>
            </div>
            <p className="text-sm text-gray-500 mt-1">{roleDef.summary}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {canCreateClient(role) && (
              <Link
                href="/dashboard/clients/new"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <Plus className="w-4 h-4" />
                Register Client
              </Link>
            )}
            {canCreateLoan(role) && (
              <Link
                href="/dashboard/loans/new"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 text-sm font-medium text-white hover:bg-teal-800"
              >
                <Plus className="w-4 h-4" />
                New Loan
              </Link>
            )}
            {isStaff(role) && (
              <Link
                href="/dashboard/groups/new"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-teal-200 bg-teal-50 text-sm font-medium text-teal-800 hover:bg-teal-100"
              >
                <Layers className="w-4 h-4" />
                New Group
              </Link>
            )}
            {canRecordPayments(role) && (
              <Link
                href="/dashboard/repayments"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 text-sm font-medium text-white hover:bg-amber-700"
              >
                <CalendarClock className="w-4 h-4" />
                Record Payment
              </Link>
            )}
          </div>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium text-gray-500">
                {isAdminOrManager(role) ? "Total Clients" : "My Assigned Clients"}
              </CardTitle>
              <Users className="w-4 h-4 text-teal-700" />
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold">{clientCount ?? 0}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium text-gray-500">
                Active Loans
              </CardTitle>
              <Wallet className="w-4 h-4 text-teal-700" />
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold">
                {(activeLoans || []).length}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {formatCurrency(totalOutstanding)} bal.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium text-gray-500">
                Held 10% Deposits
              </CardTitle>
              <CheckCircle2 className="w-4 h-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold text-amber-700">
                {formatCurrency(totalHeldDeposits)}
              </p>
              <p className="text-xs text-gray-500 mt-1">Collateral security</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium text-gray-500">
                Overdue / Due Today
              </CardTitle>
              <AlertTriangle className="w-4 h-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold text-red-600">
                {(overdueSchedules || []).length} / {(dueTodaySchedules || []).length}
              </p>
              <p className="text-xs text-gray-500 mt-1">Weekly installments</p>
            </CardContent>
          </Card>
        </div>

        {/* Pending Acceptance / Approval & Disbursement Queues */}
        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">
                Pending Acceptance &amp; Approval ({(pendingApps || []).length})
              </CardTitle>
              <Link
                href="/dashboard/loans"
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                View all
              </Link>
            </CardHeader>
            <CardContent>
              {!pendingApps || pendingApps.length === 0 ? (
                <p className="text-sm text-gray-500 py-4">
                  No applications waiting for acceptance or approval.
                </p>
              ) : (
                <div className="divide-y">
                  {pendingApps.map((app) => {
                    const c = app.clients as unknown as {
                      id: string;
                      full_name: string;
                    } | null;
                    return (
                      <div
                        key={app.id}
                        className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        <div>
                          {c ? (
                            <Link
                              href={`/dashboard/clients/${c.id}`}
                              className="font-medium text-teal-800 hover:underline"
                            >
                              {c.full_name}
                            </Link>
                          ) : (
                            <span className="font-medium">Client</span>
                          )}
                          <p className="text-xs text-gray-500 capitalize">
                            {formatCurrency(Number(app.principal))} •{" "}
                            {app.status.replace("_", " ")}
                          </p>
                        </div>
                        <Link
                          href={`/dashboard/loans/${app.id}`}
                          className="px-3 py-1.5 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold hover:bg-teal-100"
                        >
                          {canApproveLoans(role) ? "Accept / Approve" : "Open"}
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">
                Ready for Disbursement ({(approvedApps || []).length})
              </CardTitle>
              {canViewReports(role) && (
                <Link
                  href="/dashboard/accounting"
                  className="text-xs font-medium text-teal-700 hover:underline inline-flex items-center gap-1"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  Accounting
                </Link>
              )}
            </CardHeader>
            <CardContent>
              {!approvedApps || approvedApps.length === 0 ? (
                <p className="text-sm text-gray-500 py-4">
                  No approved applications awaiting disbursement.
                </p>
              ) : (
                <div className="divide-y">
                  {approvedApps.map((app) => {
                    const c = app.clients as unknown as {
                      id: string;
                      full_name: string;
                    } | null;
                    return (
                      <div
                        key={app.id}
                        className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        <div>
                          {c ? (
                            <Link
                              href={`/dashboard/clients/${c.id}`}
                              className="font-medium text-teal-800 hover:underline"
                            >
                              {c.full_name}
                            </Link>
                          ) : (
                            <span className="font-medium">Client</span>
                          )}
                          <p className="text-xs text-gray-500">
                            Principal: {formatCurrency(Number(app.principal))}
                          </p>
                        </div>
                        <Link
                          href={`/dashboard/loans/${app.id}`}
                          className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
                        >
                          {canDisburseLoans(role) ? "Collect Fees & Disburse" : "View"}
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Overdue / Due Today Collections Queue */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">
              Overdue &amp; Due Today Collections Queue
            </CardTitle>
            <Link
              href="/dashboard/repayments"
              className="text-xs font-medium text-teal-700 hover:underline"
            >
              Open Repayments Desk
            </Link>
          </CardHeader>
          <CardContent>
            {[...(overdueSchedules || []), ...(dueTodaySchedules || [])].length === 0 ? (
              <p className="text-sm text-gray-500 py-4">
                No overdue or due-today installments right now.
              </p>
            ) : (
              <div className="divide-y">
                {[...(overdueSchedules || []), ...(dueTodaySchedules || [])].map((s) => {
                  const loan = s.loans as unknown as {
                    id: string;
                    clients: { id: string; full_name: string; phone: string } | null;
                  } | null;
                  const isOverdue = s.due_date < today;
                  const remaining =
                    Number(s.amount_due) - Number(s.amount_paid || 0);

                  return (
                    <div
                      key={s.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        {loan?.clients ? (
                          <Link
                            href={`/dashboard/clients/${loan.clients.id}`}
                            className="font-medium text-teal-800 hover:underline"
                          >
                            {loan.clients.full_name}
                          </Link>
                        ) : (
                          <span className="font-medium">Client</span>
                        )}
                        <p className="text-xs text-gray-500">
                          Week {s.week_number} • Due {s.due_date} •{" "}
                          <span className={isOverdue ? "text-red-600 font-semibold" : "text-amber-700 font-semibold"}>
                            {isOverdue ? "OVERDUE" : "DUE TODAY"}
                          </span>{" "}
                          • {formatCurrency(remaining)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {canRecordPayments(role) && (
                          <ReminderSmsButton
                            scheduleId={s.id}
                            isOverdue={isOverdue}
                          />
                        )}
                        {loan && (
                          <Link
                            href={`/dashboard/loans/${loan.id}`}
                            className="px-2.5 py-1.5 rounded-lg border text-xs font-medium hover:bg-gray-50"
                          >
                            Loan
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </>
  );
}
