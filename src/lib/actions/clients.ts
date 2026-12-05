"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { clientKycSchema } from "@/lib/validations/microcredit";
import { canManageClients } from "@/lib/utils/roles";
import type { ClientRecord, KycStatus } from "@/types/database";

export async function getClients(): Promise<{
  data: ClientRecord[] | null;
  error: string | null;
}> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("clients")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return { data: null, error: error.message };
    }
    return { data: (data as ClientRecord[]) || [], error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "Unable to load clients",
    };
  }
}

export async function createClientRecord(formData: FormData): Promise<{
  success: boolean;
  message: string;
  clientId?: string;
}> {
  const parsed = clientKycSchema.safeParse({
    full_name: formData.get("full_name"),
    phone: formData.get("phone"),
    email: formData.get("email") || "",
    national_id: formData.get("national_id"),
    address: formData.get("address"),
    occupation: formData.get("occupation"),
    monthly_income: formData.get("monthly_income") || 0,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Invalid client data",
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, message: "You must be signed in." };
    }

    const { data: inserted, error } = await supabase
      .from("clients")
      .insert({
        full_name: parsed.data.full_name,
        phone: parsed.data.phone,
        email: parsed.data.email || null,
        national_id: parsed.data.national_id,
        address: parsed.data.address,
        occupation: parsed.data.occupation,
        monthly_income: parsed.data.monthly_income,
        kyc_status: "pending",
        created_by: user.id,
      })
      .select("id")
      .single();

    if (error || !inserted) {
      return { success: false, message: error?.message || "Failed to register client" };
    }

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "client_registered",
      entity_type: "client",
      entity_id: inserted.id,
      details: { full_name: parsed.data.full_name, national_id: parsed.data.national_id },
    });

    revalidatePath("/dashboard/clients");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: "Client registered successfully.",
      clientId: inserted.id,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to register client",
    };
  }
}

export async function updateClientKycStatus(
  clientId: string,
  kycStatus: KycStatus
): Promise<{ success: boolean; message: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, message: "Authentication required." };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!canManageClients(profile?.role)) {
      return { success: false, message: "Insufficient permissions to update KYC status." };
    }

    const { error } = await supabase
      .from("clients")
      .update({ kyc_status: kycStatus })
      .eq("id", clientId);

    if (error) {
      return { success: false, message: error.message };
    }

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "kyc_status_updated",
      entity_type: "client",
      entity_id: clientId,
      details: { kyc_status: kycStatus },
    });

    revalidatePath(`/dashboard/clients/${clientId}`);
    revalidatePath("/dashboard/clients");

    return { success: true, message: `KYC status updated to ${kycStatus.replace("_", " ")}.` };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to update KYC status",
    };
  }
}
