"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  calculateLoan,
  generateRepaymentSchedule,
  MIN_WEEKS_FOR_DEPOSIT_USE,
  roundMoney,
} from "@/lib/calculations/loan";
import { loanApplicationSchema, paymentSchema } from "@/lib/validations/microcredit";
import {
  canApproveLoans,
  canDisburse,
  canRecordPayments,
  isAdminOrManager,
  normalizeRole,
} from "@/lib/utils/roles";
import { sendMicrocreditSms } from "@/lib/sms";
import {
  creditLoanDepositToSavings,
  ensureClientSavingsAccount,
  settleLoanDepositInSavings,
} from "@/lib/actions/savings";
import { syncCollateralOnDisbursement } from "@/lib/actions/collateral";

export async function getLoans() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("loans")
      .select("*, clients(id, full_name, phone, email, national_id)")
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
      .select("*, clients(id, full_name, phone, email, national_id)")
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
    form_fee: formData.get("form_fee") || 0,
    purpose: formData.get("purpose"),
    guarantor_name: formData.get("guarantor_name"),
    guarantor_phone: formData.get("guarantor_phone"),
    guarantor_national_id: formData.get("guarantor_national_id") || "",
    guarantor_relationship: formData.get("guarantor_relationship"),
    has_collateral: formData.get("has_collateral") || "no",
    collateral_is_cash: formData.get("collateral_is_cash") || "yes",
    collateral_cash_amount: formData.get("collateral_cash_amount") || 0,
    collateral_description: formData.get("collateral_description") || "",
    initial_status: formData.get("initial_status") || "submitted",
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Invalid loan application data",
    };
  }

  const calc = calculateLoan({
    principal: parsed.data.principal,
    formFee: parsed.data.form_fee,
  });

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
      .select("id, full_name, phone, national_id")
      .eq("id", parsed.data.client_id)
      .single();

    if (!client) {
      return { success: false, message: "Selected client was not found." };
    }

    // Rule 1: Client cannot have another open application or active loan
    const [{ data: existingOpenApps }, { data: existingActiveLoans }] =
      await Promise.all([
        supabase
          .from("loan_applications")
          .select("id, status")
          .eq("client_id", client.id)
          .in("status", ["draft", "submitted", "under_review", "approved"]),
        supabase
          .from("loans")
          .select("id, status")
          .eq("client_id", client.id)
          .eq("status", "active"),
      ]);

    if (
      (existingOpenApps && existingOpenApps.length > 0) ||
      (existingActiveLoans && existingActiveLoans.length > 0)
    ) {
      return {
        success: false,
        message:
          "This client already has an active loan or pending loan application and cannot apply again yet.",
      };
    }

    // Rule 2: A guarantor cannot take a loan while the guaranteed client still has an active/pending loan
    const guarantorChecks: string[] = [];
    if (client.phone) guarantorChecks.push(`guarantor_phone.eq.${client.phone}`);
    if (client.national_id)
      guarantorChecks.push(`guarantor_national_id.eq.${client.national_id}`);

    if (guarantorChecks.length > 0) {
      const { data: guaranteedApps } = await supabase
        .from("loan_applications")
        .select("id, client_id, status")
        .or(guarantorChecks.join(","));

      if (guaranteedApps && guaranteedApps.length > 0) {
        const guaranteedAppIds = guaranteedApps.map((a) => a.id);
        const { data: unpaidGuaranteedLoans } = await supabase
          .from("loans")
          .select("id")
          .in("application_id", guaranteedAppIds)
          .eq("status", "active");

        const hasPendingGuaranteedApp = guaranteedApps.some((a) =>
          ["draft", "submitted", "under_review", "approved"].includes(a.status)
        );

        if (
          hasPendingGuaranteedApp ||
          (unpaidGuaranteedLoans && unpaidGuaranteedLoans.length > 0)
        ) {
          return {
            success: false,
            message:
              "This client is currently guaranteeing an active or pending loan. They only qualify after that loan is fully paid off.",
          };
        }
      }
    }

    const hasCollateral = parsed.data.has_collateral === "yes";
    const collateralType = hasCollateral
      ? parsed.data.collateral_is_cash === "yes"
        ? "cash"
        : "asset"
      : null;

    const { data: inserted, error } = await supabase
      .from("loan_applications")
      .insert({
        client_id: parsed.data.client_id,
        principal: calc.principal,
        interest_rate: calc.interestRatePercent,
        tenure_weeks: calc.tenureWeeks,
        deposit_amount: calc.depositAmount,
        processing_fee: calc.processingFee,
        form_fee: calc.formFee,
        total_repayable: calc.totalRepayable,
        weekly_installment: calc.weeklyInstallment,
        purpose: parsed.data.purpose,
        guarantor_name: parsed.data.guarantor_name,
        guarantor_phone: parsed.data.guarantor_phone,
        guarantor_national_id: parsed.data.guarantor_national_id || null,
        guarantor_relationship: parsed.data.guarantor_relationship,
        has_collateral: hasCollateral,
        collateral_type: collateralType,
        collateral_cash_amount:
          hasCollateral && collateralType === "cash"
            ? parsed.data.collateral_cash_amount
            : 0,
        collateral_description:
          hasCollateral && collateralType === "asset"
            ? parsed.data.collateral_description
            : null,
        status: parsed.data.initial_status,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (error || !inserted) {
      return {
        success: false,
        message: error?.message || "Failed to submit loan application",
      };
    }

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action:
        parsed.data.initial_status === "draft"
          ? "loan_application_drafted"
          : "loan_application_submitted",
      entity_type: "loan_application",
      entity_id: inserted.id,
      details: {
        client_id: parsed.data.client_id,
        principal: calc.principal,
        processing_fee: calc.processingFee,
        form_fee: calc.formFee,
        weekly_installment: calc.weeklyInstallment,
      },
    });

    if (parsed.data.initial_status === "submitted" && client.phone) {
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
      message:
        parsed.data.initial_status === "draft"
          ? "Loan application saved as draft (not submitted)."
          : "Loan application submitted successfully.",
      applicationId: inserted.id,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to submit application",
    };
  }
}

