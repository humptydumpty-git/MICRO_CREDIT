"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createLoanApplication } from "@/lib/actions/loans";
import { calculateLoan, formatCurrency } from "@/lib/calculations/loan";
import type { ClientRecord } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { GhanaCardInput } from "@/components/ui/ghana-card-input";
import { Label } from "@/components/ui/label";

interface Props {
  clients: ClientRecord[];
  excludedCount?: number;
}

export function LoanApplicationForm({ clients, excludedCount = 0 }: Props) {
  const router = useRouter();
  const [principalInput, setPrincipalInput] = useState("2000");
  const [formFeeInput, setFormFeeInput] = useState("0");
  const [guarantorPhone, setGuarantorPhone] = useState("");
  const [hasCollateral, setHasCollateral] = useState<"no" | "yes">("no");
  const [collateralIsCash, setCollateralIsCash] = useState<"yes" | "no">("yes");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const calc = calculateLoan({
    principal: Number(principalInput) || 0,
    formFee: Number(formFeeInput) || 0,
  });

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
          <CardTitle className="text-lg">
            Application, Collateral &amp; Guarantor
          </CardTitle>
          {excludedCount > 0 && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 mt-2">
              {excludedCount} client(s) are hidden because they already have an active/pending
              loan or are currently guaranteeing an unpaid loan.
            </p>
          )}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="client_id">Eligible Client *</Label>
              <select
                id="client_id"
                name="client_id"
                required
                defaultValue=""
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="" disabled>
                  {clients.length === 0
                    ? "No eligible clients available"
                    : "Select an eligible client..."}
                </option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.phone}) — KYC: {c.kyc_status}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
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
                <Label htmlFor="form_fee">Form Fee (GHS)</Label>
                <Input
                  id="form_fee"
                  name="form_fee"
                  type="number"
                  min={0}
                  step="1"
                  value={formFeeInput}
                  onChange={(e) => setFormFeeInput(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="initial_status">Submission Mode</Label>
                <select
                  id="initial_status"
                  name="initial_status"
                  defaultValue="submitted"
                  className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
                >
                  <option value="submitted">Submit for Approval</option>
                  <option value="draft">Save as Not Submitted (Draft)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="purpose">Loan Purpose *</Label>
              <Input
                id="purpose"
                name="purpose"
                placeholder="e.g. Inventory restock, trading expansion"
                required
              />
            </div>

            {/* Collateral Question */}
            <div className="border-t pt-4 space-y-3">
              <p className="text-sm font-medium text-gray-800">
                Collateral Assessment
              </p>

              <div className="space-y-1.5">
                <Label htmlFor="has_collateral">
                  Does the client have collateral? *
                </Label>
                <div className="grid grid-cols-2 gap-2 max-w-xs">
                  <button
                    type="button"
                    onClick={() => setHasCollateral("yes")}
                    className={`h-10 rounded-lg border text-sm font-medium transition ${
                      hasCollateral === "yes"
                        ? "bg-teal-700 text-white border-teal-700"
                        : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setHasCollateral("no")}
                    className={`h-10 rounded-lg border text-sm font-medium transition ${
                      hasCollateral === "no"
                        ? "bg-teal-700 text-white border-teal-700"
                        : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    No
                  </button>
                </div>
                <input type="hidden" name="has_collateral" value={hasCollateral} />
              </div>

              {hasCollateral === "yes" && (
                <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 space-y-3">
                  <div className="space-y-1.5">
                    <Label>What is the collateral? Is it Cash? *</Label>
                    <div className="grid grid-cols-2 gap-2 max-w-sm">
                      <button
                        type="button"
                        onClick={() => setCollateralIsCash("yes")}
                        className={`h-9 rounded-lg border text-xs sm:text-sm font-medium transition ${
                          collateralIsCash === "yes"
                            ? "bg-teal-700 text-white border-teal-700"
                            : "bg-white text-gray-700 border-gray-300"
                        }`}
                      >
                        Yes — Cash Collateral
                      </button>
                      <button
                        type="button"
                        onClick={() => setCollateralIsCash("no")}
                        className={`h-9 rounded-lg border text-xs sm:text-sm font-medium transition ${
                          collateralIsCash === "no"
                            ? "bg-teal-700 text-white border-teal-700"
                            : "bg-white text-gray-700 border-gray-300"
                        }`}
                      >
                        No — Other Asset
                      </button>
                    </div>
                    <input
                      type="hidden"
                      name="collateral_is_cash"
                      value={collateralIsCash}
                    />
                  </div>

                  {collateralIsCash === "yes" ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="collateral_cash_amount">
                        Cash Collateral Amount (GHS) *
                      </Label>
                      <Input
                        id="collateral_cash_amount"
                        name="collateral_cash_amount"
                        type="number"
                        min={1}
                        step="0.01"
                        placeholder="Enter cash amount in GHS"
                        required
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <Label htmlFor="collateral_description">
                        What collateral did the client bring? *
                      </Label>
                      <textarea
                        id="collateral_description"
                        name="collateral_description"
                        rows={3}
                        required
                        placeholder="Describe the collateral item (e.g. Deep freezer, generator, land title, motor serial number, estimated value)..."
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Guarantor Section */}
            <div className="border-t pt-4">
              <p className="text-sm font-medium text-gray-800 mb-3">
                Guarantor Details (Guarantor cannot take a loan while this loan is unpaid)
              </p>
              <div className="grid sm:grid-cols-2 gap-4">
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
                    inputMode="numeric"
                    value={guarantorPhone}
                    onChange={(e) =>
                      setGuarantorPhone(e.target.value.replace(/[^0-9+]/g, ""))
                    }
                    placeholder="024XXXXXXX"
                    required
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="guarantor_national_id">
                    Guarantor Ghana Card (optional — GHA-000000000-0)
                  </Label>
                  <GhanaCardInput
                    id="guarantor_national_id"
                    name="guarantor_national_id"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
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

            <Button
              type="submit"
              disabled={loading || clients.length === 0}
              className="w-full sm:w-auto min-h-[44px]"
            >
              {loading ? "Saving..." : "Create Loan Application"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Live Loan &amp; Fee Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-500">Principal</span>
            <span className="font-semibold">{formatCurrency(calc.principal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Collateral Deposit (10%)</span>
            <span className="font-medium text-amber-700">
              {formatCurrency(calc.depositAmount)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Processing Fee (3%)</span>
            <span className="font-medium text-indigo-700">
              {formatCurrency(calc.processingFee)}
            </span>
          </div>
          {calc.formFee > 0 && (
            <div className="flex justify-between">
              <span className="text-gray-500">Form Fee</span>
              <span className="font-medium">{formatCurrency(calc.formFee)}</span>
            </div>
          )}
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
            All fees and weekly installments are re-verified on the server.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
