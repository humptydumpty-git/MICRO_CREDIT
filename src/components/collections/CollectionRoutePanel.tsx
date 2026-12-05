"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  logFieldCollectionVisit,
  submitCashHandover,
  verifyCashHandover,
} from "@/lib/actions/collections";
import { formatCurrency } from "@/lib/calculations/loan";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface RouteItem {
  scheduleId: string;
  loanId: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  clientAddress: string | null;
  weekNumber: number;
  dueDate: string;
  amountRemaining: number;
  isOverdue: boolean;
}

export interface HandoverItem {
  id: string;
  collectorName: string;
  handoverDate: string;
  expectedCash: number;
  expectedMomo: number;
  submittedCash: number;
  submittedMomo: number;
  variance: number;
  status: string;
  notes: string | null;
}

export function CollectionRoutePanel({
  routeItems,
  todaySystemCash,
  todaySystemMomo,
  handovers,
  canVerify,
}: {
  routeItems: RouteItem[];
  todaySystemCash: number;
  todaySystemMomo: number;
  handovers: HandoverItem[];
  canVerify: boolean;
}) {
  const router = useRouter();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [visitMsg, setVisitMsg] = useState<string | null>(null);
  const [handoverLoading, setHandoverLoading] = useState(false);
  const [handoverMsg, setHandoverMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleLogVisit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const res = await logFieldCollectionVisit(new FormData(e.currentTarget));
    setVisitMsg(res.message);
    if (res.success) {
      setActiveId(null);
      router.refresh();
    }
  };

  const handleHandover = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setHandoverLoading(true);
    setHandoverMsg(null);
    const res = await submitCashHandover(new FormData(e.currentTarget));
    setHandoverMsg({
      type: res.success ? "success" : "error",
      text: res.message,
    });
    setHandoverLoading(false);
    if (res.success) router.refresh();
  };

  const handleVerify = async (id: string, status: "verified" | "discrepancy") => {
    await verifyCashHandover(id, status);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              Today&apos;s Field Collection Sheet ({routeItems.length} Due / Overdue)
            </CardTitle>
            {visitMsg && (
              <p className="text-xs font-medium text-teal-800">{visitMsg}</p>
            )}
          </CardHeader>
          <CardContent>
            {routeItems.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">
                No installments due today or overdue.
              </p>
            ) : (
              <div className="divide-y">
                {routeItems.map((item) => (
                  <div key={item.scheduleId} className="py-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/dashboard/loans/${item.loanId}`}
                            className="font-semibold text-gray-900 hover:text-teal-700"
                          >
                            {item.clientName}
                          </Link>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                              item.isOverdue
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {item.isOverdue ? "Overdue" : "Due Today"} • Wk{" "}
                            {item.weekNumber}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500">
                          {item.clientPhone} • {item.clientAddress || "No address"} • Due{" "}
                          {item.dueDate}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900">
                          {formatCurrency(item.amountRemaining)}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setActiveId(
                              activeId === item.scheduleId ? null : item.scheduleId
                            )
                          }
                        >
                          Log Visit
                        </Button>
                        <Link
                          href={`/dashboard/repayments`}
                          className="px-2.5 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800"
                        >
                          Collect
                        </Link>
                      </div>
                    </div>

                    {activeId === item.scheduleId && (
                      <form
                        onSubmit={handleLogVisit}
                        className="rounded-lg bg-gray-50 border p-3 grid sm:grid-cols-4 gap-2 items-end"
                      >
                        <input type="hidden" name="loan_id" value={item.loanId} />
                        <input type="hidden" name="schedule_id" value={item.scheduleId} />
                        <input type="hidden" name="client_id" value={item.clientId} />

                        <div>
                          <Label className="text-xs">Outcome</Label>
                          <select
                            name="outcome"
                            defaultValue="promised"
                            className="flex h-9 w-full rounded-lg border border-gray-300 bg-white px-2 text-xs"
                          >
                            <option value="promised">Promised to Pay</option>
                            <option value="paid">Paid</option>
                            <option value="partial">Partial Payment</option>
                            <option value="absent">Client Absent</option>
                            <option value="unreachable">Phone Off / Unreachable</option>
                          </select>
                        </div>

                        <div>
                          <Label className="text-xs">Promise Date</Label>
                          <Input
                            name="promised_date"
                            type="date"
                            className="h-9 text-xs"
                          />
                        </div>

                        <div>
                          <Label className="text-xs">Notes</Label>
                          <Input
                            name="notes"
                            placeholder="Field remark..."
                            className="h-9 text-xs"
                          />
                        </div>

                        <Button type="submit" size="sm" className="h-9">
                          Save Log
                        </Button>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              End-of-Day Cash-Up &amp; Handover
            </CardTitle>
            <p className="text-xs text-gray-500">
              Submit your physical cash and MoMo total collected today for branch
              vault verification.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg bg-teal-50 border border-teal-200 p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-gray-600">Today&apos;s System Cash:</span>
                <strong>{formatCurrency(todaySystemCash)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Today&apos;s System MoMo:</span>
                <strong>{formatCurrency(todaySystemMomo)}</strong>
              </div>
            </div>

            <form onSubmit={handleHandover} className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="handover_date">Date</Label>
                <Input
                  id="handover_date"
                  name="handover_date"
                  type="date"
                  defaultValue={new Date().toISOString().split("T")[0]}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="submitted_cash">Physical Cash Handed Over (GHS)</Label>
                <Input
                  id="submitted_cash"
                  name="submitted_cash"
                  type="number"
                  min={0}
                  step="0.01"
                  defaultValue={todaySystemCash}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="submitted_momo">Mobile Money Total (GHS)</Label>
                <Input
                  id="submitted_momo"
                  name="submitted_momo"
                  type="number"
                  min={0}
                  step="0.01"
                  defaultValue={todaySystemMomo}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="handover_notes">Notes</Label>
                <Input
                  id="handover_notes"
                  name="notes"
                  placeholder="Optional vault note"
                />
              </div>

              {handoverMsg && (
                <div
                  className={`rounded-lg px-3 py-2 text-xs ${
                    handoverMsg.type === "success"
                      ? "bg-green-50 border border-green-200 text-green-800"
                      : "bg-red-50 border border-red-200 text-red-700"
                  }`}
                >
                  {handoverMsg.text}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={handoverLoading}>
                {handoverLoading ? "Submitting..." : "Submit EOD Handover"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Cash-Up Handover Ledger ({handovers.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {handovers.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">No EOD handovers submitted yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-gray-500">
                    <th className="py-2 pr-4 font-medium">Date</th>
                    <th className="py-2 pr-4 font-medium">Collector</th>
                    <th className="py-2 pr-4 font-medium">System Expected</th>
                    <th className="py-2 pr-4 font-medium">Submitted</th>
                    <th className="py-2 pr-4 font-medium">Variance</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    {canVerify && <th className="py-2 font-medium">Verify</th>}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {handovers.map((h) => (
                    <tr key={h.id} className="hover:bg-gray-50">
                      <td className="py-2.5 pr-4 text-xs">{h.handoverDate}</td>
                      <td className="py-2.5 pr-4 font-medium">{h.collectorName}</td>
                      <td className="py-2.5 pr-4 text-xs">
                        Cash {formatCurrency(h.expectedCash)} / MoMo{" "}
                        {formatCurrency(h.expectedMomo)}
                      </td>
                      <td className="py-2.5 pr-4 text-xs">
                        Cash {formatCurrency(h.submittedCash)} / MoMo{" "}
                        {formatCurrency(h.submittedMomo)}
                      </td>
                      <td
                        className={`py-2.5 pr-4 font-semibold ${
                          h.variance === 0
                            ? "text-emerald-700"
                            : "text-red-700"
                        }`}
                      >
                        {formatCurrency(h.variance)}
                      </td>
                      <td className="py-2.5 pr-4 capitalize text-xs font-medium">
                        {h.status}
                      </td>
                      {canVerify && (
                        <td className="py-2.5">
                          {h.status === "pending" ? (
                            <div className="flex gap-1.5">
                              <Button
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => handleVerify(h.id, "verified")}
                              >
                                Verify
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                className="h-7 px-2 text-xs"
                                onClick={() => handleVerify(h.id, "discrepancy")}
                              >
                                Flag
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-500">Reviewed</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
