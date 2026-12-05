"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isAdminOrManager } from "@/lib/utils/roles";

export async function syncCollateralOnDisbursement(params: {
  loanId: string;
  applicationId: string | null;
  clientId: string;
  collateralType: "cash" | "asset";
  cashAmount: number;
  description: string | null;
  intakeBy: string;
}): Promise<void> {
  const supabase = await createClient();
  await supabase.from("mc_collateral_register").upsert(
    {
      loan_id: params.loanId,
      application_id: params.applicationId,
      client_id: params.clientId,
      collateral_type: params.collateralType,
      cash_amount: params.cashAmount || 0,
      description: params.description || null,
      estimated_value: params.cashAmount || 0,
      custody_status: "held_in_vault",
      intake_by: params.intakeBy,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "loan_id" }
  );
}

export async function updateCollateralCustody(
  formData: FormData
): Promise<{ success: boolean; message: string }> {
  const id = String(formData.get("id") || "").trim();
  const custodyStatus = String(formData.get("custody_status") || "held_in_vault") as
    | "pending_intake"
    | "held_in_vault"
    | "released"
    | "seized";
  const serialOrRef = String(formData.get("serial_or_ref") || "").trim() || null;
  const estimatedValue = Math.max(0, Number(formData.get("estimated_value") || 0));
  const custodianNotes = String(formData.get("custodian_notes") || "").trim() || null;

  if (!id) return { success: false, message: "Collateral record ID missing." };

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
        message: "Only Branch Managers, Admins, or Super Admins can update collateral custody.",
      };
    }

    const updatePayload: Record<string, unknown> = {
      custody_status: custodyStatus,
      serial_or_ref: serialOrRef,
      estimated_value: estimatedValue,
      custodian_notes: custodianNotes,
      updated_at: new Date().toISOString(),
    };

    if (custodyStatus === "released") {
      updatePayload.released_by = user.id;
      updatePayload.released_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from("mc_collateral_register")
      .update(updatePayload)
      .eq("id", id);

    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "collateral_custody_updated",
      entity_type: "mc_collateral_register",
      entity_id: id,
      details: { custody_status: custodyStatus, estimated_value: estimatedValue },
    });

    revalidatePath("/dashboard/collateral");
    return {
      success: true,
      message: `Collateral custody status updated to "${custodyStatus.replace(/_/g, " ")}".`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to update collateral",
    };
  }
}
