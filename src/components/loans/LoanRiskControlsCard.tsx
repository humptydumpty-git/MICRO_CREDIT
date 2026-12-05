"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  assessLatePenalty,
  earlySettleLoan,
  restructureLoan,
  writeOffLoan,
} from "@/lib/actions/loans";
import { formatCurrency } from "@/lib/calculations/loan";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ScheduleOption {
  id: string;
  week_number: number;
  due_date: string;
  amount_due: number;
  amount_paid: number;
  status: string;
}

interface Props {
  loanId: string;
  loanStatus: string;
  outstandingBalance: number;
  interestAmount: number;
  unpaidSchedules: ScheduleOption[];
  canAssessPenalty: boolean;
  canSettleEarly: boolean;
  isAdminOrManager: boolean;
}

export function LoanRiskControlsCard({
  loanId,
  loanStatus,
  outstandingBalance,
  interestAmount,
  unpaidSchedules,
  canAssessPenalty,
  canSettleEarly,
  isAdminOrManager,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"penalty" | "early" | "restructure" | "writeoff">(
    "early"
  );
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Penalty state
  const [scheduleId, setScheduleId] = useState(unpaidSchedules[0]?.id || "");
  const [penaltyFee, setPenaltyFee] = useState("20");
  const [penaltyNotes, setPenaltyNotes] = useState("");

  // Early settlement state
  const [discount, setDiscount] = useState("0");
  const [payMethod, setPayMethod] = useState("cash");
  const [reference, setReference] = useState("");

  // Restructure state
  const [extraWeeks, setExtraWeeks] = useState("4");
  const [restructureReason, setRestructureReason] = useState("");

  // Write off state
  const [writeOffReason, setWriteOffReason] = useState("");

  if (loanStatus !== "active") return null;

  const cashDueAfterDiscount = Math.max(
    0,
    outstandingBalance - (Number(discount) || 0)
  );

  const handlePenalty = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    const res = await assessLatePenalty(
      loanId,
      scheduleId,
      Number(penaltyFee) || 0,
      penaltyNotes
    );
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(false);
    if (res.success) router.refresh();
  };

  const handleEarlySettle = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    const res = await earlySettleLoan(
      loanId,
      Number(discount) || 0,
      payMethod,
      reference
    );
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(false);
    if (res.success) router.refresh();
  };

  const handleRestructure = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    const res = await restructureLoan(
      loanId,
      Number(extraWeeks) || 0,
      restructureReason
    );
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(false);
    if (res.success) router.refresh();
  };

  const handleWriteOff = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    const res = await writeOffLoan(loanId, writeOffReason);
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(false);
    if (res.success) router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Loan Servicing: Early Settlement, Penalties &amp; Restructuring
        </CardTitle>
        <div className="flex flex-wrap gap-1.5 pt-2">
          {canSettleEarly && (
            <button
              type="button"
              onClick={() => setTab("early")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border ${
                tab === "early"
                  ? "bg-teal-700 text-white border-teal-700"
                  : "bg-gray-50 text-gray-700 border-gray-200"
              }`}
            >
              Early Settlement
            </button>
          )}
          {canAssessPenalty && unpaidSchedules.length > 0 && (
            <button
              type="button"
              onClick={() => setTab("penalty")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border ${
                tab === "penalty"
                  ? "bg-amber-600 text-white border-amber-600"
                  : "bg-gray-50 text-gray-700 border-gray-200"
              }`}
            >
              Late Penalty
            </button>
          )}
          {isAdminOrManager && unpaidSchedules.length > 0 && (
            <button
              type="button"
              onClick={() => setTab("restructure")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border ${
                tab === "restructure"
                  ? "bg-indigo-700 text-white border-indigo-700"
                  : "bg-gray-50 text-gray-700 border-gray-200"
              }`}
            >
              Restructure
            </button>
          )}
          {isAdminOrManager && (
            <button
              type="button"
              onClick={() => setTab("writeoff")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border ${
                tab === "writeoff"
                  ? "bg-red-600 text-white border-red-600"
                  : "bg-gray-50 text-gray-700 border-gray-200"
              }`}
            >
              Write Off
            </button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 text-sm">
        {feedback && (
          <div
            className={`rounded-lg px-3 py-2 text-xs ${
              feedback.type === "success"
                ? "bg-green-50 border border-green-200 text-green-800"
                : "bg-red-50 border border-red-200 text-red-700"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {tab === "early" && canSettleEarly && (
          <form onSubmit={handleEarlySettle} className="space-y-2.5">
            <p className="text-xs text-gray-500">
              Current balance: <strong>{formatCurrency(outstandingBalance)}</strong>. Max
              interest waiver: {formatCurrency(interestAmount)}.
            </p>
            <div className="space-y-1">
              <Label htmlFor="early_discount" className="text-xs">
                Interest Waiver / Discount (GHS)
              </Label>
              <Input
                id="early_discount"
                type="number"
                min={0}
                max={interestAmount}
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="early_method" className="text-xs">
                Payment Method
              </Label>
              <select
                id="early_method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm"
              >
                <option value="cash">Cash</option>
                <option value="mobile_money">Mobile Money</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>
            <Input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Receipt / Reference (optional)"
            />
            <Button type="submit" size="sm" className="w-full" disabled={loading}>
              {loading
                ? "Settling..."
                : `Settle Early & Close (${formatCurrency(cashDueAfterDiscount)})`}
            </Button>
          </form>
        )}

        {tab === "penalty" && canAssessPenalty && unpaidSchedules.length > 0 && (
          <form onSubmit={handlePenalty} className="space-y-2.5">
            <div className="space-y-1">
              <Label className="text-xs">Installment Week</Label>
              <select
                value={scheduleId}
                onChange={(e) => setScheduleId(e.target.value)}
                className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm"
              >
                {unpaidSchedules.map((s) => (
                  <option key={s.id} value={s.id}>
                    Week {s.week_number} (Due {s.due_date})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Penalty Fee (GHS)</Label>
              <Input
                type="number"
                min={1}
                step="0.01"
                value={penaltyFee}
                onChange={(e) => setPenaltyFee(e.target.value)}
                required
              />
            </div>
            <Input
              value={penaltyNotes}
              onChange={(e) => setPenaltyNotes(e.target.value)}
              placeholder="Penalty reason (e.g. 5 days overdue)"
            />
            <Button type="submit" size="sm" variant="outline" className="w-full" disabled={loading}>
              {loading ? "Assessing..." : "Assess Late Penalty"}
            </Button>
          </form>
        )}

        {tab === "restructure" && isAdminOrManager && (
          <form onSubmit={handleRestructure} className="space-y-2.5">
            <p className="text-xs text-gray-500">
              Re-spreads the unpaid balance across remaining weeks plus extra weeks.
            </p>
            <div className="space-y-1">
              <Label className="text-xs">Extra Weeks (1–24)</Label>
              <Input
                type="number"
                min={1}
                max={24}
                value={extraWeeks}
                onChange={(e) => setExtraWeeks(e.target.value)}
                required
              />
            </div>
            <Input
              value={restructureReason}
              onChange={(e) => setRestructureReason(e.target.value)}
              placeholder="Restructuring justification..."
              required
            />
            <Button type="submit" size="sm" variant="outline" className="w-full" disabled={loading}>
              {loading ? "Restructuring..." : "Restructure Repayment Schedule"}
            </Button>
          </form>
        )}

        {tab === "writeoff" && isAdminOrManager && (
          <form onSubmit={handleWriteOff} className="space-y-2.5">
            <p className="text-xs text-red-700">
              Marks this active loan as <strong>Written Off</strong> (terminal state).
            </p>
            <Input
              value={writeOffReason}
              onChange={(e) => setWriteOffReason(e.target.value)}
              placeholder="Write-off justification (required)"
              required
            />
            <Button type="submit" size="sm" variant="destructive" className="w-full" disabled={loading}>
              {loading ? "Processing..." : "Confirm Loan Write-Off"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
