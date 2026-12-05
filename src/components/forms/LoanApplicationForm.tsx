"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createLoanApplication } from "@/lib/actions/loans";
import { calculateLoan, formatCurrency } from "@/lib/calculations/loan";
import type { ClientRecord } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Props {
  clients: ClientRecord[];
}

export function LoanApplicationForm({ clients }: Props) {
  const router = useRouter();
  const [principalInput, setPrincipalInput] = useState("2000");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const calc = calculateLoan({ principal: Number(principalInput) || 0 });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);

    const formData = new FormData(e.currentTarget);
    const res = await createLoanApplication(formData);
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(false);

    if (res.success && res.applicationId) {
      router.push(`/dashboard/loans/${res.applicationId}`);
      router.refresh();
    }
  };

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-lg">Application & Guarantor</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="client_id">Client *</Label>
              <select
                id="client_id"
                name="client_id"
                required
                defaultValue=""
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="" disabled>
                  Select a registered client...
                </option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.phone}) — KYC: {c.kyc_status}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="principal">Requested Principal (GHS) *</Label>
                <Input
                  id="principal"
                  name="principal"
                  type="number"
                  min={100}
                  step="10"
                  value={principalInput}
                  onChange={(e) => setPrincipalInput(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="purpose">Loan Purpose *</Label>
                <Input
                  id="purpose"
                  name="purpose"
                  placeholder="e.g. Inventory restock"
                  required
                />
              </div>
            </div>

            <div className="border-t pt-4">
              <p className="text-sm font-medium text-gray-800 mb-3">
                Guarantor Details
              </p>
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="guarantor_name">Guarantor Name *</Label>
                  <Input
                    id="guarantor_name"
                    name="guarantor_name"
                    placeholder="Full name"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="guarantor_phone">Guarantor Phone *</Label>
                  <Input
                    id="guarantor_phone"
                    name="guarantor_phone"
                    type="tel"
                    placeholder="024XXXXXXX"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="guarantor_relationship">Relationship *</Label>
                  <Input
                    id="guarantor_relationship"
                    name="guarantor_relationship"
                    placeholder="e.g. Spouse, Sibling"
                    required
                  />
                </div>
              </div>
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

            <Button type="submit" disabled={loading || clients.length === 0}>
              {loading ? "Submitting..." : "Submit Loan Application"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Live Loan Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-500">Principal</span>
            <span className="font-semibold">{formatCurrency(calc.principal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Deposit (10%)</span>
            <span className="font-medium text-amber-700">
              {formatCurrency(calc.depositAmount)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Flat Interest (20%)</span>
            <span className="font-medium">{formatCurrency(calc.interestAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Total Repayable</span>
            <span className="font-semibold">{formatCurrency(calc.totalRepayable)}</span>
          </div>
          <div className="border-t pt-2 flex justify-between text-base">
            <span className="font-semibold text-teal-900">Weekly (12 wks)</span>
            <span className="font-bold text-teal-700">
              {formatCurrency(calc.weeklyInstallment)}
            </span>
          </div>
          <p className="text-xs text-gray-400 pt-1">
            Final figures are re-verified on the server upon submission.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
