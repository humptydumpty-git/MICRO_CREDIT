"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { applyHeldDepositToLoan, refundHeldDeposit } from "@/lib/actions/loans";
import { formatCurrency, MIN_WEEKS_FOR_DEPOSIT_USE } from "@/lib/calculations/loan";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Props {
  loanId: string;
  loanStatus: string;
  depositAmount: number;
  depositStatus: string;
  paidWeeksCount: number;
  canApply: boolean;
  canRefund: boolean;
}

export function DepositActionsCard({
  loanId,
  loanStatus,
  depositAmount,
  depositStatus,
  paidWeeksCount,
  canApply,
  canRefund,
}: Props) {
  const router = useRouter();
  const [method, setMethod] = useState("cash");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const eligibleToUseDeposit = paidWeeksCount >= MIN_WEEKS_FOR_DEPOSIT_USE;

  const handleApply = async () => {
    setLoading(true);
    setFeedback(null);
    const res = await applyHeldDepositToLoan(loanId);
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(false);
    if (res.success) router.refresh();
  };

  const handleRefund = async () => {
    setLoading(true);
    setFeedback(null);
    const res = await refundHeldDeposit(loanId, method);
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(false);
    if (res.success) router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">10% Collateral Deposit Settlement</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-500">Held Deposit</span>
          <span className="font-semibold">{formatCurrency(depositAmount)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Status</span>
          <span className="font-semibold capitalize">{depositStatus}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Paid Weeks Progress</span>
          <span
            className={`font-semibold ${
              eligibleToUseDeposit ? "text-green-700" : "text-amber-700"
            }`}
          >
            {paidWeeksCount} / {MIN_WEEKS_FOR_DEPOSIT_USE} weeks min.
          </span>
        </div>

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

        {depositStatus === "held" && loanStatus === "active" && canApply && (
          <div className="border-t pt-3 space-y-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full"
              disabled={loading || !eligibleToUseDeposit}
              onClick={handleApply}
            >
              {loading
                ? "Applying..."
                : "Use Held Deposit Toward Loan"}
            </Button>
            {!eligibleToUseDeposit && (
              <p className="text-[11px] text-amber-700">
                Held money can only be used to pay toward the loan after the first{" "}
                {MIN_WEEKS_FOR_DEPOSIT_USE} weekly repayments are completed.
              </p>
            )}
          </div>
        )}

        {depositStatus === "held" && loanStatus === "closed" && canRefund && (
          <div className="border-t pt-3 space-y-2">
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm"
            >
              <option value="cash">Refund via Cash</option>
              <option value="mobile_money">Refund via Mobile Money</option>
              <option value="bank_transfer">Refund via Bank Transfer</option>
            </select>
            <Button
              type="button"
              size="sm"
              className="w-full"
              disabled={loading}
              onClick={handleRefund}
            >
              {loading ? "Processing Refund..." : "Refund 10% Deposit to Client"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
