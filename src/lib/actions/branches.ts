"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { canManageUsers } from "@/lib/utils/roles";

export async function getBranches() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("branches")
      .select("*, manager:profiles!branches_manager_id_fkey(full_name, email)")
      .order("created_at", { ascending: true });

    if (error) return { data: [], error: error.message };
    return { data: data || [], error: null };
  } catch (err) {
    return {
      data: [],
      error: err instanceof Error ? err.message : "Failed to load branches",
    };
  }
}

export async function createBranch(formData: FormData): Promise<{
  success: boolean;
  message: string;
}> {
  const name = String(formData.get("name") || "").trim();
  const code = String(formData.get("code") || "").trim().toUpperCase();
  const location = String(formData.get("location") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const managerId = String(formData.get("manager_id") || "").trim() || null;

  if (!name || !code) {
    return { success: false, message: "Branch name and code are required." };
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

    if (!canManageUsers(profile?.role)) {
      return {
        success: false,
        message: "Only Super Admins and Branch Managers can create branches.",
      };
    }

    const { data: inserted, error } = await supabase
      .from("branches")
      .insert({
        name,
        code,
        location: location || null,
        phone: phone || null,
        manager_id: managerId,
      })
      .select("id")
      .single();

    if (error || !inserted) {
      return { success: false, message: error?.message || "Failed to create branch" };
    }

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "branch_created",
      entity_type: "branch",
      entity_id: inserted.id,
      details: { name, code, location },
    });

    revalidatePath("/dashboard/admin");
    return { success: true, message: `Branch ${name} (${code}) created.` };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to create branch",
    };
  }
}

export async function assignUserBranch(
  userId: string,
  branchId: string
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

    if (!canManageUsers(profile?.role)) {
      return { success: false, message: "Insufficient permissions." };
    }

    const { error } = await supabase
      .from("profiles")
      .update({ branch_id: branchId || null })
      .eq("id", userId);

    if (error) return { success: false, message: error.message };

    revalidatePath("/dashboard/admin");
    return { success: true, message: "Staff branch updated." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to update branch",
    };
  }
}
