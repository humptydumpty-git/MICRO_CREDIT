"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { canRecordPayments, isAdminOrManager } from "@/lib/utils/roles";

function roundMoney(n: number) {
  return Math.round(n * 100) / 100;
}

export async function logFieldCollectionVisit(formData: FormData): Promise<{
  success: boolean;
  message: string;
}> {
  const loanId = String(formData.get("loan_id") || "").trim();
  const scheduleId = String(formData.get("schedule_id") || "").trim() || null;
  const clientId = String(formData.get("client_id") || "").trim();
  const outcome = String(formData.get("outcome") || "promised") as
    | "paid"
    | "partial"
    | "promised"
    | "absent"
    | "unreachable";
  const promisedDate = String(formData.get("promised_date") || "").trim() || null;
  const amountCollected = roundMoney(Number(formData.get("amount_collected") || 0));
  const notes = String(formData.get("notes") || "").trim();

  if (!loanId || !clientId) {
    return { success: false, message: "Loan and client are required." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Authentication required." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!canRecordPayments(profile?.role)) {
      return { success: false, message: "Insufficient permissions." };
    }

    const { error } = await supabase.from("mc_collection_logs").insert({
      loan_id: loanId,
      schedule_id: scheduleId,
      client_id: clientId,
      collector_id: user.id,
      outcome,
      promised_date: promisedDate,
      amount_collected: amountCollected,
      notes: notes || null,
    });

    if (error) return { success: false, message: error.message };

    revalidatePath("/dashboard/collections");
    return { success: true, message: `Logged field outcome (${outcome}).` };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to log field visit",
    };
  }
}

export async function submitCashHandover(formData: FormData): Promise<{
  success: boolean;
  message: string;
}> {
  const handoverDate =
    String(formData.get("handover_date") || "").trim() ||
    new Date().toISOString().split("T")[0];
  const submittedCash = roundMoney(Number(formData.get("submitted_cash") || 0));
  const submittedMomo = roundMoney(Number(formData.get("submitted_momo") || 0));
  const notes = String(formData.get("notes") || "").trim();

  if (submittedCash < 0 || submittedMomo < 0) {
    return { success: false, message: "Amounts cannot be negative." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Authentication required." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, branch_id")
      .eq("id", user.id)
      .single();

    if (!canRecordPayments(profile?.role)) {
      return { success: false, message: "Insufficient permissions." };
    }

    const dayStart = `${handoverDate}T00:00:00.000Z`;
    const dayEnd = `${handoverDate}T23:59:59.999Z`;

    const [{ data: loanTx }, { data: savTx }] = await Promise.all([
      supabase
        .from("transactions")
        .select("type, amount, payment_method")
        .eq("recorded_by", user.id)
        .gte("created_at", dayStart)
        .lte("created_at", dayEnd)
        .in("type", ["repayment", "deposit", "processing_fee", "form_fee"]),
      supabase
        .from("mc_savings_transactions")
        .select("tx_type, amount, payment_method")
        .eq("recorded_by", user.id)
        .gte("created_at", dayStart)
        .lte("created_at", dayEnd)
        .eq("tx_type", "deposit"),
    ]);

    let expectedCash = 0;
    let expectedMomo = 0;

    for (const t of loanTx || []) {
      const amt = Number(t.amount || 0);
      if (t.payment_method === "mobile_money") expectedMomo += amt;
      else if (t.payment_method === "cash") expectedCash += amt;
    }

    for (const s of savTx || []) {
      const amt = Number(s.amount || 0);
      if (s.payment_method === "mobile_money") expectedMomo += amt;
      else if (s.payment_method === "cash") expectedCash += amt;
    }

    expectedCash = roundMoney(expectedCash);
    expectedMomo = roundMoney(expectedMomo);
    const variance = roundMoney(
      submittedCash + submittedMomo - (expectedCash + expectedMomo)
    );

    const { error } = await supabase.from("mc_cash_handovers").insert({
      collector_id: user.id,
      branch_id: profile?.branch_id || null,
      handover_date: handoverDate,
      expected_cash: expectedCash,
      expected_momo: expectedMomo,
      submitted_cash: submittedCash,
      submitted_momo: submittedMomo,
      variance,
      notes: notes || null,
      status: "pending",
    });

    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "eod_cash_handover_submitted",
      entity_type: "mc_cash_handover",
      details: { handover_date: handoverDate, expectedCash, submittedCash, variance },
    });

    revalidatePath("/dashboard/collections");
    return {
      success: true,
      message: `End-of-day handover submitted (Variance: GHS ${variance.toFixed(2)}).`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to submit handover",
    };
  }
}

export async function verifyCashHandover(
  handoverId: string,
  status: "verified" | "discrepancy"
): Promise<{ success: boolean; message: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Authentication required." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!isAdminOrManager(profile?.role)) {
      return {
        success: false,
        message: "Only Branch Managers, Admins, or Super Admins can verify handovers.",
      };
    }

    const { error } = await supabase
      .from("mc_cash_handovers")
      .update({
        status,
        verified_by: user.id,
        verified_at: new Date().toISOString(),
      })
      .eq("id", handoverId);

    if (error) return { success: false, message: error.message };

    revalidatePath("/dashboard/collections");
    return {
      success: true,
      message:
        status === "verified"
          ? "Cash handover verified and signed off."
          : "Handover flagged with discrepancy.",
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Verification failed",
    };
  }
}
