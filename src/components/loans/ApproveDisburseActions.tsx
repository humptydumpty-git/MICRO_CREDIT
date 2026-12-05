"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  approveLoanApplication,
  disburseLoan,
  rejectLoanApplication,
  submitDraftApplication,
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
  const [rejectionReason, setRejectionReason] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSubmitDraft = async () => {
    setLoading("submit");
    setFeedback(null);
    const res = await submitDraftApplication(applicationId);
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(null);
    if (res.success) router.refresh();
  };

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
    const res = await rejectLoanApplication(applicationId, rejectionReason);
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
        <CardTitle className="text-base">Application Acceptance, Approval &amp; Disbursement</CardTitle>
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

        {(status === "draft" || status === "returned") && canApprove && (
          <div className="space-y-3 rounded-lg bg-amber-50 border border-amber-200 p-3">
            <p className="text-sm text-amber-900">
              This application is currently saved as <strong>Not Submitted ({status})</strong>.
              Accept it into the review queue or approve it directly.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={handleSubmitDraft}
                disabled={loading !== null}
              >
                {loading === "submit" ? "Submitting..." : "Accept & Submit"}
              </Button>
              <Button onClick={handleApprove} disabled={loading !== null}>
                {loading === "approve" ? "Approving..." : "Accept & Approve Now"}
              </Button>
              <Button
                variant="destructive"
                onClick={handleReject}
                disabled={loading !== null}
              >
                {loading === "reject" ? "Rejecting..." : "Reject"}
              </Button>
            </div>
          </div>
        )}

        {(status === "submitted" || status === "under_review") && canApprove && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3">
              <Button onClick={handleApprove} disabled={loading !== null}>
                {loading === "approve" ? "Approving..." : "Approve Application"}
              </Button>
              <Button
                variant="destructive"
                onClick={handleReject}
                disabled={loading !== null}
              >
                {loading === "reject" ? "Rejecting..." : "Reject Application"}
              </Button>
            </div>
            <input
              type="text"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Optional rejection reason..."
              className="h-9 w-full sm:max-w-md rounded-lg border border-gray-300 px-3 text-sm"
            />
          </div>
        )}

        {status === "approved" && (canDisburse || canApprove) && (
          <div className="space-y-4">
            {canDisburse && (
              <div className="space-y-3 rounded-lg bg-teal-50 border border-teal-200 p-4">
                <p className="text-sm text-teal-900">
                  Ready for disbursement: collect the <strong>10% collateral deposit</strong> and{" "}
                  <strong>3% processing fee</strong>, then disburse full principal and generate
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
                      : "Collect Fees & Disburse Loan"}
                  </Button>
                </div>
              </div>
            )}

            {/* Approved but NOT YET disbursed CAN still be rejected */}
            {canApprove && (
              <div className="border-t pt-3 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Reason to cancel/reject before disbursement..."
                  className="h-9 flex-1 min-w-[200px] rounded-lg border border-gray-300 px-3 text-sm"
                />
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleReject}
                  disabled={loading !== null}
                >
                  {loading === "reject"
                    ? "Rejecting..."
                    : "Reject Approved Application"}
                </Button>
              </div>
            )}
          </div>
        )}

        {status === "disbursed" && (
          <p className="text-sm text-gray-500">
            This loan has been disbursed and can no longer be rejected.
          </p>
        )}

        {status === "rejected" && (
          <p className="text-sm text-red-700">
            This application was rejected prior to disbursement.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