export async function submitDraftApplication(
  applicationId: string
): Promise<{ success: boolean; message: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Authentication required." };

    const { data: app } = await supabase
      .from("loan_applications")
      .select("id, status, principal, clients(full_name, phone)")
      .eq("id", applicationId)
      .single();

    if (!app) return { success: false, message: "Application not found." };
    if (!["draft", "returned"].includes(app.status)) {
      return { success: false, message: "Only draft/returned applications can be submitted." };
    }

    const { error } = await supabase
      .from("loan_applications")
      .update({ status: "submitted" })
      .eq("id", applicationId);

    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "loan_application_submitted",
      entity_type: "loan_application",
      entity_id: applicationId,
      details: {},
    });

    revalidatePath(`/dashboard/loans/${applicationId}`);
    revalidatePath("/dashboard/loans");
    revalidatePath("/dashboard");
    return { success: true, message: "Application accepted & submitted for review." };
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

    const [{ data: app }, { data: govSettings }] = await Promise.all([
      supabase
        .from("loan_applications")
        .select("*, clients(full_name, phone)")
        .eq("id", applicationId)
        .single(),
      supabase.from("mc_system_settings").select("*").eq("id", 1).maybeSingle(),
    ]);

    if (!app) return { success: false, message: "Application not found." };
    if (app.status === "disbursed") {
      return { success: false, message: "Application has already been disbursed." };
    }
    if (app.status === "rejected") {
      return { success: false, message: "Rejected applications cannot be approved." };
    }

    const makerCheckerEnabled = govSettings?.maker_checker_enabled ?? true;
    const managerLimit = Number(govSettings?.branch_manager_approval_limit ?? 5000);
    const normRole = normalizeRole(profile?.role);

    if (makerCheckerEnabled && app.created_by === user.id) {
      return {
        success: false,
        message:
          "Maker-Checker policy: You created this loan application, so another Manager or Super Admin must approve it.",
      };
    }

    if (Number(app.principal) > managerLimit && normRole !== "super_admin") {
      return {
        success: false,
        message: `Tiered approval limit: Loans above GHS ${managerLimit.toLocaleString()} require Super Admin approval.`,
      };
    }

    const { error } = await supabase
      .from("loan_applications")
      .update({
        status: "approved",
        approved_by: user.id,
        approved_at: new Date().toISOString(),
      })
      .eq("id", applicationId);

    if (error) return { success: false, message: error.message };

    // Automatically ensure the client has a Savings Account upon loan approval
    await ensureClientSavingsAccount(app.client_id, user.id, "loan_linked");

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
    revalidatePath("/dashboard");
    return { success: true, message: "Loan application approved and ready for disbursement." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to approve application",
    };
  }
}

/**
 * Rule: An approved loan that has NOT been disbursed can still be rejected.
 * Once disbursed (or if a loan row exists), rejection is strictly blocked.
 */
