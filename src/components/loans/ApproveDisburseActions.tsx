"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  approveLoanApplication,
  disburseLoan,
  rejectLoanApplication,
} from "@/lib/actions/loans";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Props {
  applicationId: string;
  status: string;
  canApprove: boolean;
  canDisburse: boolean;
}

export function ApproveDisburseActions({
  applicationId,
  status,
  canApprove,
  canDisburse,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleApprove = async () => {
    setLoading("approve");
    setFeedback(null);
    const res = await approveLoanApplication(applicationId);
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(null);
    if (res.success) router.refresh();
  };

  const handleReject = async () => {
    setLoading("reject");
    setFeedback(null);
    const res = await rejectLoanApplication(applicationId);
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(null);
    if (res.success) router.refresh();
  };

  const handleDisburse = async () => {
    setLoading("disburse");
    setFeedback(null);
    const res = await disburseLoan(applicationId, paymentMethod);
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(null);
    if (res.success && res.loanId) {
      router.push(`/dashboard/loans/${res.loanId}`);
      router.refresh();
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Application Actions</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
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

        {(status === "submitted" || status === "under_review" || status === "draft") &&
          canApprove && (
            <div className="flex flex-wrap gap-3">
              <Button onClick={handleApprove} disabled={loading !== null}>
                {loading === "approve" ? "Approving..." : "Approve Application"}
              </Button>
              <Button
                variant="destructive"
                onClick={handleReject}
                disabled={loading !== null}
              >
                {loading === "reject" ? "Rejecting..." : "Reject"}
              </Button>
            </div>
          )}

        {status === "approved" && canDisburse && (
          <div className="space-y-3">
            <p className="text-sm text-gray-600">
              Confirm 10% collateral deposit collection to disburse full principal and generate
              the 12-week repayment schedule.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm"
              >
                <option value="cash">Cash</option>
                <option value="mobile_money">Mobile Money</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
              <Button onClick={handleDisburse} disabled={loading !== null}>
                {loading === "disburse"
                  ? "Disbursing..."
                  : "Collect 10% Deposit & Disburse Loan"}
              </Button>
            </div>
          </div>
        )}

        {(status === "rejected" || status === "disbursed") && (
          <p className="text-sm text-gray-500 capitalize">
            This application is {status} and requires no further action.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
