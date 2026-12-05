import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import {
  canRecordPayments,
  isAdminOrManager,
  normalizeRole,
} from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import {
  CollectionRoutePanel,
  type HandoverItem,
  type RouteItem,
} from "@/components/collections/CollectionRoutePanel";

export default async function CollectionsPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!canRecordPayments(role)) redirect("/dashboard");

  const supabase = await createClient();
  const todayIso = new Date().toISOString().split("T")[0];
  const dayStart = `${todayIso}T00:00:00.000Z`;
  const dayEnd = `${todayIso}T23:59:59.999Z`;

  const [
    { data: schedules },
    { data: todayLoanTx },
    { data: todaySavTx },
    { data: handovers },
    { data: profiles },
  ] = await Promise.all([
    supabase
      .from("repayment_schedules")
      .select(
        "*, loans!inner(id, status, client_id, clients(id, full_name, phone, address))"
      )
      .eq("loans.status", "active")
      .neq("status", "paid")
      .lte("due_date", todayIso)
      .order("due_date", { ascending: true }),
    supabase
      .from("transactions")
      .select("type, amount, payment_method")
      .eq("recorded_by", current.user.id)
      .gte("created_at", dayStart)
      .lte("created_at", dayEnd)
      .in("type", ["repayment", "deposit", "processing_fee", "form_fee"]),
    supabase
      .from("mc_savings_transactions")
      .select("tx_type, amount, payment_method")
      .eq("recorded_by", current.user.id)
      .gte("created_at", dayStart)
      .lte("created_at", dayEnd)
      .eq("tx_type", "deposit"),
    supabase
      .from("mc_cash_handovers")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30),
    supabase.from("profiles").select("id, full_name, email"),
  ]);

  const profileMap = new Map(
    (profiles || []).map((p) => [p.id, p.full_name || p.email || "Staff"])
  );

  const routeItems: RouteItem[] = (schedules || []).map((s) => {
    const loan = s.loans as unknown as {
      id: string;
      client_id: string;
      clients: {
        id: string;
        full_name: string;
        phone: string;
        address: string | null;
      } | null;
    };
    const rem = Math.max(
      0,
      Number(s.amount_due || 0) - Number(s.amount_paid || 0)
    );
    return {
      scheduleId: s.id,
      loanId: loan.id,
      clientId: loan.client_id,
      clientName: loan.clients?.full_name || "Client",
      clientPhone: loan.clients?.phone || "",
      clientAddress: loan.clients?.address || null,
      weekNumber: s.week_number,
      dueDate: s.due_date,
      amountRemaining: rem,
      isOverdue: s.due_date < todayIso,
    };
  });

  let todaySystemCash = 0;
  let todaySystemMomo = 0;
  for (const t of todayLoanTx || []) {
    const amt = Number(t.amount || 0);
    if (t.payment_method === "mobile_money") todaySystemMomo += amt;
    else if (t.payment_method === "cash") todaySystemCash += amt;
  }
  for (const s of todaySavTx || []) {
    const amt = Number(s.amount || 0);
    if (s.payment_method === "mobile_money") todaySystemMomo += amt;
    else if (s.payment_method === "cash") todaySystemCash += amt;
  }

  const handoverRows: HandoverItem[] = (handovers || []).map((h) => ({
    id: h.id,
    collectorName: profileMap.get(h.collector_id) || "Collector",
    handoverDate: h.handover_date,
    expectedCash: Number(h.expected_cash || 0),
    expectedMomo: Number(h.expected_momo || 0),
    submittedCash: Number(h.submitted_cash || 0),
    submittedMomo: Number(h.submitted_momo || 0),
    variance: Number(h.variance || 0),
    status: h.status,
    notes: h.notes,
  }));

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="collections"
      />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Collector Field Route &amp; EOD Cash-Up
          </h1>
          <p className="text-sm text-gray-500">
            Track today&apos;s due &amp; overdue visits, log field promises, and
            reconcile daily cash &amp; Mobile Money collections with branch management.
          </p>
        </div>

        <CollectionRoutePanel
          routeItems={routeItems}
          todaySystemCash={Math.round(todaySystemCash * 100) / 100}
          todaySystemMomo={Math.round(todaySystemMomo * 100) / 100}
          handovers={handoverRows}
          canVerify={isAdminOrManager(role)}
        />
      </main>
    </>
  );
}
