"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { canManageUsers, canViewReports } from "@/lib/utils/roles";

export async function recordBranchExpense(formData: FormData): Promise<{
  success: boolean;
  message: string;
}> {
  const category = String(formData.get("category") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const amount = Math.round(Number(formData.get("amount") || 0) * 100) / 100;
  const paymentMethod = String(formData.get("payment_method") || "cash");
  const receiptRef = String(formData.get("receipt_ref") || "").trim() || null;
  const expenseDate =
    String(formData.get("expense_date") || "").trim() ||
    new Date().toISOString().split("T")[0];
  const branchId = String(formData.get("branch_id") || "").trim() || null;

  if (!category || !description || !Number.isFinite(amount) || amount <= 0) {
    return {
      success: false,
      message: "Category, description, and a positive amount are required.",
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
      .select("role, branch_id")
      .eq("id", user.id)
      .single();

    if (!canViewReports(profile?.role)) {
      return {
        success: false,
        message: "Only managers/admins can record branch expenses.",
      };
    }

    const { error } = await supabase.from("mc_branch_expenses").insert({
      branch_id: branchId || profile?.branch_id || null,
      category,
      description,
      amount,
      payment_method: paymentMethod,
      receipt_ref: receiptRef,
      expense_date: expenseDate,
      recorded_by: user.id,
      approved_by: user.id,
      status: "approved",
    });

    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "branch_expense_recorded",
      entity_type: "mc_branch_expense",
      details: { category, amount, expense_date: expenseDate },
    });

    revalidatePath("/dashboard/accounting");
    return {
      success: true,
      message: `Expense of GHS ${amount.toFixed(2)} (${category}) recorded.`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to record expense",
    };
  }
}

export async function updateSystemGovernanceSettings(
  formData: FormData
): Promise<{ success: boolean; message: string }> {
  const makerCheckerEnabled = formData.get("maker_checker_enabled") === "on";
  const branchManagerLimit = Math.max(
    500,
    Number(formData.get("branch_manager_approval_limit") || 5000)
  );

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

    if (!canManageUsers(profile?.role)) {
      return {
        success: false,
        message: "Only Admin or Super Admin can update governance rules.",
      };
    }

    const { error } = await supabase
      .from("mc_system_settings")
      .upsert({
        id: 1,
        maker_checker_enabled: makerCheckerEnabled,
        branch_manager_approval_limit: branchManagerLimit,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      });

    if (error) return { success: false, message: error.message };

    revalidatePath("/dashboard/admin");
    return {
      success: true,
      message: "Maker-Checker & Approval Tier limits saved.",
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to save settings",
    };
  }
}
