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
  data: Record<string, unknown>,
  sentBy?: string | null
) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const recipients = Array.isArray(to) ? to : [to];

  if (!url || !anonKey) {
    console.warn("[HUMPCREDIT SMS] Missing Supabase env vars; SMS skipped:", {
      event,
      to,
    });
    return { skipped: true };
  }

  const supabase = createClient(url, anonKey);

  try {
    const { data: result, error } = await supabase.functions.invoke("send-sms", {
      body: { event, to, data },
    });

    const status = error ? "failed" : "sent";
    try {
      await Promise.all(
        recipients.map((phone) =>
          supabase.from("sms_logs").insert({
            recipient_phone: String(phone),
            template_key: event,
            payload: data,
            status,
            provider_response: result ?? null,
            error_message: error ? error.message : null,
            sent_by: sentBy || null,
          })
        )
      );
    } catch {
      // ignore sms_logs insert error if unauthenticated
    }

    if (error) {
      console.error("[HUMPCREDIT SMS Error]:", error);
      throw error;
    }

    return result;
  } catch (err) {
    try {
      await Promise.all(
        recipients.map((phone) =>
          supabase.from("sms_logs").insert({
            recipient_phone: String(phone),
            template_key: event,
            payload: data,
            status: "failed",
            error_message: err instanceof Error ? err.message : "Unknown SMS error",
            sent_by: sentBy || null,
          })
        )
      );
    } catch {
      // ignore
    }
    throw err;
  }
}
