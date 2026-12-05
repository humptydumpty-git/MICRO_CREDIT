"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { replySupportTicket, submitSupportTicket } from "@/lib/actions/support";
import { formatCurrency } from "@/lib/calculations/loan";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface SupportTicketView {
  id: string;
  senderName: string;
  senderPhone: string | null;
  ticketType: "inquiry" | "loan_renewal" | "callback" | "complaint";
  requestedAmount: number | null;
  subject: string;
  message: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  staffReply: string | null;
  createdAt: string;
}

const STATUS_CLASS: Record<string, string> = {
  open: "bg-amber-100 text-amber-800",
  in_progress: "bg-blue-100 text-blue-800",
  resolved: "bg-emerald-100 text-emerald-800",
  closed: "bg-gray-100 text-gray-700",
};

export function SupportInboxClient({
  tickets,
  isStaffUser,
}: {
  tickets: SupportTicketView[];
  isStaffUser: boolean;
}) {
  const router = useRouter();
  const [ticketType, setTicketType] = useState<string>(
    isStaffUser ? "inquiry" : "loan_renewal"
  );
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyMsg, setReplyMsg] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    const form = e.currentTarget;
    const res = await submitSupportTicket(new FormData(form));
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(false);
    if (res.success) {
      form.reset();
      router.refresh();
    }
  };

  const handleReply = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setReplyMsg(null);
    const res = await replySupportTicket(new FormData(e.currentTarget));
    setReplyMsg(res.message);
    setLoading(false);
    if (res.success) {
      setReplyingId(null);
      router.refresh();
    }
  };

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {isStaffUser
              ? "Log Internal Ticket / Client Request"
              : "Submit Request or Loan Renewal"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="ticket_type">Request Type *</Label>
              <select
                id="ticket_type"
                name="ticket_type"
                value={ticketType}
                onChange={(e) => setTicketType(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
              >
                <option value="loan_renewal">Repeat / Renewal Loan Request</option>
                <option value="inquiry">General Question</option>
                <option value="callback">Request Officer Callback</option>
                <option value="complaint">Complaint / Issue</option>
              </select>
            </div>

            {ticketType === "loan_renewal" && (
              <div className="space-y-1">
                <Label htmlFor="requested_amount">
                  Desired Renewal Amount (GHS)
                </Label>
                <Input
                  id="requested_amount"
                  name="requested_amount"
                  type="number"
                  min={100}
                  step="50"
                  placeholder="e.g. 3000"
                />
              </div>
            )}

            <div className="space-y-1">
              <Label htmlFor="subject">Subject *</Label>
              <Input
                id="subject"
                name="subject"
                placeholder={
                  ticketType === "loan_renewal"
                    ? "e.g. Repeat loan application for market expansion"
                    : "Brief summary"
                }
                required
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="message">Message *</Label>
              <textarea
                id="message"
                name="message"
                rows={4}
                required
                placeholder="Share details or preferred callback time..."
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            {feedback && (
              <div
                className={`rounded-lg px-3 py-2 text-sm ${
                  feedback.type === "success"
                    ? "bg-green-50 border border-green-200 text-green-800"
                    : "bg-red-50 border border-red-200 text-red-700"
                }`}
              >
                {feedback.text}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Submitting..." : "Submit Request"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">
            {isStaffUser ? "Client & Renewal Inbox" : "My Requests"} ({tickets.length})
          </CardTitle>
          {replyMsg && <p className="text-xs text-teal-800">{replyMsg}</p>}
        </CardHeader>
        <CardContent>
          {tickets.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">No requests submitted yet.</p>
          ) : (
            <div className="divide-y">
              {tickets.map((t) => (
                <div key={t.id} className="py-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-gray-900">
                          {t.subject}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-800 capitalize">
                          {t.ticketType.replace(/_/g, " ")}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium capitalize ${
                            STATUS_CLASS[t.status] || "bg-gray-100"
                          }`}
                        >
                          {t.status.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500">
                        From: {t.senderName}
                        {t.senderPhone ? ` (${t.senderPhone})` : ""} •{" "}
                        {new Date(t.createdAt).toLocaleString()}
                        {t.requestedAmount
                          ? ` • Requested: ${formatCurrency(t.requestedAmount)}`
                          : ""}
                      </p>
                    </div>

                    {isStaffUser && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setReplyingId(replyingId === t.id ? null : t.id)
                        }
                      >
                        {replyingId === t.id ? "Close" : "Reply / Update"}
                      </Button>
                    )}
                  </div>

                  <p className="text-sm text-gray-700">{t.message}</p>

                  {t.staffReply && (
                    <div className="rounded-lg bg-teal-50 border border-teal-200 px-3 py-2 text-xs text-teal-900">
                      <strong>Staff Response:</strong> {t.staffReply}
                    </div>
                  )}

                  {replyingId === t.id && isStaffUser && (
                    <form
                      onSubmit={handleReply}
                      className="rounded-lg bg-gray-50 border p-3 space-y-2"
                    >
                      <input type="hidden" name="id" value={t.id} />
                      <textarea
                        name="staff_reply"
                        rows={2}
                        required
                        defaultValue={t.staffReply || ""}
                        placeholder="Write response to client..."
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs"
                      />
                      <div className="flex items-center gap-2">
                        <select
                          name="status"
                          defaultValue="resolved"
                          className="h-8 rounded-lg border border-gray-300 bg-white px-2 text-xs"
                        >
                          <option value="in_progress">In Progress</option>
                          <option value="resolved">Resolved</option>
                          <option value="closed">Closed</option>
                        </select>
                        <Button type="submit" size="sm" disabled={loading}>
                          Save Reply
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