export async function rejectLoanApplication(
  applicationId: string,
  reason?: string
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

    const [{ data: app }, { data: existingLoan }] = await Promise.all([
      supabase
        .from("loan_applications")
        .select("*, clients(full_name, phone)")
        .eq("id", applicationId)
        .single(),
      supabase
        .from("loans")
        .select("id")
        .eq("application_id", applicationId)
        .limit(1),
    ]);

    if (!app) return { success: false, message: "Application not found." };
    if (app.status === "disbursed" || (existingLoan && existingLoan.length > 0)) {
      return {
        success: false,
        message: "Disbursed loans cannot be rejected once funds have been disbursed.",
      };
    }

    const { error } = await supabase
      .from("loan_applications")
      .update({
        status: "rejected",
        rejection_reason: reason?.trim() || "Rejected prior to disbursement",
      })
      .eq("id", applicationId);

    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "loan_application_rejected",
      entity_type: "loan_application",
      entity_id: applicationId,
      details: { previous_status: app.status, reason: reason || null },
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
    revalidatePath("/dashboard");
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
      .select("*, clients(id, full_name, phone, national_id, assigned_officer_id)")
      .eq("id", applicationId)
      .single();

    if (!app) return { success: false, message: "Application not found." };
    if (app.status === "disbursed") {
      return { success: false, message: "Application has already been disbursed." };
    }
    if (app.status !== "approved") {
      return {
        success: false,
        message: "Application must be approved before disbursement.",
      };
    }

    const calc = calculateLoan({
      principal: Number(app.principal),
      formFee: Number(app.form_fee || 0),
    });
    const nowIso = new Date().toISOString();
    const clientInfo = app.clients as {
      id: string;
      full_name?: string;
      phone?: string;
      national_id?: string;
      assigned_officer_id?: string | null;
    } | null;

    const { data: loan, error: loanError } = await supabase
      .from("loans")
      .insert({
        application_id: app.id,
        client_id: app.client_id,
        group_id: app.group_id || null,
        assigned_officer_id: clientInfo?.assigned_officer_id || user.id,
        principal: calc.principal,
        interest_amount: calc.interestAmount,
        deposit_amount: calc.depositAmount,
        processing_fee: calc.processingFee,
        form_fee: calc.formFee,
        total_repayable: calc.totalRepayable,
        weekly_installment: calc.weeklyInstallment,
        outstanding_balance: calc.totalRepayable,
        deposit_status: "held",
        has_collateral: Boolean(app.has_collateral),
        collateral_type: app.collateral_type || null,
        collateral_cash_amount: Number(app.collateral_cash_amount || 0),
        collateral_description: app.collateral_description || null,
        status: "active",
        disbursed_at: nowIso,
      })
      .select("id")
      .single();

    if (loanError || !loan) {
      return {
        success: false,
        message: loanError?.message || "Failed to create loan record.",
      };
    }

    const scheduleRows = generateRepaymentSchedule(calc.principal).map((row) => ({
      ...row,
      loan_id: loan.id,
    }));

    const { error: schedError } = await supabase
      .from("repayment_schedules")
      .insert(scheduleRows);

    if (schedError) {
      return {
        success: false,
        message: `Loan created, schedule failed: ${schedError.message}`,
      };
    }

    const txns: Array<Record<string, unknown>> = [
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
        type: "processing_fee",
        amount: calc.processingFee,
        payment_method: paymentMethod,
        reference: `PROC-${loan.id.slice(0, 8).toUpperCase()}`,
        notes: "3% loan processing fee collected at disbursement",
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
    ];

    if (calc.formFee > 0) {
      txns.push({
        loan_id: loan.id,
        client_id: app.client_id,
        type: "form_fee",
        amount: calc.formFee,
        payment_method: paymentMethod,
        reference: `FORM-${loan.id.slice(0, 8).toUpperCase()}`,
        notes: "Loan application form fee",
        recorded_by: user.id,
      });
    }

    await supabase.from("transactions").insert(txns);

    const agreementText = [
      `HUMP CREDIT MICROFINANCE LOAN AGREEMENT`,
      `Borrower: ${clientInfo?.full_name || "Client"} (Ghana Card: ${clientInfo?.national_id || "N/A"})`,
      `Principal: GHS ${calc.principal.toFixed(2)} | Flat Interest (20%): GHS ${calc.interestAmount.toFixed(2)}`,
      `Processing Fee (3%): GHS ${calc.processingFee.toFixed(2)} | Collateral Deposit (10%): GHS ${calc.depositAmount.toFixed(2)}`,
      `Total Repayable: GHS ${calc.totalRepayable.toFixed(2)} over 12 weekly installments of GHS ${calc.weeklyInstallment.toFixed(2)}`,
      `Guarantor: ${app.guarantor_name || "Group Guarantee"} (${app.guarantor_phone || "N/A"})`,
      `Terms: Held 10% deposit may only be applied toward repayment after 4 completed weekly installments.`,
    ].join("\n");

    await supabase.from("loan_agreements").insert({
      loan_id: loan.id,
      client_id: app.client_id,
      agreement_text: agreementText,
      status: "pending",
    });

    await supabase
      .from("loan_applications")
      .update({ status: "disbursed" })
      .eq("id", applicationId);

    // Activate client portal login ONLY once their loan is approved & disbursed
    await supabase.rpc("mc_provision_client_portal", {
      p_client_id: app.client_id,
    });

    // Automatically credit the 10% mandatory held deposit into the client's Savings Account
    await creditLoanDepositToSavings(
      app.client_id,
      loan.id,
      calc.depositAmount,
      user.id
    );

    // Automatically register pledged collateral in Collateral Register
    if (app.has_collateral) {
      await syncCollateralOnDisbursement({
        loanId: loan.id,
        applicationId: app.id,
        clientId: app.client_id,
        collateralType: app.collateral_type === "cash" ? "cash" : "asset",
        cashAmount: Number(app.collateral_cash_amount || 0),
        description: app.collateral_description || null,
        intakeBy: user.id,
      });
    }

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "loan_disbursed",
      entity_type: "loan",
      entity_id: loan.id,
      details: {
        application_id: applicationId,
        principal: calc.principal,
        deposit_amount: calc.depositAmount,
        processing_fee: calc.processingFee,
        form_fee: calc.formFee,
      },
    });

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
    revalidatePath("/dashboard/accounting");
    revalidatePath("/dashboard");

    return {
      success: true,
      message:
        "10% deposit + 3% processing fee collected, loan disbursed, and 12-week schedule created.",
      loanId: loan.id,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Disbursement failed",
    };
  }
}

