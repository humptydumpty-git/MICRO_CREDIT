"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { staffUserSchema } from "@/lib/validations/microcredit";
import { canManageUsers } from "@/lib/utils/roles";
import { sendMicrocreditSms } from "@/lib/sms";

export async function getStaffProfiles() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .neq("role", "client")
      .order("created_at", { ascending: false });

    if (error) return { data: [], error: error.message };
    return { data: data || [], error: null };
  } catch (err) {
    return {
      data: [],
      error: err instanceof Error ? err.message : "Unable to load staff",
    };
  }
}

export async function createStaffUser(formData: FormData): Promise<{
  success: boolean;
  message: string;
}> {
  const parsed = staffUserSchema.safeParse({
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    role: formData.get("role"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Invalid staff user input",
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

    if (!canManageUsers(profile?.role)) {
      return {
        success: false,
        message: "Only Super Admins and Branch Managers can add users.",
      };
    }

    const { data: newUserId, error } = await supabase.rpc("mc_create_staff_user", {
      p_email: parsed.data.email,
      p_full_name: parsed.data.full_name,
      p_phone: parsed.data.phone,
      p_role: parsed.data.role,
      p_password: parsed.data.password,
    });

    if (error) {
      return { success: false, message: error.message };
    }

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "staff_user_created",
      entity_type: "profile",
      entity_id: newUserId ? String(newUserId) : null,
      details: {
        email: parsed.data.email,
        full_name: parsed.data.full_name,
        role: parsed.data.role,
      },
    });

    if (parsed.data.phone) {
      try {
        await sendMicrocreditSms(parsed.data.phone, "staff_added", {
          name: parsed.data.full_name,
          role: parsed.data.role.replace("_", " "),
        });
      } catch {
        // SMS optional
      }
    }

    revalidatePath("/dashboard/admin");
    return {
      success: true,
      message: `Created ${parsed.data.role.replace("_", " ")} account for ${parsed.data.full_name}. They will be required to change their password on first login.`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to create user",
    };
  }
}

export async function reassignClientOfficer(
  clientId: string,
  officerId: string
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
      return { success: false, message: "Only Admins/Managers can reassign clients." };
    }

    const { error } = await supabase
      .from("clients")
      .update({ assigned_officer_id: officerId })
      .eq("id", clientId);

    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "client_reassigned",
      entity_type: "client",
      entity_id: clientId,
      details: { assigned_officer_id: officerId },
    });

    revalidatePath(`/dashboard/clients/${clientId}`);
    revalidatePath("/dashboard/clients");
    return { success: true, message: "Client assigned staff updated." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to reassign client",
    };
  }
}

export async function updateUserRole(
  userId: string,
  role: string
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
      .update({ role })
      .eq("id", userId);

    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "user_role_updated",
      entity_type: "profile",
      entity_id: userId,
      details: { role },
    });

    revalidatePath("/dashboard/admin");
    return { success: true, message: "Role updated." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to update role",
    };
  }
}

export async function resetStaffPassword(
  userId: string,
  tempPassword: string
): Promise<{ success: boolean; message: string }> {
  if (!tempPassword || tempPassword.length < 6) {
    return {
      success: false,
      message: "Temporary password must be at least 6 characters.",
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

    if (!canManageUsers(profile?.role)) {
      return {
        success: false,
        message: "Only Admin or Super Admin can reset passwords.",
      };
    }

    const { error } = await supabase.rpc("mc_reset_staff_password", {
      p_user_id: userId,
      p_temp_password: tempPassword,
    });

    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "staff_password_reset_forced",
      entity_type: "profile",
      entity_id: userId,
    });

    revalidatePath("/dashboard/admin");
    return {
      success: true,
      message:
        "Temporary password set. User will be forced to set a new password on next login.",
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to reset password",
    };
  }
}

export async function toggleUserSuspension(
  userId: string,
  suspend: boolean,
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

    if (!canManageUsers(profile?.role)) {
      return {
        success: false,
        message: "Only Admin or Super Admin can suspend or activate accounts.",
      };
    }

    const { error } = await supabase.rpc("mc_toggle_user_suspension", {
      p_user_id: userId,
      p_suspend: suspend,
      p_reason: reason?.trim() || null,
    });

    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: suspend ? "user_suspended" : "user_activated",
      entity_type: "profile",
      entity_id: userId,
      details: { reason: reason || null },
    });

    revalidatePath("/dashboard/admin");
    return {
      success: true,
      message: suspend
        ? "Account suspended immediately."
        : "Account reactivated.",
    };
  } catch (err) {
    return {
      success: false,
      message:
        err instanceof Error ? err.message : "Failed to update account status",
    };
  }
}

export async function removeUserAccount(
  userId: string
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
      return {
        success: false,
        message: "Only Admin or Super Admin can remove user accounts.",
      };
    }

    const { error } = await supabase.rpc("mc_remove_user", {
      p_user_id: userId,
    });

    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "user_removed",
      entity_type: "profile",
      entity_id: userId,
    });

    revalidatePath("/dashboard/admin");
    return { success: true, message: "User account removed." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to remove user",
    };
  }
}
