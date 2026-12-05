"use client";

import { useState } from "react";
import { MessageSquare } from "lucide-react";
import { sendRepaymentReminderSms } from "@/lib/actions/loans";
import { Button } from "@/components/ui/button";

interface Props {
  scheduleId: string;
  isOverdue: boolean;
}

export function ReminderSmsButton({ scheduleId, isOverdue }: Props) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const handleSend = async () => {
    setLoading(true);
    setStatus(null);
    const res = await sendRepaymentReminderSms(scheduleId, isOverdue);
    setStatus(res.success ? "Sent" : res.message);
    setLoading(false);
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        size="sm"
        variant={isOverdue ? "destructive" : "outline"}
        disabled={loading}
        onClick={handleSend}
        className="gap-1 text-xs"
      >
        <MessageSquare className="w-3.5 h-3.5" />
        {loading ? "Sending..." : isOverdue ? "Send Overdue SMS" : "Send Reminder"}
      </Button>
      {status && <span className="text-[11px] text-teal-700">{status}</span>}
    </div>
  );
}
