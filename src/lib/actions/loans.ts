"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { calculateLoan, generateRepaymentSchedule } from "@/lib/calculations/loan";
import { loanApplicationSchema, paymentSchema } from "@/lib/validations/microcredit";
import { canApproveLoans, canDisburse, canRecordPayments } from "@/lib/utils/roles";
import { sendMicrocreditSms } from "@/lib/sms";

export async function getLoans() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("loans")
      .select("*, clients(id, full_name, phone)")
      .order("created_at", { ascending: false });

    if (error) {
      return { data: null, error: error.message };
    }
    return { data: data || [], error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "Unable to load loans",
    };
  }
}

export async function getLoanApplications() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("loan_applications")
      .select("*, clients(id, full_name, phone)")
      .order("created_at", { ascending: false });

    if (error) {
      return { data: null, error: error.message };
    }
    return { data: data || [], error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "Unable to load applications",
    };
  }
}

export async function createLoanApplication(formData: FormData): Promise<{
  success: boolean;
  message: string;
  applicationId?: string;
}> {
  const parsed = loanApplicationSchema.safeParse({
    client_id: formData.get("client_id"),
    principal: formData.get("principal"),
    purpose: formData.get("purpose"),
    guarantor_name: formData.get("guarantor_name"),
    guarantor_phone: formData.get("guarantor_phone"),
    guarantor_relationship: formData.get("guarantor_relationship"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Invalid loan application data",
    };
  }

  // Always recalculate on the server
  const calc = calculateLoan({ principal: parsed.data.principal });

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, message: "You must be signed in." };
    }

    const { data: client } = await supabase
      .from("clients")
      .select("id, full_name, phone")
      .eq("id", parsed.data.client_id)
      .single();

    if (!client) {
      return { success: false, message: "Selected client was not found." };
    }

    const { data: inserted, error } = await supabase
      .from("loan_applications")
      .insert({
        client_id: parsed.data.client_id,
        principal: calc.principal,
        interest_rate: calc.interestRatePercent,
        tenure_weeks: calc.tenureWeeks,
        deposit_amount: calc.depositAmount,
        total_repayable: calc.totalRepayable,
        weekly_installment: calc.weeklyInstallment,
        purpose: parsed.data.purpose,
        guarantor_name: parsed.data.guarantor_name,
        guarantor_phone: parsed.data.guarantor_phone,
        guarantor_relationship: parsed.data.guarantor_relationship,
        status: "submitted",
        created_by: user.id,
      })
      .select("id")
      .single();

    if (error || !inserted) {
      return { success: false, message: error?.message || "Failed to submit loan application" };
    }

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "loan_application_submitted",
      entity_type: "loan_application",
      entity_id: inserted.id,
      details: {
        client_id: parsed.data.client_id,
        principal: calc.principal,
        weekly_installment: calc.weeklyInstallment,
      },
    });

    if (client.phone) {
      try {
        await sendMicrocreditSms(client.phone, "loan_applied", {
          name: client.full_name,
          amount: calc.principal,
          reference: inserted.id.slice(0, 8).toUpperCase(),
        });
      } catch (smsErr) {
        console.warn("[SMS loan_applied skipped]:", smsErr);
      }
    }

    revalidatePath("/dashboard/loans");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: "Loan application submitted successfully.",
      applicationId: inserted.id,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to submit application",
    };
  }
}

export async function approveLoanApplication(
  applicationId: string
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

    if (!canApproveLoans(profile?.role)) {
      return { success: false, message: "You do not have permission to approve loans." };
    }

    const { data: app } = await supabase
      .from("loan_applications")
      .select("*, clients(full_name, phone)")
      .eq("id", applicationId)
      .single();

    if (!app) return { success: false, message: "Application not found." };
    if (app.status === "disbursed") {
      return { success: false, message: "Application has already been disbursed." };
    }

    const { error } = await supabase
      .from("loan_applications")
      .update({ status: "approved" })
      .eq("id", applicationId);

    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "loan_application_approved",
      entity_type: "loan_application",
      entity_id: applicationId,
      details: { principal: app.principal },
    });

    const clientInfo = app.clients as { full_name?: string; phone?: string } | null;
    if (clientInfo?.phone) {
      try {
        await sendMicrocreditSms(clientInfo.phone, "loan_approved", {
          name: clientInfo.full_name || "Customer",
          amount: app.principal,
          reference: applicationId.slice(0, 8).toUpperCase(),
        });
      } catch (smsErr) {
        console.warn("[SMS loan_approved skipped]:", smsErr);
      }
    }

    revalidatePath(`/dashboard/loans/${applicationId}`);
    revalidatePath("/dashboard/loans");
    return { success: true, message: "Loan application approved." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to approve application",
    };
  }
}

