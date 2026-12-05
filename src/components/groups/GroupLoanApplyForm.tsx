"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createGroupLoanApplications } from "@/lib/actions/groups";
import { calculateLoan, formatCurrency } from "@/lib/calculations/loan";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Props {
  groupId: string;
  memberCount: number;
}

export function GroupLoanApplyForm({ groupId, memberCount }: Props) {
  const router = useRouter();
  const [principal, setPrincipal] = useState("1500");
  const [formFee, setFormFee] = useState("0");
  const [purpose, setPurpose] = useState("Group Working Capital");
  const [hasCollateral, setHasCollateral] = useState<"no" | "yes">("no");
  const [collateralIsCash, setCollateralIsCash] = useState<"yes" | "no">("yes");
  const [cashAmount, setCashAmount] = useState("");
  const [collateralDesc, setCollateralDesc] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const calc = calculateLoan({
    principal: Number(principal) || 0,
    formFee: Number(formFee) || 0,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);

    if (hasCollateral === "yes") {
      if (collateralIsCash === "yes" && (!Number(cashAmount) || Number(cashAmount) <= 0)) {
        setFeedback({ type: "error", text: "Enter the cash collateral amount in GHS." });
        setLoading(false);
        return;
      }
      if (collateralIsCash === "no" && collateralDesc.trim().length < 3) {
        setFeedback({
          type: "error",
          text: "Describe the collateral brought by the group.",
        });
        setLoading(false);
        return;
      }
    }

    const res = await createGroupLoanApplications(
      groupId,
      Number(principal) || 0,
      purpose,
      Number(formFee) || 0,
      {
        has_collateral: hasCollateral === "yes",
        collateral_type:
          hasCollateral === "yes"
            ? collateralIsCash === "yes"
              ? "cash"
              : "asset"
            : null,
        collateral_cash_amount:
          hasCollateral === "yes" && collateralIsCash === "yes"
            ? Number(cashAmount) || 0
            : 0,
        collateral_description:
          hasCollateral === "yes" && collateralIsCash === "no"
            ? collateralDesc.trim()
            : null,
      }
    );
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(false);
    if (res.success) router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Submit Group Loan Applications ({memberCount} Members • Joint Liability)
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label htmlFor="g_principal">Principal Per Member (GHS)</Label>
              <Input
                id="g_principal"
                type="number"
                min={100}
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="g_form_fee">Form Fee / Member (GHS)</Label>
              <Input
                id="g_form_fee"
                type="number"
                min={0}
                value={formFee}
                onChange={(e) => setFormFee(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="g_purpose">Group Purpose</Label>
              <Input
                id="g_purpose"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="border-t pt-3 space-y-2.5">
            <Label>Does the group have collateral?</Label>
            <div className="grid grid-cols-2 gap-2 max-w-xs">
              <button
                type="button"
                onClick={() => setHasCollateral("yes")}
                className={`h-9 rounded-lg border text-sm font-medium ${
                  hasCollateral === "yes"
                    ? "bg-teal-700 text-white border-teal-700"
                    : "bg-white text-gray-700 border-gray-300"
                }`}
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setHasCollateral("no")}
                className={`h-9 rounded-lg border text-sm font-medium ${
                  hasCollateral === "no"
                    ? "bg-teal-700 text-white border-teal-700"
                    : "bg-white text-gray-700 border-gray-300"
                }`}
              >
                No
              </button>
            </div>

            {hasCollateral === "yes" && (
              <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-3 space-y-3">
                <div className="space-y-1">
                  <Label>Is the collateral Cash?</Label>
                  <div className="grid grid-cols-2 gap-2 max-w-sm">
                    <button
                      type="button"
                      onClick={() => setCollateralIsCash("yes")}
                      className={`h-9 rounded-lg border text-xs font-medium ${
                        collateralIsCash === "yes"
                          ? "bg-teal-700 text-white border-teal-700"
                          : "bg-white text-gray-700 border-gray-300"
                      }`}
                    >
                      Yes — Cash
                    </button>
                    <button
                      type="button"
                      onClick={() => setCollateralIsCash("no")}
                      className={`h-9 rounded-lg border text-xs font-medium ${
                        collateralIsCash === "no"
                          ? "bg-teal-700 text-white border-teal-700"
                          : "bg-white text-gray-700 border-gray-300"
                      }`}
                    >
                      No — Other Asset
                    </button>
                  </div>
                </div>

                {collateralIsCash === "yes" ? (
                  <div className="space-y-1">
                    <Label htmlFor="g_cash_amount">Cash Collateral Amount (GHS) *</Label>
                    <Input
                      id="g_cash_amount"
                      type="number"
                      min={1}
                      step="0.01"
                      value={cashAmount}
                      onChange={(e) => setCashAmount(e.target.value)}
                      placeholder="Enter cash amount in GHS"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <Label htmlFor="g_collateral_desc">
                      What collateral did the group bring? *
                    </Label>
                    <textarea
                      id="g_collateral_desc"
                      rows={2}
                      value={collateralDesc}
                      onChange={(e) => setCollateralDesc(e.target.value)}
                      placeholder="Describe the collateral brought..."
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rounded-lg bg-gray-50 border p-3 text-xs flex flex-wrap gap-4 justify-between">
            <span>
              Per Member Weekly: <strong>{formatCurrency(calc.weeklyInstallment)}</strong>
            </span>
            <span>
              Per Member Deposit (10%):{" "}
              <strong>{formatCurrency(calc.depositAmount)}</strong>
            </span>
            <span>
              Processing Fee (3%):{" "}
              <strong>{formatCurrency(calc.processingFee)}</strong>
            </span>
            <span>
              Total Group Principal:{" "}
              <strong>{formatCurrency(calc.principal * memberCount)}</strong>
            </span>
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

          <Button type="submit" disabled={loading}>
            {loading
              ? "Submitting group applications..."
              : "Apply for All Group Members"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
