"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Send } from "lucide-react";
import { retrySmsLog, runDailySmsReminders } from "@/lib/actions/smsLogs";
import { Button } from "@/components/ui/button";

export function RunRemindersButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleRun = async () => {
    setLoading(true);
    setMsg(null);
    const res = await runDailySmsReminders();
    setMsg(res.message);
    setLoading(false);
    if (res.success) router.refresh();
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" onClick={handleRun} disabled={loading} className="gap-1.5">
        <Send className="w-4 h-4" />
        {loading ? "Sending Reminders..." : "Run Daily Due & Overdue SMS Now"}
      </Button>
      {msg && <span className="text-xs font-medium text-teal-800">{msg}</span>}
    </div>
  );
}

export function RetrySmsButton({ logId }: { logId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleRetry = async () => {
    setLoading(true);
    const res = await retrySmsLog(logId);
    setLoading(false);
    if (res.success) {
      setDone(true);
      router.refresh();
    }
  };

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={loading || done}
      onClick={handleRetry}
      className="gap-1 text-xs h-7 px-2"
    >
      <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
      {done ? "Retried" : loading ? "..." : "Retry"}
    </Button>
  );
}