export async function rejectLoanApplication(
  applicationId: string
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

    if (!canApproveLoans(profile?.role)) {
      return { success: false, message: "You do not have permission to reject loans." };
    }

    const { data: app } = await supabase
      .from("loan_applications")
      .select("*, clients(full_name, phone)")
      .eq("id", applicationId)
      .single();

    if (!app) return { success: false, message: "Application not found." };

    const { error } = await supabase
      .from("loan_applications")
      .update({ status: "rejected" })
      .eq("id", applicationId);

    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "loan_application_rejected",
      entity_type: "loan_application",
      entity_id: applicationId,
      details: {},
    });

    const clientInfo = app.clients as { full_name?: string; phone?: string } | null;
    if (clientInfo?.phone) {
      try {
        await sendMicrocreditSms(clientInfo.phone, "loan_rejected", {
          name: clientInfo.full_name || "Customer",
          reference: applicationId.slice(0, 8).toUpperCase(),
        });
      } catch (smsErr) {
        console.warn("[SMS loan_rejected skipped]:", smsErr);
      }
    }

    revalidatePath(`/dashboard/loans/${applicationId}`);
    revalidatePath("/dashboard/loans");
    return { success: true, message: "Loan application rejected." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to reject application",
    };
  }
}

export async function disburseLoan(
  applicationId: string,
  paymentMethod = "cash"
): Promise<{ success: boolean; message: string; loanId?: string }> {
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

    if (!canDisburse(profile?.role)) {
      return { success: false, message: "You do not have permission to disburse loans." };
    }

    const { data: app } = await supabase
      .from("loan_applications")
      .select("*, clients(id, full_name, phone)")
      .eq("id", applicationId)
      .single();

    if (!app) return { success: false, message: "Application not found." };
    if (app.status !== "approved") {
      return { success: false, message: "Application must be approved before disbursement." };
    }

    // Re-calculate on server
    const calc = calculateLoan({ principal: Number(app.principal) });
    const nowIso = new Date().toISOString();

    const { data: loan, error: loanError } = await supabase
      .from("loans")
      .insert({
        application_id: app.id,
        client_id: app.client_id,
        principal: calc.principal,
        interest_amount: calc.interestAmount,
        deposit_amount: calc.depositAmount,
        total_repayable: calc.totalRepayable,
        weekly_installment: calc.weeklyInstallment,
        outstanding_balance: calc.totalRepayable,
        status: "active",
        disbursed_at: nowIso,
      })
      .select("id")
      .single();

    if (loanError || !loan) {
      return { success: false, message: loanError?.message || "Failed to create loan record." };
    }

    // Create 12-week repayment schedule
    const scheduleRows = generateRepaymentSchedule(calc.principal).map((row) => ({
      ...row,
      loan_id: loan.id,
    }));

    const { error: schedError } = await supabase
      .from("repayment_schedules")
      .insert(scheduleRows);

    if (schedError) {
      return { success: false, message: `Loan created, schedule failed: ${schedError.message}` };
    }

    // Record 10% deposit + principal disbursement transactions
    await supabase.from("transactions").insert([
      {
        loan_id: loan.id,
        client_id: app.client_id,
        type: "deposit",
        amount: calc.depositAmount,
        payment_method: paymentMethod,
        reference: `DEP-${loan.id.slice(0, 8).toUpperCase()}`,
        notes: "10% mandatory collateral deposit collected at disbursement",
        recorded_by: user.id,
      },
      {
        loan_id: loan.id,
        client_id: app.client_id,
        type: "disbursement",
        amount: calc.principal,
        payment_method: paymentMethod,
        reference: `DISB-${loan.id.slice(0, 8).toUpperCase()}`,
        notes: "Full loan principal disbursed",
        recorded_by: user.id,
      },
    ]);

    await supabase
      .from("loan_applications")
      .update({ status: "disbursed" })
      .eq("id", applicationId);

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "loan_disbursed",
      entity_type: "loan",
      entity_id: loan.id,
      details: {
        application_id: applicationId,
        principal: calc.principal,
        deposit_amount: calc.depositAmount,
      },
    });

    const clientInfo = app.clients as { full_name?: string; phone?: string } | null;
    if (clientInfo?.phone) {
      try {
        await sendMicrocreditSms(clientInfo.phone, "loan_disbursed", {
          name: clientInfo.full_name || "Customer",
          amount: calc.principal,
          reference: loan.id.slice(0, 8).toUpperCase(),
        });
      } catch (smsErr) {
        console.warn("[SMS loan_disbursed skipped]:", smsErr);
      }
    }

    revalidatePath(`/dashboard/loans/${applicationId}`);
    revalidatePath(`/dashboard/loans/${loan.id}`);
    revalidatePath("/dashboard/loans");
    revalidatePath("/dashboard/repayments");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: "10% deposit collected and loan disbursed with 12-week schedule.",
      loanId: loan.id,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Disbursement failed",
    };
  }
}

