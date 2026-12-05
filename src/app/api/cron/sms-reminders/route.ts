import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendMicrocreditSms } from "@/lib/sms";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json({ error: "Missing Supabase config" }, { status: 500 });
  }

  // Note: Without service role key, scheduled cron invokes only public/authorized context;
  // staff can also trigger reminders interactively from /dashboard/sms.
  const supabase = createClient(url, anonKey);
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const todayStr = today.toISOString().split("T")[0];
  const tomorrowStr = tomorrow.toISOString().split("T")[0];

  const { data: schedules, error } = await supabase
    .from("repayment_schedules")
    .select(
      "id, due_date, amount_due, amount_paid, loans(id, application_id, status, clients(full_name, phone))"
    )
    .lte("due_date", tomorrowStr)
    .neq("status", "paid")
    .limit(100);

  if (error) {
    return NextResponse.json(
      { ok: true, skipped: true, reason: error.message },
      { status: 200 }
    );
  }

  let sent = 0;
  for (const s of schedules || []) {
    const loan = s.loans as unknown as {
      id: string;
      status: string;
      clients: { full_name: string; phone: string } | null;
    } | null;
    if (!loan || loan.status !== "active" || !loan.clients?.phone) continue;

    const remaining = Math.max(0, Number(s.amount_due) - Number(s.amount_paid || 0));
    if (remaining <= 0) continue;

    const isOverdue = s.due_date < todayStr;
    try {
      await sendMicrocreditSms(
        loan.clients.phone,
        isOverdue ? "repayment_overdue" : "repayment_reminder",
        {
          name: loan.clients.full_name || "Customer",
          amount: remaining,
          due_date: s.due_date,
        }
      );
      sent += 1;
    } catch {
      // logged in sms_logs
    }
  }

  return NextResponse.json({ ok: true, sent });
}
