"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export interface AuthResult {
  success: boolean;
  message: string;
}

function normalizeGhanaCardForPortal(raw: string): string {
  const stripped = raw.trim().toUpperCase().replace(/^GHA-?/i, "");
  const digits = stripped.replace(/[^0-9]/g, "");
  if (digits.length === 10) {
    return `GHA-${digits.slice(0, 9)}-${digits.slice(9, 10)}`;
  }
  return raw.trim().toUpperCase();
}

export async function getCurrentUser(): Promise<{
  user: { id: string; email?: string };
  profile: Profile | null;
} | null> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    return {
      user: { id: user.id, email: user.email },
      profile: (profile as Profile | null) ?? {
        id: user.id,
        email: user.email ?? null,
        full_name:
          (user.user_metadata?.full_name as string | undefined) ??
          user.email ??
          null,
        role: (user.user_metadata?.role as string | undefined) ?? "loan_officer",
        phone: (user.user_metadata?.phone as string | undefined) ?? null,
        is_active: true,
        must_change_password: false,
        created_at: new Date().toISOString(),
      },
    };
  } catch {
    return null;
  }
}

export async function signIn(
  _prevState: AuthResult,
  formData: FormData
): Promise<AuthResult> {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");

  if (!email || !password) {
    return { success: false, message: "Email and password are required." };
  }

  let mustChangePassword = false;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return { success: false, message: error.message };
    }

    if (data.user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("is_active, must_change_password")
        .eq("id", data.user.id)
        .single();

      if (profile && profile.is_active === false) {
        await supabase.auth.signOut();
        return {
          success: false,
          message:
            "Your account has been suspended. Please contact an Admin or Super Admin.",
        };
      }

      mustChangePassword = Boolean(profile?.must_change_password);

      await supabase.from("audit_logs").insert({
        user_id: data.user.id,
        action: "staff_login",
        entity_type: "auth",
        entity_id: data.user.id,
        details: { email },
      });
    }
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to sign in.",
    };
  }

  if (mustChangePassword) {
    redirect("/dashboard/change-password?forced=1");
  }

  redirect("/dashboard");
}

export async function clientPortalSignIn(
  _prevState: AuthResult,
  formData: FormData
): Promise<AuthResult> {
  const fullName = String(formData.get("full_name") || "").trim();
  const rawNationalId = String(formData.get("national_id") || "").trim();
  const canonicalId = normalizeGhanaCardForPortal(rawNationalId);

  if (fullName.split(/\s+/).filter(Boolean).length < 2) {
    return {
      success: false,
      message: "Please enter your full name (at least two names).",
    };
  }

  if (!/^GHA-[0-9]{9}-[0-9]$/.test(canonicalId)) {
    return {
      success: false,
      message: "Enter your 10 Ghana Card digits (formatted as GHA-000000000-0).",
    };
  }

  try {
    const supabase = await createClient();
    const { data: lookup, error: rpcError } = await supabase.rpc(
      "mc_lookup_client_login",
      {
        p_full_name: fullName,
        p_national_id: canonicalId,
      }
    );

    if (rpcError || !lookup) {
      return {
        success: false,
        message: "Unable to verify client portal credentials.",
      };
    }

    const res = lookup as { status?: string; email?: string };

    if (res.status === "not_found") {
      return {
        success: false,
        message:
          "No matching client found with that Full Name and Ghana Card number.",
      };
    }

    if (res.status === "not_disbursed") {
      return {
        success: false,
        message:
          "Your Client Portal becomes active only after your loan has been approved and disbursed.",
      };
    }

    if (res.status === "suspended") {
      return {
        success: false,
        message: "Your client account has been suspended. Contact Hump Credit.",
      };
    }

    if (res.status !== "ok" || !res.email) {
      return {
        success: false,
        message: "Client Portal login is not active for this profile.",
      };
    }

    const { data: signInData, error: signInError } =
      await supabase.auth.signInWithPassword({
        email: String(res.email),
        password: canonicalId,
      });

    if (signInError) {
      return {
        success: false,
        message: "Invalid credentials. Confirm your Full Name and Ghana Card.",
      };
    }

    if (signInData.user) {
      await supabase.from("audit_logs").insert({
        user_id: signInData.user.id,
        action: "client_portal_login",
        entity_type: "auth",
        entity_id: signInData.user.id,
        details: { full_name: fullName },
      });
    }
  } catch (err) {
    return {
      success: false,
      message:
        err instanceof Error ? err.message : "Client portal sign in failed.",
    };
  }

  redirect("/dashboard");
}

export async function signUp(
  _prevState: AuthResult,
  formData: FormData
): Promise<AuthResult> {
  const fullName = String(formData.get("full_name") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const password = String(formData.get("password") || "");
  const role = String(formData.get("role") || "loan_officer").trim();

  if (role === "client") {
    return {
      success: false,
      message:
        "Clients cannot create their own accounts. Please speak with a Hump Credit Loan Officer.",
    };
  }

  if (!fullName || !email || password.length < 6) {
    return {
      success: false,
      message:
        "Full name, valid email, and password (min 6 characters) are required.",
    };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          phone: phone || null,
          role,
        },
      },
    });

    if (error) {
      return { success: false, message: error.message };
    }

    if (data.user) {
      await supabase.from("profiles").upsert({
        id: data.user.id,
        email,
        full_name: fullName,
        phone: phone || null,
        role,
        is_active: true,
        must_change_password: false,
      });
    }

    if (!data.session) {
      return {
        success: true,
        message:
          "Account created. Please check your email to confirm before signing in.",
      };
    }
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to create account.",
    };
  }

  redirect("/dashboard");
}

export async function changeMyPassword(
  _prevState: AuthResult,
  formData: FormData
): Promise<AuthResult> {
  const newPassword = String(formData.get("new_password") || "");
  const confirmPassword = String(formData.get("confirm_password") || "");

  if (newPassword.length < 6) {
    return {
      success: false,
      message: "New password must be at least 6 characters.",
    };
  }

  if (newPassword !== confirmPassword) {
    return {
      success: false,
      message: "New password and confirmation do not match.",
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, message: "Authentication required." };
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { success: false, message: error.message };
    }

    await supabase.rpc("mc_clear_must_change_password");

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "password_changed",
      entity_type: "auth",
      entity_id: user.id,
    });
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to update password.",
    };
  }

  redirect("/dashboard");
}

export async function signOut() {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // ignore signout errors
  }
  redirect("/login");
}