export async function recordPayment(formData: FormData): Promise<{
  success: boolean;
  message: string;
}> {
  const parsed = paymentSchema.safeParse({
    loan_id: formData.get("loan_id"),
    amount: formData.get("amount"),
    payment_method: formData.get("payment_method") || "cash",
    reference: formData.get("reference") || "",
    notes: formData.get("notes") || "",
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Invalid payment data",
    };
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
      return { success: false, message: "You do not have permission to record payments." };
    }

    const { data: loan } = await supabase
      .from("loans")
      .select("*, clients(full_name, phone)")
      .eq("id", parsed.data.loan_id)
      .single();

    if (!loan) return { success: false, message: "Loan not found." };
    if (loan.status !== "active") {
      return { success: false, message: "Payments can only be recorded on active loans." };
    }

    const currentOutstanding = Number(loan.outstanding_balance);
    const paymentAmount = Math.min(
      Math.round((parsed.data.amount + Number.EPSILON) * 100) / 100,
      currentOutstanding
    );

    if (paymentAmount <= 0) {
      return { success: false, message: "Loan already has zero outstanding balance." };
    }

    // Allocate payment across unpaid repayment schedules
    const { data: schedules } = await supabase
      .from("repayment_schedules")
      .select("*")
      .eq("loan_id", loan.id)
      .neq("status", "paid")
      .order("week_number", { ascending: true });

    let remaining = paymentAmount;
    const nowIso = new Date().toISOString();

    for (const sched of schedules || []) {
      if (remaining <= 0) break;
      const due = Number(sched.amount_due);
      const alreadyPaid = Number(sched.amount_paid || 0);
      const needed = Math.max(0, Math.round((due - alreadyPaid + Number.EPSILON) * 100) / 100);
      if (needed <= 0) continue;

      const apply = Math.min(remaining, needed);
      const newPaid = Math.round((alreadyPaid + apply + Number.EPSILON) * 100) / 100;
      const newStatus = newPaid >= due ? "paid" : "partial";

      await supabase
        .from("repayment_schedules")
        .update({
          amount_paid: newPaid,
          status: newStatus,
          paid_at: newStatus === "paid" ? nowIso : sched.paid_at,
        })
        .eq("id", sched.id);

      remaining = Math.round((remaining - apply + Number.EPSILON) * 100) / 100;
    }

    const newOutstanding = Math.max(
      0,
      Math.round((currentOutstanding - paymentAmount + Number.EPSILON) * 100) / 100
    );
    const newLoanStatus = newOutstanding <= 0 ? "closed" : "active";

    await supabase
      .from("loans")
      .update({
        outstanding_balance: newOutstanding,
        status: newLoanStatus,
      })
      .eq("id", loan.id);

    const ref =
      parsed.data.reference || `PAY-${Date.now().toString().slice(-6)}`;

    await supabase.from("transactions").insert({
      loan_id: loan.id,
      client_id: loan.client_id,
      type: "repayment",
      amount: paymentAmount,
      payment_method: parsed.data.payment_method,
      reference: ref,
      notes: parsed.data.notes || null,
      recorded_by: user.id,
    });

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: newLoanStatus === "closed" ? "loan_closed_by_payment" : "repayment_recorded",
      entity_type: "loan",
      entity_id: loan.id,
      details: {
        amount: paymentAmount,
        payment_method: parsed.data.payment_method,
        outstanding_balance: newOutstanding,
      },
    });

    const clientInfo = loan.clients as { full_name?: string; phone?: string } | null;
    if (clientInfo?.phone) {
      try {
        await sendMicrocreditSms(
          clientInfo.phone,
          newLoanStatus === "closed" ? "loan_closed" : "transaction_alert",
          {
            name: clientInfo.full_name || "Customer",
            type: "repayment",
            amount: paymentAmount,
            balance: newOutstanding,
            reference: ref,
          }
        );
      } catch (smsErr) {
        console.warn("[SMS payment skipped]:", smsErr);
      }
    }

    revalidatePath(`/dashboard/loans/${loan.id}`);
    revalidatePath("/dashboard/loans");
    revalidatePath("/dashboard/repayments");
    revalidatePath("/dashboard");

    return {
      success: true,
      message:
        newLoanStatus === "closed"
          ? "Payment recorded and loan fully settled!"
          : "Payment recorded successfully.",
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to record payment",
    };
  }
}