export async function signLoanAgreement(
  loanId: string
): Promise<{ success: boolean; message: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Authentication required." };

    const { data: agreement } = await supabase
      .from("loan_agreements")
      .select("*")
      .eq("loan_id", loanId)
      .single();

    if (!agreement) {
      return { success: false, message: "Loan agreement record not found." };
    }

    const { error } = await supabase
      .from("loan_agreements")
      .update({
        status: "signed",
        signed_at: new Date().toISOString(),
      })
      .eq("id", agreement.id);

    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "loan_agreement_signed",
      entity_type: "loan",
      entity_id: loanId,
      details: { agreement_id: agreement.id },
    });

    revalidatePath(`/dashboard/loans/${loanId}`);
    return { success: true, message: "Loan agreement digitally signed." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to sign agreement",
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
    const paymentAmount = Math.min(roundMoney(parsed.data.amount), currentOutstanding);

    if (paymentAmount <= 0) {
      return { success: false, message: "Loan already has zero outstanding balance." };
    }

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
      const needed = Math.max(0, roundMoney(due - alreadyPaid));
      if (needed <= 0) continue;

      const apply = Math.min(remaining, needed);
      const newPaid = roundMoney(alreadyPaid + apply);
      const newStatus = newPaid >= due ? "paid" : "partial";

      await supabase
        .from("repayment_schedules")
        .update({
          amount_paid: newPaid,
          status: newStatus,
          paid_at: newStatus === "paid" ? nowIso : sched.paid_at,
        })
        .eq("id", sched.id);

      remaining = roundMoney(remaining - apply);
    }

    const newOutstanding = Math.max(0, roundMoney(currentOutstanding - paymentAmount));
    const newLoanStatus = newOutstanding <= 0 ? "closed" : "active";

    await supabase
      .from("loans")
      .update({
        outstanding_balance: newOutstanding,
        status: newLoanStatus,
      })
      .eq("id", loan.id);

    const ref = parsed.data.reference || `PAY-${Date.now().toString().slice(-6)}`;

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
    revalidatePath("/dashboard/accounting");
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

/**
 * Rule: Client can opt for staff to use their 10% held deposit to pay off loan
 * ONLY after completing the first 4 weekly repayments (paidWeeks >= 4).
 */
