import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { isStaff, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import {
  SupportInboxClient,
  type SupportTicketView,
} from "@/components/support/SupportInboxClient";

export default async function SupportInboxPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  const staff = isStaff(role);
  const supabase = await createClient();

  const { data: rows } = await supabase
    .from("mc_support_tickets")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(60);

  const tickets: SupportTicketView[] = (rows || []).map((r) => ({
    id: r.id,
    senderName: r.sender_name,
    senderPhone: r.sender_phone,
    ticketType: r.ticket_type,
    requestedAmount: r.requested_amount ? Number(r.requested_amount) : null,
    subject: r.subject,
    message: r.message,
    status: r.status,
    staffReply: r.staff_reply,
    createdAt: r.created_at,
  }));

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="support"
      />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {staff
              ? "Support & Repeat Loan Request Inbox"
              : "Loan Renewal & Help Requests"}
          </h1>
          <p className="text-sm text-gray-500">
            {staff
              ? "Review repeat loan requests, callbacks, and customer inquiries from clients."
              : "Request a repeat loan renewal, callback, or assistance from your Hump Credit Loan Officer."}
          </p>
        </div>

        <SupportInboxClient tickets={tickets} isStaffUser={staff} />
      </main>
    </>
  );
}
