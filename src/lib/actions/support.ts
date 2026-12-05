"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isAdminOrManager, normalizeRole } from "@/lib/utils/roles";
import type { SupportMessageRecord } from "@/types/database";

export async function getSupportMessages(): Promise<{
  messages: SupportMessageRecord[];
  isAdmin: boolean;
  currentUserId: string | null;
}> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { messages: [], isAdmin: false, currentUserId: null };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    const admin = isAdminOrManager(profile?.role);

    const query = supabase
      .from("support_messages")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(100);

    const { data } = admin
      ? await query
      : await query.eq("thread_user_id", user.id);

    return {
      messages: (data as SupportMessageRecord[]) || [],
      isAdmin: admin,
      currentUserId: user.id,
    };
  } catch {
    return { messages: [], isAdmin: false, currentUserId: null };
  }
}

export async function sendSupportMessage(input: {
  message: string;
  category?: "assistance" | "complaint";
  threadUserId?: string;
}): Promise<{ success: boolean; message: string; data?: SupportMessageRecord }> {
  const cleanMsg = input.message.trim();
  if (!cleanMsg) {
    return { success: false, message: "Message cannot be empty." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Authentication required." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, role")
      .eq("id", user.id)
      .single();

    const role = normalizeRole(profile?.role);
    const admin = isAdminOrManager(role);
    const threadUserId = admin && input.threadUserId ? input.threadUserId : user.id;

    const { data, error } = await supabase
      .from("support_messages")
      .insert({
        thread_user_id: threadUserId,
        sender_id: user.id,
        sender_name: profile?.full_name || user.email || "Staff",
        sender_role: role,
        category: input.category || "assistance",
        message: cleanMsg,
        is_read_by_admin: admin,
        is_read_by_staff: !admin,
      })
      .select("*")
      .single();

    if (error || !data) {
      return { success: false, message: error?.message || "Failed to send message" };
    }

    revalidatePath("/dashboard");
    return {
      success: true,
      message: "Sent",
      data: data as SupportMessageRecord,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to send message",
    };
  }
}

export async function markSupportRead(threadUserId: string): Promise<void> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    const admin = isAdminOrManager(profile?.role);

    await supabase
      .from("support_messages")
      .update(admin ? { is_read_by_admin: true } : { is_read_by_staff: true })
      .eq("thread_user_id", threadUserId);
  } catch {
    // ignore
  }
}