export async function applyHeldDepositToLoan(
  loanId: string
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

    if (!canRecordPayments(profile?.role)) {
      return { success: false, message: "Insufficient permissions." };
    }

    const { data: loan } = await supabase
      .from("loans")
      .select("*, clients(full_name, phone)")
      .eq("id", loanId)
      .single();

    if (!loan) return { success: false, message: "Loan not found." };
    if (loan.status !== "active") {
      return { success: false, message: "Deposit can only be applied to an active loan." };
    }
    if ((loan.deposit_status || "held") !== "held") {
      return {
        success: false,
        message: `Deposit has already been ${loan.deposit_status}.`,
      };
    }

    const { data: allSchedules } = await supabase
      .from("repayment_schedules")
      .select("*")
      .eq("loan_id", loan.id)
      .order("week_number", { ascending: true });

    const paidCount = (allSchedules || []).filter((s) => s.status === "paid").length;
    if (paidCount < MIN_WEEKS_FOR_DEPOSIT_USE) {
      return {
        success: false,
        message: `Held deposit can only be applied after the first ${MIN_WEEKS_FOR_DEPOSIT_USE} weekly repayments are completed (currently ${paidCount}/${MIN_WEEKS_FOR_DEPOSIT_USE} paid).`,
      };
    }

    const depositAmount = Number(loan.deposit_amount);
    const currentOutstanding = Number(loan.outstanding_balance);
    const appliedAmount = Math.min(depositAmount, currentOutstanding);
    const nowIso = new Date().toISOString();

    let remaining = appliedAmount;
    for (const sched of (allSchedules || []).filter((s) => s.status !== "paid")) {
      if (remaining <= 0) break;
      const due = Number(sched.amount_due);
      const alreadyPaid = Number(sched.amount_paid || 0);
      const needed = Math.max(0, roundMoney(due - alreadyPaid));
      if (needed <= 0) continue;

      const apply = Math.min(remaining, needed);
      const newPaid = roundMoney(alreadyPaid + apply);
      const newStatus = newPaid >= due ? "paid" : "partial";

      await supabase
        .from("repayment_schedules")
        .update({
          amount_paid: newPaid,
          status: newStatus,
          paid_at: newStatus === "paid" ? nowIso : sched.paid_at,
        })
        .eq("id", sched.id);

      remaining = roundMoney(remaining - apply);
    }

    const newOutstanding = Math.max(0, roundMoney(currentOutstanding - appliedAmount));
    const newLoanStatus = newOutstanding <= 0 ? "closed" : "active";

    await supabase
      .from("loans")
      .update({
        outstanding_balance: newOutstanding,
        status: newLoanStatus,
        deposit_status: "applied",
        deposit_settled_at: nowIso,
      })
      .eq("id", loan.id);

    await settleLoanDepositInSavings(
      loan.client_id,
      loan.id,
      appliedAmount,
      "collateral_applied",
      user.id
    );

    await supabase.from("transactions").insert({
      loan_id: loan.id,
      client_id: loan.client_id,
      type: "deposit_applied",
      amount: appliedAmount,
      payment_method: "deposit_offset",
      reference: `DEPOFF-${loan.id.slice(0, 8).toUpperCase()}`,
      notes: `Held 10% collateral applied to balance after ${paidCount} paid weeks`,
      recorded_by: user.id,
    });

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "held_deposit_applied",
      entity_type: "loan",
      entity_id: loan.id,
      details: { applied_amount: appliedAmount, paid_weeks: paidCount, new_outstanding: newOutstanding },
    });

    revalidatePath(`/dashboard/loans/${loan.id}`);
    revalidatePath("/dashboard/loans");
    revalidatePath("/dashboard/repayments");
    revalidatePath("/dashboard/accounting");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `Applied GHS ${appliedAmount.toFixed(2)} held deposit toward balance.`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to apply deposit",
    };
  }
}

export async function refundHeldDeposit(
  loanId: string,
  paymentMethod = "cash"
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

    if (!canDisburse(profile?.role)) {
      return { success: false, message: "Insufficient permissions to refund deposits." };
    }

    const { data: loan } = await supabase
      .from("loans")
      .select("*, clients(full_name, phone)")
      .eq("id", loanId)
      .single();

    if (!loan) return { success: false, message: "Loan not found." };
    if (loan.status !== "closed") {
      return {
        success: false,
        message: "Deposit can only be refunded after the loan is fully closed.",
      };
    }
    if ((loan.deposit_status || "held") !== "held") {
      return {
        success: false,
        message: `Deposit has already been ${loan.deposit_status}.`,
      };
    }

    const refundAmount = Number(loan.deposit_amount);
    const nowIso = new Date().toISOString();

    await supabase
      .from("loans")
      .update({
        deposit_status: "refunded",
        deposit_settled_at: nowIso,
      })
      .eq("id", loan.id);

    await settleLoanDepositInSavings(
      loan.client_id,
      loan.id,
      refundAmount,
      "collateral_release",
      user.id
    );

    const ref = `REF-${loan.id.slice(0, 8).toUpperCase()}`;
    await supabase.from("transactions").insert({
      loan_id: loan.id,
      client_id: loan.client_id,
      type: "refund",
      amount: refundAmount,
      payment_method: paymentMethod,
      reference: ref,
      notes: "10% collateral deposit refunded after full settlement",
      recorded_by: user.id,
    });

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "deposit_refunded",
      entity_type: "loan",
      entity_id: loan.id,
      details: { amount: refundAmount, payment_method: paymentMethod },
    });

    const clientInfo = loan.clients as { full_name?: string; phone?: string } | null;
    if (clientInfo?.phone) {
      try {
        await sendMicrocreditSms(clientInfo.phone, "transaction_alert", {
          name: clientInfo.full_name || "Customer",
          type: "deposit refund",
          amount: refundAmount,
          balance: 0,
          reference: ref,
        });
      } catch (smsErr) {
        console.warn("[SMS refund skipped]:", smsErr);
      }
    }

    revalidatePath(`/dashboard/loans/${loan.id}`);
    revalidatePath("/dashboard/loans");
    revalidatePath("/dashboard/accounting");
    revalidatePath("/dashboard/reports");
    return {
      success: true,
      message: `Deposit of GHS ${refundAmount.toFixed(2)} refunded to client.`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to refund deposit",
    };
  }
}

