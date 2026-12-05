"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { canManageUsers } from "@/lib/utils/roles";
import { sendMicrocreditSms } from "@/lib/sms";

export async function recordStaffSalary(formData: FormData): Promise<{
  success: boolean;
  message: string;
}> {
  const staffId = String(formData.get("staff_id") || "").trim();
  const payPeriod = String(formData.get("pay_period") || "").trim();
  const basicSalary = Number(formData.get("basic_salary") || 0);
  const allowance = Number(formData.get("allowance") || 0);
  const deductions = Number(formData.get("deductions") || 0);
  const paymentMethod = String(formData.get("payment_method") || "bank_transfer").trim();
  const referenceNo = String(formData.get("reference_no") || "").trim();
  const notes = String(formData.get("notes") || "").trim();

  if (!staffId || !payPeriod || basicSalary <= 0) {
    return {
      success: false,
      message: "Staff member, pay period, and positive basic salary are required.",
    };
  }

  const netPay = Math.max(0, Number((basicSalary + allowance - deductions).toFixed(2)));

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
        message: "Only Super Admins and Branch Managers can process staff payroll.",
      };
    }

    const { data: staff } = await supabase
      .from("profiles")
      .select("id, full_name, phone, branch_id")
      .eq("id", staffId)
      .single();

    if (!staff) {
      return { success: false, message: "Staff member not found." };
    }

    const ref =
      referenceNo || `SAL-${payPeriod.replace(/[^A-Z0-9]/gi, "")}-${staffId.slice(0, 4).toUpperCase()}`;

    const { data: inserted, error } = await supabase
      .from("staff_salaries")
      .insert({
        staff_id: staff.id,
        branch_id: staff.branch_id || null,
        pay_period: payPeriod,
        basic_salary: basicSalary,
        allowance,
        deductions,
        net_pay: netPay,
        payment_method: paymentMethod,
        reference_no: ref,
        notes: notes || null,
        paid_by: user.id,
      })
      .select("id")
      .single();

    if (error || !inserted) {
      return { success: false, message: error?.message || "Failed to record salary" };
    }

    await supabase.from("transactions").insert({
      type: "salary",
      amount: netPay,
      payment_method: paymentMethod,
      reference: ref,
      notes: `Staff salary (${payPeriod}) — ${staff.full_name || "Staff"}`,
      recorded_by: user.id,
    });

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "staff_salary_paid",
      entity_type: "staff_salary",
      entity_id: inserted.id,
      details: {
        staff_id: staff.id,
        staff_name: staff.full_name,
        pay_period: payPeriod,
        net_pay: netPay,
      },
    });

    if (staff.phone) {
      try {
        await sendMicrocreditSms(
          staff.phone,
          "salary_paid",
          {
            name: staff.full_name || "Staff",
            amount: netPay,
            period: payPeriod,
            reference: ref,
          },
          user.id
        );
      } catch {
        // SMS optional
      }
    }

    revalidatePath("/dashboard/payroll");
    revalidatePath("/dashboard/accounting");
    revalidatePath("/dashboard/reports");
    return {
      success: true,
      message: `Salary of GHS ${netPay.toFixed(2)} paid to ${staff.full_name || "staff"} (${payPeriod}).`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to record staff salary",
    };
  }
}
