"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export interface AuthResult {
  success: boolean;
  message: string;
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
        full_name: (user.user_metadata?.full_name as string | undefined) ?? user.email ?? null,
        role: (user.user_metadata?.role as string | undefined) ?? "officer",
        phone: (user.user_metadata?.phone as string | undefined) ?? null,
        created_at: new Date().toISOString(),
      },
    };
  } catch {
    return null;
  }
}

export async function signIn(_prevState: AuthResult, formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");

  if (!email || !password) {
    return { success: false, message: "Email and password are required." };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      return { success: false, message: error.message };
    }

    if (data.user) {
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

  redirect("/dashboard");
}

export async function clientPortalSignIn(
  _prevState: AuthResult,
  formData: FormData
): Promise<AuthResult> {
  const fullName = String(formData.get("full_name") || "").trim();
  const nationalId = String(formData.get("national_id") || "").trim();

  if (fullName.split(/\s+/).filter(Boolean).length < 2) {
    return {
      success: false,
      message: "Please enter your full name (at least two names).",
    };
  }

  if (!/^[0-9]{6,20}$/.test(nationalId)) {
    return {
      success: false,
      message: "Ghana Card number must contain numbers only (no letters or hyphens).",
    };
  }

  try {
    const supabase = await createClient();
    const { data: portalEmail, error: rpcError } = await supabase.rpc(
      "mc_lookup_client_login",
      {
        p_full_name: fullName,
        p_national_id: nationalId,
      }
    );

    if (rpcError || !portalEmail) {
      return {
        success: false,
        message: "No matching client found with that Full Name and Ghana Card number.",
      };
    }

    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: String(portalEmail),
      password: nationalId,
    });

    if (signInError) {
      return {
        success: false,
        message: "Invalid credentials. Confirm your Full Name and numeric Ghana Card.",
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
      message: err instanceof Error ? err.message : "Client portal sign in failed.",
    };
  }

  redirect("/dashboard");
}

export async function signUp(_prevState: AuthResult, formData: FormData): Promise<AuthResult> {
  const fullName = String(formData.get("full_name") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const password = String(formData.get("password") || "");
  const role = String(formData.get("role") || "client").trim();

  if (!fullName || !email || password.length < 6) {
    return {
      success: false,
      message: "Full name, valid email, and password (min 6 characters) are required.",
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
      });
    }

    if (!data.session) {
      return {
        success: true,
        message: "Account created. Please check your email to confirm before signing in.",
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

export async function signOut() {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // ignore signout errors
  }
  redirect("/login");
}
