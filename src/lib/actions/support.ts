"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isAdminOrManager, isStaff, normalizeRole } from "@/lib/utils/roles";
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

export async function submitSupportTicket(formData: FormData): Promise<{
  success: boolean;
  message: string;
}> {
  const ticketType = String(formData.get("ticket_type") || "inquiry") as
    | "inquiry"
    | "loan_renewal"
    | "callback"
    | "complaint";
  const subject = String(formData.get("subject") || "").trim();
  const message = String(formData.get("message") || "").trim();
  const requestedAmountRaw = Number(formData.get("requested_amount") || 0);
  const requestedAmount =
    Number.isFinite(requestedAmountRaw) && requestedAmountRaw > 0
      ? requestedAmountRaw
      : null;

  if (!subject || !message) {
    return { success: false, message: "Subject and message are required." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Please sign in first." };

    const [{ data: profile }, { data: client }] = await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("clients")
        .select("id, full_name, phone")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    const { error } = await supabase.from("mc_support_tickets").insert({
      client_id: client?.id || null,
      user_id: user.id,
      sender_name: client?.full_name || profile?.full_name || user.email || "User",
      sender_phone: client?.phone || profile?.phone || null,
      ticket_type: ticketType,
      requested_amount: requestedAmount,
      subject,
      message,
      status: "open",
    });

    if (error) return { success: false, message: error.message };

    revalidatePath("/dashboard/support");
    revalidatePath("/dashboard");
    return {
      success: true,
      message:
        ticketType === "loan_renewal"
          ? "Loan renewal request sent to your Loan Officer!"
          : "Your request has been submitted to Hump Credit Support.",
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to submit ticket",
    };
  }
}

export async function replySupportTicket(formData: FormData): Promise<{
  success: boolean;
  message: string;
}> {
  const id = String(formData.get("id") || "").trim();
  const staffReply = String(formData.get("staff_reply") || "").trim();
  const status = String(formData.get("status") || "resolved") as
    | "open"
    | "in_progress"
    | "resolved"
    | "closed";

  if (!id || !staffReply) {
    return { success: false, message: "Reply message is required." };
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

    if (!isStaff(profile?.role)) {
      return { success: false, message: "Only staff can respond to tickets." };
    }

    const { error } = await supabase
      .from("mc_support_tickets")
      .update({
        staff_reply: staffReply,
        status,
        replied_by: user.id,
        replied_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) return { success: false, message: error.message };

    revalidatePath("/dashboard/support");
    revalidatePath("/dashboard");
    return { success: true, message: "Response saved." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to update ticket",
    };
  }
}