export async function sendRepaymentReminderSms(
  scheduleId: string,
  isOverdue: boolean
): Promise<{ success: boolean; message: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Authentication required." };

    const { data: sched } = await supabase
      .from("repayment_schedules")
      .select("*, loans(id, application_id, clients(full_name, phone))")
      .eq("id", scheduleId)
      .single();

    if (!sched) return { success: false, message: "Installment not found." };

    const loan = sched.loans as any;
    const client = loan?.clients;
    if (!client?.phone) {
      return { success: false, message: "Client has no phone number on file." };
    }

    const amountRemaining = Math.max(
      0,
      Number(sched.amount_due) - Number(sched.amount_paid || 0)
    );

    const recipients = [client.phone];
    if (isOverdue && loan?.application_id) {
      const { data: app } = await supabase
        .from("loan_applications")
        .select("guarantor_phone")
        .eq("id", loan.application_id)
        .single();
      if (app?.guarantor_phone) {
        recipients.push(app.guarantor_phone);
      }
    }

    await sendMicrocreditSms(
      recipients,
      isOverdue ? "repayment_overdue" : "repayment_reminder",
      {
        name: client.full_name || "Customer",
        amount: amountRemaining,
        due_date: sched.due_date,
      }
    );

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: isOverdue ? "overdue_sms_sent" : "reminder_sms_sent",
      entity_type: "repayment_schedule",
      entity_id: scheduleId,
      details: { recipients, amount: amountRemaining },
    });

    return {
      success: true,
      message: `SMS sent to ${recipients.join(", ")}.`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to send SMS reminder",
    };
  }
}

export async function saveLoanAppraisal(
  applicationId: string,
  appraisalNotes: string,
  riskFlag: string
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
      return { success: false, message: "Insufficient permissions." };
    }

    const { error } = await supabase
      .from("loan_applications")
      .update({
        appraisal_notes: appraisalNotes.trim() || null,
        risk_flag: riskFlag || "low",
        appraised_by: user.id,
      })
      .eq("id", applicationId);

    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "loan_appraisal_updated",
      entity_type: "loan_application",
      entity_id: applicationId,
      details: { risk_flag: riskFlag, appraisal_notes: appraisalNotes },
    });

    revalidatePath(`/dashboard/loans/${applicationId}`);
    return { success: true, message: "Credit appraisal saved." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to save appraisal",
    };
  }
}

