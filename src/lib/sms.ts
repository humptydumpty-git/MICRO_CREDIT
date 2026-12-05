import { createClient } from "@supabase/supabase-js";

export type MicrocreditSmsEvent =
  | "loan_applied"
  | "loan_approved"
  | "loan_disbursed"
  | "loan_rejected"
  | "repayment_reminder"
  | "repayment_overdue"
  | "loan_closed"
  | "transaction_alert"
  | "transaction_failed"
  | "otp"
  | "new_login"
  | "security_changed"
  | "staff_added"
  | "salary_paid"
  | "staff_updated";

export async function sendMicrocreditSms(
  to: string | string[],
  event: MicrocreditSmsEvent,
  data: Record<string, unknown>
) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    console.warn("[HUMPCREDIT SMS] Missing Supabase env vars; SMS skipped:", { event, to });
    return { skipped: true };
  }

  const supabase = createClient(url, anonKey);
  const { data: result, error } = await supabase.functions.invoke("send-sms", {
    body: { event, to, data },
  });

  if (error) {
    console.error("[HUMPCREDIT SMS Error]:", error);
    throw error;
  }

  return result;
}
