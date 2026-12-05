"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { recordPayment } from "@/lib/actions/loans";
import { formatCurrency } from "@/lib/calculations/loan";
import { queueOfflinePayment } from "@/lib/offline/paymentQueue";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface LoanOption {
  id: string;
  label: string;
  weeklyAmount: number;
  outstanding: number;
}

interface Props {
  loanId?: string;
  weeklyAmount?: number;
  outstanding?: number;
  loans?: LoanOption[];
}

export function PaymentForm({
  loanId,
  weeklyAmount = 0,
  outstanding = 0,
  loans,
}: Props) {
  const router = useRouter();
  const [selectedLoanId, setSelectedLoanId] = useState(
    loanId || loans?.[0]?.id || ""
  );
  const activeOption = loans?.find((l) => l.id === selectedLoanId);
  const currentWeekly = activeOption?.weeklyAmount ?? weeklyAmount;
  const currentOutstanding = activeOption?.outstanding ?? outstanding;

  const [amount, setAmount] = useState(
    currentWeekly > 0 ? String(currentWeekly) : ""
  );
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleLoanChange = (id: string) => {
    setSelectedLoanId(id);
    const opt = loans?.find((l) => l.id === id);
    if (opt) {
      setAmount(String(opt.weeklyAmount));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);

    const formData = new FormData(e.currentTarget);
    if (selectedLoanId) {
      formData.set("loan_id", selectedLoanId);
    }

    const queueFallback = async () => {
      await queueOfflinePayment({
        loan_id: selectedLoanId,
        loan_label: activeOption?.label || selectedLoanId,
        amount: Number(formData.get("amount") || 0),
        payment_method: String(formData.get("payment_method") || "cash"),
        reference: String(formData.get("reference") || ""),
        notes: String(formData.get("notes") || ""),
      });
      window.dispatchEvent(new Event("mc-offline-queue-updated"));
      setFeedback({
        type: "success",
        text: "Device is offline — repayment saved to local queue and will auto-sync when online.",
      });
      setLoading(false);
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      await queueFallback();
      return;
    }

    try {
      const res = await recordPayment(formData);
      setFeedback({ type: res.success ? "success" : "error", text: res.message });
      setLoading(false);

      if (res.success) {
        router.refresh();
      }
    } catch {
      await queueFallback();
    }
  };

  const disabled = !selectedLoanId || currentOutstanding <= 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Record Payment</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3">
          {loans && (
            <div className="space-y-1">
              <Label htmlFor="loan_id">Active Loan</Label>
              <select
                id="loan_id"
                name="loan_id"
                value={selectedLoanId}
                onChange={(e) => handleLoanChange(e.target.value)}
                required
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
              >
                {loans.length === 0 ? (
                  <option value="">No active loans available</option>
                ) : (
                  loans.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="amount">Amount (GHS)</Label>
            <Input
              id="amount"
              name="amount"
              type="number"
              step="0.01"
              min="1"
              max={currentOutstanding > 0 ? currentOutstanding : undefined}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              disabled={disabled}
            />
            {currentOutstanding > 0 && (
              <p className="text-xs text-gray-500">
                Weekly: {formatCurrency(currentWeekly)} • Outstanding:{" "}
                {formatCurrency(currentOutstanding)}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="payment_method">Payment Method</Label>
            <select
              id="payment_method"
              name="payment_method"
              defaultValue="mobile_money"
              disabled={disabled}
              className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
            >
              <option value="mobile_money">Mobile Money</option>
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="reference">Reference (optional)</Label>
            <Input
              id="reference"
              name="reference"
              placeholder="e.g. MM-88421"
              disabled={disabled}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Input
              id="notes"
              name="notes"
              placeholder="Collection note"
              disabled={disabled}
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

          <Button type="submit" className="w-full min-h-[42px]" disabled={loading || disabled}>
            {loading ? "Recording..." : "Record Payment"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