export async function assessLatePenalty(
  loanId: string,
  scheduleId: string,
  penaltyAmount: number,
  notes?: string
): Promise<{ success: boolean; message: string }> {
  const fee = roundMoney(Number(penaltyAmount));
  if (!Number.isFinite(fee) || fee <= 0) {
    return { success: false, message: "Penalty amount must be greater than zero." };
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

    if (!canApproveLoans(profile?.role)) {
      return { success: false, message: "Insufficient permissions to assess penalties." };
    }

    const [{ data: loan }, { data: sched }] = await Promise.all([
      supabase
        .from("loans")
        .select("*, clients(full_name, phone)")
        .eq("id", loanId)
        .single(),
      supabase
        .from("repayment_schedules")
        .select("*")
        .eq("id", scheduleId)
        .single(),
    ]);

    if (!loan || !sched) {
      return { success: false, message: "Loan or installment not found." };
    }
    if (loan.status !== "active") {
      return { success: false, message: "Penalties apply only to active loans." };
    }

    const nextAmountDue = roundMoney(Number(sched.amount_due) + fee);
    const nextPenaltyFee = roundMoney(Number(sched.penalty_fee || 0) + fee);
    const nextBalance = roundMoney(Number(loan.outstanding_balance) + fee);
    const nextLoanPenalty = roundMoney(Number(loan.penalty_amount || 0) + fee);

    await Promise.all([
      supabase
        .from("repayment_schedules")
        .update({
          amount_due: nextAmountDue,
          penalty_fee: nextPenaltyFee,
          status: sched.status === "pending" ? "overdue" : sched.status,
        })
        .eq("id", sched.id),
      supabase
        .from("loans")
        .update({
          outstanding_balance: nextBalance,
          penalty_amount: nextLoanPenalty,
        })
        .eq("id", loan.id),
    ]);

    const ref = `PEN-${loan.id.slice(0, 6).toUpperCase()}-W${sched.week_number}`;
    await supabase.from("transactions").insert({
      loan_id: loan.id,
      client_id: loan.client_id,
      type: "penalty",
      amount: fee,
      payment_method: "adjustment",
      reference: ref,
      notes:
        notes?.trim() ||
        `Late payment penalty assessed on Week ${sched.week_number}`,
      recorded_by: user.id,
    });

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "late_penalty_assessed",
      entity_type: "loan",
      entity_id: loan.id,
      details: { schedule_id: sched.id, week: sched.week_number, fee, notes },
    });

    revalidatePath(`/dashboard/loans/${loan.id}`);
    revalidatePath("/dashboard/accounting");
    revalidatePath("/dashboard/reports");
    return {
      success: true,
      message: `Late penalty of GHS ${fee.toFixed(2)} added to Week ${sched.week_number}.`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to assess penalty",
    };
  }
}

export async function earlySettleLoan(
  loanId: string,
  discountAmount: number,
  paymentMethod: string,
  reference?: string
): Promise<{ success: boolean; message: string }> {
  const discount = Math.max(0, roundMoney(Number(discountAmount || 0)));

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

    const { data: loan } = await supabase
      .from("loans")
      .select("*, clients(full_name, phone)")
      .eq("id", loanId)
      .single();

    if (!loan) return { success: false, message: "Loan not found." };
    if (loan.status !== "active") {
      return { success: false, message: "Only active loans can be settled early." };
    }

    const currentBalance = Number(loan.outstanding_balance);
    if (discount > Number(loan.interest_amount)) {
      return {
        success: false,
        message: "Early settlement discount cannot exceed total interest.",
      };
    }

    const cashDue = Math.max(0, roundMoney(currentBalance - discount));
    const nowIso = new Date().toISOString();
    const ref =
      reference?.trim() || `EARLY-${loan.id.slice(0, 8).toUpperCase()}`;

    await supabase
      .from("loans")
      .update({
        outstanding_balance: 0,
        early_settlement_discount: roundMoney(
          Number(loan.early_settlement_discount || 0) + discount
        ),
        closed_reason: "early_settlement",
        status: "closed",
      })
      .eq("id", loan.id);

    const { data: openSchedules } = await supabase
      .from("repayment_schedules")
      .select("*")
      .eq("loan_id", loan.id)
      .neq("status", "paid");

    for (const s of openSchedules || []) {
      await supabase
        .from("repayment_schedules")
        .update({
          amount_paid: Number(s.amount_due),
          status: "paid",
          paid_at: nowIso,
        })
        .eq("id", s.id);
    }

    await supabase.from("transactions").insert({
      loan_id: loan.id,
      client_id: loan.client_id,
      type: "repayment",
      amount: cashDue,
      payment_method: paymentMethod || "cash",
      reference: ref,
      notes:
        discount > 0
          ? `Early settlement (interest waiver: GHS ${discount.toFixed(2)})`
          : "Early full loan settlement",
      recorded_by: user.id,
    });

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "loan_early_settled",
      entity_type: "loan",
      entity_id: loan.id,
      details: { cash_paid: cashDue, discount_waived: discount },
    });

    const clientInfo = loan.clients as { full_name?: string; phone?: string } | null;
    if (clientInfo?.phone) {
      try {
        await sendMicrocreditSms(
          clientInfo.phone,
          "loan_closed",
          {
            name: clientInfo.full_name || "Customer",
            amount: cashDue,
            deposit_amount: Number(loan.deposit_amount),
          },
          user.id
        );
      } catch {
        // SMS optional
      }
    }

    revalidatePath(`/dashboard/loans/${loan.id}`);
    revalidatePath("/dashboard/loans");
    revalidatePath("/dashboard/repayments");
    revalidatePath("/dashboard/accounting");
    return {
      success: true,
      message: `Loan settled early. Collected GHS ${cashDue.toFixed(2)}${
        discount > 0 ? ` (waived GHS ${discount.toFixed(2)})` : ""
      }.`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to settle loan early",
    };
  }
}

