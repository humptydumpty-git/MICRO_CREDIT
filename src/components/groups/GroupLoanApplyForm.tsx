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
    const res = await createGroupLoanApplications(
      groupId,
      Number(principal) || 0,
      purpose,
      Number(formFee) || 0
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

          <div className="rounded-lg bg-gray-50 border p-3 text-xs flex flex-wrap gap-4 justify-between">
            <span>Per Member Weekly: <strong>{formatCurrency(calc.weeklyInstallment)}</strong></span>
            <span>Per Member Deposit (10%): <strong>{formatCurrency(calc.depositAmount)}</strong></span>
            <span>Processing Fee (3%): <strong>{formatCurrency(calc.processingFee)}</strong></span>
            <span>Total Group Principal: <strong>{formatCurrency(calc.principal * memberCount)}</strong></span>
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
