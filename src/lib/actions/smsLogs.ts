"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isStaff } from "@/lib/utils/roles";
import { sendMicrocreditSms, type MicrocreditSmsEvent } from "@/lib/sms";

export async function runDailySmsReminders(): Promise<{
  success: boolean;
  message: string;
  sentCount: number;
}> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, message: "Authentication required.", sentCount: 0 };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!isStaff(profile?.role)) {
      return { success: false, message: "Insufficient permissions.", sentCount: 0 };
    }

    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split("T")[0];

    const { data: schedules } = await supabase
      .from("repayment_schedules")
      .select(
        "id, due_date, amount_due, amount_paid, loans(id, application_id, status, clients(full_name, phone))"
      )
      .lte("due_date", tomorrowStr)
      .neq("status", "paid")
      .limit(100);

    const todayStr = today.toISOString().split("T")[0];
    let sentCount = 0;

    for (const sched of schedules || []) {
      const loan = sched.loans as unknown as {
        id: string;
        application_id: string | null;
        status: string;
        clients: { full_name: string; phone: string } | null;
      } | null;

      if (!loan || loan.status !== "active" || !loan.clients?.phone) continue;

      const isOverdue = sched.due_date < todayStr;
      const remaining = Math.max(
        0,
        Number(sched.amount_due) - Number(sched.amount_paid || 0)
      );
      if (remaining <= 0) continue;

      const recipients = [loan.clients.phone];
      if (isOverdue && loan.application_id) {
        const { data: app } = await supabase
          .from("loan_applications")
          .select("guarantor_phone")
          .eq("id", loan.application_id)
          .maybeSingle();
        if (app?.guarantor_phone) recipients.push(app.guarantor_phone);
      }

      try {
        await sendMicrocreditSms(
          recipients,
          isOverdue ? "repayment_overdue" : "repayment_reminder",
          {
            name: loan.clients.full_name || "Customer",
            amount: remaining,
            due_date: sched.due_date,
          },
          user.id
        );
        sentCount += 1;
      } catch {
        // Logged automatically in sms_logs
      }
    }

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "batch_sms_reminders_run",
      entity_type: "sms_logs",
      details: { sent_count: sentCount },
    });

    revalidatePath("/dashboard/sms");
    return {
      success: true,
      message: `Processed ${sentCount} reminder/overdue SMS notice(s).`,
      sentCount,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to run SMS reminders",
      sentCount: 0,
    };
  }
}

export async function retrySmsLog(
  logId: string
): Promise<{ success: boolean; message: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Authentication required." };

    const { data: log } = await supabase
      .from("sms_logs")
      .select("*")
      .eq("id", logId)
      .single();

    if (!log) return { success: false, message: "SMS log entry not found." };

    await sendMicrocreditSms(
      log.recipient_phone,
      log.template_key as MicrocreditSmsEvent,
      (log.payload as Record<string, unknown>) || {},
      user.id
    );

    revalidatePath("/dashboard/sms");
    return { success: true, message: `Retried SMS to ${log.recipient_phone}.` };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Retry failed",
    };
  }
}