export async function writeOffLoan(
  loanId: string,
  reason: string
): Promise<{ success: boolean; message: string }> {
  if (!reason.trim()) {
    return { success: false, message: "Please provide a write-off reason." };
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

    if (!isAdminOrManager(profile?.role)) {
      return {
        success: false,
        message: "Only Super Admins and Branch Managers can write off loans.",
      };
    }

    const { data: loan } = await supabase
      .from("loans")
      .select("*")
      .eq("id", loanId)
      .single();

    if (!loan) return { success: false, message: "Loan not found." };
    if (loan.status !== "active") {
      return { success: false, message: "Only active loans can be written off." };
    }

    await supabase
      .from("loans")
      .update({
        status: "written_off",
        closed_reason: `written_off: ${reason.trim()}`,
      })
      .eq("id", loan.id);

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "loan_written_off",
      entity_type: "loan",
      entity_id: loan.id,
      details: {
        outstanding_written_off: Number(loan.outstanding_balance),
        reason: reason.trim(),
      },
    });

    revalidatePath(`/dashboard/loans/${loan.id}`);
    revalidatePath("/dashboard/loans");
    revalidatePath("/dashboard/reports");
    return { success: true, message: "Loan marked as Written Off." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to write off loan",
    };
  }
}

export async function restructureLoan(
  loanId: string,
  extraWeeks: number,
  reason: string
): Promise<{ success: boolean; message: string }> {
  const weeks = Math.floor(Number(extraWeeks));
  if (!Number.isFinite(weeks) || weeks < 1 || weeks > 24) {
    return { success: false, message: "Additional weeks must be between 1 and 24." };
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

    if (!isAdminOrManager(profile?.role)) {
      return {
        success: false,
        message: "Only Super Admins and Branch Managers can restructure loans.",
      };
    }

    const { data: loan } = await supabase
      .from("loans")
      .select("*")
      .eq("id", loanId)
      .single();

    if (!loan || loan.status !== "active") {
      return { success: false, message: "Only active loans can be restructured." };
    }

    const { data: unpaidSchedules } = await supabase
      .from("repayment_schedules")
      .select("*")
      .eq("loan_id", loan.id)
      .neq("status", "paid")
      .order("week_number", { ascending: true });

    if (!unpaidSchedules || unpaidSchedules.length === 0) {
      return { success: false, message: "No unpaid installments left to restructure." };
    }

    const totalUnpaid = roundMoney(
      unpaidSchedules.reduce(
        (sum, s) => sum + Math.max(0, Number(s.amount_due) - Number(s.amount_paid || 0)),
        0
      )
    );

    const newInstallmentCount = unpaidSchedules.length + weeks;
    const newWeekly = roundMoney(totalUnpaid / newInstallmentCount);
    const maxWeekNum = unpaidSchedules[unpaidSchedules.length - 1].week_number;

    // Delete unpaid rows and replace with rescheduled weekly installments starting +7 days from today
    await supabase
      .from("repayment_schedules")
      .delete()
      .eq("loan_id", loan.id)
      .neq("status", "paid");

    const startWeek = unpaidSchedules[0].week_number;
    const today = new Date();
    const newRows = [];
    let allocated = 0;

    for (let i = 0; i < newInstallmentCount; i++) {
      const due = new Date(today);
      due.setDate(today.getDate() + (i + 1) * 7);
      const isLast = i === newInstallmentCount - 1;
      const amt = isLast ? roundMoney(totalUnpaid - allocated) : newWeekly;
      allocated = roundMoney(allocated + amt);

      newRows.push({
        loan_id: loan.id,
        week_number: startWeek + i,
        due_date: due.toISOString().split("T")[0],
        amount_due: amt,
        amount_paid: 0,
        status: "pending",
      });
    }

    await supabase.from("repayment_schedules").insert(newRows);
    await supabase
      .from("loans")
      .update({
        weekly_installment: newWeekly,
        restructured_at: new Date().toISOString(),
        restructure_notes: reason.trim() || "Borrower hardship reschedule",
      })
      .eq("id", loan.id);

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "loan_restructured",
      entity_type: "loan",
      entity_id: loan.id,
      details: {
        previous_last_week: maxWeekNum,
        new_installments: newInstallmentCount,
        new_weekly_installment: newWeekly,
        reason: reason.trim() || "Borrower hardship reschedule",
      },
    });

    revalidatePath(`/dashboard/loans/${loan.id}`);
    return {
      success: true,
      message: `Loan restructured across ${newInstallmentCount} weekly installments (${newWeekly.toFixed(
        2
      )}/wk).`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to restructure loan",
    };
  }
}
