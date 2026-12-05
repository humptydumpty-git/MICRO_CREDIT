"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { clientKycSchema } from "@/lib/validations/microcredit";
import { canManageClients, isAdminOrManager } from "@/lib/utils/roles";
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

export async function searchClients(query: string): Promise<ClientRecord[]> {
  const q = query.trim();
  if (!q) return [];

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("clients")
      .select("id, full_name, phone, national_id, kyc_status, photo_path")
      .or(`full_name.ilike.%${q}%,phone.ilike.%${q}%,national_id.ilike.%${q}%`)
      .order("full_name", { ascending: true })
      .limit(8);

    return (data as ClientRecord[]) || [];
  } catch {
    return [];
  }
}

/**
 * Returns only clients eligible to apply for a new loan:
 * 1. No active loan (status = 'active') and no open loan application (draft/submitted/under_review/approved)
 * 2. Not currently acting as a guarantor on an active/pending loan whose borrower hasn't closed their loan
 */
export async function getEligibleClientsForLoan(): Promise<{
  clients: ClientRecord[];
  excludedReasons: Record<string, string>;
}> {
  try {
    const supabase = await createClient();
    const [{ data: clients }, { data: openApps }, { data: activeLoans }] =
      await Promise.all([
        supabase.from("clients").select("*").order("full_name", { ascending: true }),
        supabase
          .from("loan_applications")
          .select("id, client_id, status, guarantor_phone, guarantor_national_id, guarantor_name")
          .in("status", ["draft", "submitted", "under_review", "approved"]),
        supabase
          .from("loans")
          .select("id, client_id, application_id, status")
          .eq("status", "active"),
      ]);

    const excludedReasons: Record<string, string> = {};

    const activeLoanAppIds = new Set(
      (activeLoans || []).map((l) => l.application_id).filter(Boolean)
    );

    // Fetch guarantor details for active loans whose applications were disbursed
    let activeGuarantorApps: Array<{
      guarantor_phone: string | null;
      guarantor_national_id: string | null;
    }> = [];
    if (activeLoanAppIds.size > 0) {
      const { data: gApps } = await supabase
        .from("loan_applications")
        .select("guarantor_phone, guarantor_national_id")
        .in("id", Array.from(activeLoanAppIds));
      activeGuarantorApps = gApps || [];
    }

    const busyClientIds = new Set<string>();
    for (const app of openApps || []) {
      busyClientIds.add(app.client_id);
      excludedReasons[app.client_id] = "Already has an open loan application";
    }
    for (const loan of activeLoans || []) {
      busyClientIds.add(loan.client_id);
      excludedReasons[loan.client_id] = "Already has an active loan";
    }

    const busyGuarantorPhones = new Set<string>();
    const busyGuarantorIds = new Set<string>();
    for (const g of [...(openApps || []), ...activeGuarantorApps]) {
      if (g.guarantor_phone) busyGuarantorPhones.add(g.guarantor_phone.trim());
      if (g.guarantor_national_id)
        busyGuarantorIds.add(g.guarantor_national_id.trim());
    }

    const eligible = ((clients as ClientRecord[]) || []).filter((c) => {
      if (busyClientIds.has(c.id)) return false;
      if (c.phone && busyGuarantorPhones.has(c.phone.trim())) {
        excludedReasons[c.id] = "Currently guaranteeing an unpaid/pending loan";
        return false;
      }
      if (c.national_id && busyGuarantorIds.has(c.national_id.trim())) {
        excludedReasons[c.id] = "Currently guaranteeing an unpaid/pending loan";
        return false;
      }
      return true;
    });

    return { clients: eligible, excludedReasons };
  } catch {
    return { clients: [], excludedReasons: {} };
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
    form_fee: formData.get("form_fee") || 0,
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

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!canManageClients(profile?.role)) {
      return { success: false, message: "You do not have permission to register clients." };
    }

    // Check uniqueness for full_name, phone, and national_id
    const [{ data: dupName }, { data: dupPhone }, { data: dupId }] =
      await Promise.all([
        supabase
          .from("clients")
          .select("id")
          .ilike("full_name", parsed.data.full_name)
          .limit(1),
        supabase
          .from("clients")
          .select("id")
          .eq("phone", parsed.data.phone)
          .limit(1),
        supabase
          .from("clients")
          .select("id")
          .eq("national_id", parsed.data.national_id)
          .limit(1),
      ]);

    if (dupName && dupName.length > 0) {
      return {
        success: false,
        message:
          "A client with this exact name already exists. Please add another name (e.g. a middle name).",
      };
    }

    if (dupPhone && dupPhone.length > 0) {
      return {
        success: false,
        message: "This mobile number is already registered to another client.",
      };
    }

    if (dupId && dupId.length > 0) {
      return {
        success: false,
        message: "This Ghana Card / ID number is already registered to another client.",
      };
    }

    const requestedOfficerId = String(formData.get("assigned_officer_id") || "").trim();
    const assignedOfficerId =
      isAdminOrManager(profile?.role) && requestedOfficerId
        ? requestedOfficerId
        : user.id;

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
        form_fee: parsed.data.form_fee,
        kyc_status: "pending",
        assigned_officer_id: assignedOfficerId,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (error || !inserted) {
      return { success: false, message: error?.message || "Failed to register client" };
    }

    if (parsed.data.form_fee > 0) {
      await supabase.from("transactions").insert({
        client_id: inserted.id,
        type: "form_fee",
        amount: parsed.data.form_fee,
        payment_method: "cash",
        reference: `FORM-${inserted.id.slice(0, 8).toUpperCase()}`,
        notes: "Client registration / loan form fee",
        recorded_by: user.id,
      });
    }

    // Automatically provision Client Portal login (Full Name + Ghana Card digits)
    await supabase.rpc("mc_provision_client_portal", { p_client_id: inserted.id });

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "client_registered",
      entity_type: "client",
      entity_id: inserted.id,
      details: {
        full_name: parsed.data.full_name,
        national_id: parsed.data.national_id,
        assigned_officer_id: assignedOfficerId,
      },
    });

    revalidatePath("/dashboard/clients");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/accounting");

    return {
      success: true,
      message: "Client registered and portal access provisioned.",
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
  kycStatus: KycStatus,
  kycNotes?: string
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

    const updatePayload: { kyc_status: KycStatus; kyc_notes?: string } = {
      kyc_status: kycStatus,
    };
    if (kycNotes !== undefined) {
      updatePayload.kyc_notes = kycNotes.trim();
    }

    const { error } = await supabase
      .from("clients")
      .update(updatePayload)
      .eq("id", clientId);

    if (error) {
      return { success: false, message: error.message };
    }

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "kyc_status_updated",
      entity_type: "client",
      entity_id: clientId,
      details: { kyc_status: kycStatus, kyc_notes: kycNotes || null },
    });

    revalidatePath(`/dashboard/clients/${clientId}`);
    revalidatePath("/dashboard/clients");
    revalidatePath("/dashboard");

    return { success: true, message: `KYC status updated to ${kycStatus.replace("_", " ")}.` };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to update KYC status",
    };
  }
}
