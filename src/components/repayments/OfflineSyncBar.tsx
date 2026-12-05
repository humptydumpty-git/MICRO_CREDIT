"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, RefreshCw, Wifi } from "lucide-react";
import {
  getQueuedPayments,
  removeQueuedPayment,
  type QueuedPayment,
} from "@/lib/offline/paymentQueue";
import { recordPayment } from "@/lib/actions/loans";
import { formatCurrency } from "@/lib/calculations/loan";
import { Button } from "@/components/ui/button";

export function OfflineSyncBar() {
  const router = useRouter();
  const [online, setOnline] = useState(true);
  const [queued, setQueued] = useState<QueuedPayment[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const refreshQueue = useCallback(async () => {
    const items = await getQueuedPayments();
    setQueued(items);
  }, []);

  const syncAll = useCallback(async () => {
    if (syncing || !navigator.onLine) return;
    const items = await getQueuedPayments();
    if (items.length === 0) return;

    setSyncing(true);
    let synced = 0;
    let failed = 0;

    for (const item of items) {
      const fd = new FormData();
      fd.set("loan_id", item.loan_id);
      fd.set("amount", String(item.amount));
      fd.set("payment_method", item.payment_method);
      fd.set("reference", item.reference || `OFF-${item.id.slice(-6)}`);
      fd.set(
        "notes",
        `${item.notes ? item.notes + " • " : ""}Synced from offline field queue (${new Date(
          item.queued_at
        ).toLocaleString()})`
      );

      try {
        const res = await recordPayment(fd);
        if (res.success) {
          await removeQueuedPayment(item.id);
          synced += 1;
        } else {
          failed += 1;
        }
      } catch {
        failed += 1;
      }
    }

    await refreshQueue();
    setSyncing(false);
    if (synced > 0) {
      setStatusMsg(
        `Synced ${synced} offline payment(s)${
          failed > 0 ? `, ${failed} could not sync` : ""
        }.`
      );
      router.refresh();
    }
  }, [refreshQueue, router, syncing]);

  useEffect(() => {
    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    refreshQueue();

    const onOnline = () => {
      setOnline(true);
      syncAll();
    };
    const onOffline = () => setOnline(false);
    const onQueueChanged = () => refreshQueue();

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("mc-offline-queue-updated", onQueueChanged);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("mc-offline-queue-updated", onQueueChanged);
    };
  }, [refreshQueue, syncAll]);

  if (online && queued.length === 0 && !statusMsg) return null;

  return (
    <div
      className={`rounded-xl border px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-3 ${
        online
          ? "bg-teal-50 border-teal-200 text-teal-900"
          : "bg-amber-50 border-amber-300 text-amber-900"
      }`}
    >
      <div className="flex items-center gap-2">
        {online ? (
          <Wifi className="w-4 h-4 text-teal-700 shrink-0" />
        ) : (
          <CloudOff className="w-4 h-4 text-amber-700 shrink-0" />
        )}
        <div>
          <p className="font-semibold">
            {!online
              ? "Offline Field Mode Active — Repayments will be queued locally on this device"
              : `${queued.length} queued offline repayment(s) ready to sync`}
          </p>
          {queued.length > 0 && (
            <p className="text-xs opacity-85">
              Total queued:{" "}
              {formatCurrency(queued.reduce((s, q) => s + q.amount, 0))}
            </p>
          )}
          {statusMsg && <p className="text-xs font-medium mt-0.5">{statusMsg}</p>}
        </div>
      </div>

      {online && queued.length > 0 && (
        <Button
          type="button"
          size="sm"
          onClick={syncAll}
          disabled={syncing}
          className="gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Syncing..." : "Sync Offline Payments"}
        </Button>
      )}
    </div>
  );
}
