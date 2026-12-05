"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { recordBranchExpense } from "@/lib/actions/expenses";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ExpenseForm({
  branches,
}: {
  branches: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    const form = e.currentTarget;
    const res = await recordBranchExpense(new FormData(form));
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(false);
    if (res.success) {
      form.reset();
      router.refresh();
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Record Operating Expense / Petty Cash
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label htmlFor="exp_cat">Category *</Label>
              <select
                id="exp_cat"
                name="category"
                defaultValue="Transport & Fuel"
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
              >
                <option value="Transport & Fuel">Transport &amp; Fuel</option>
                <option value="Rent">Office Rent</option>
                <option value="Utilities">Utilities &amp; Power</option>
                <option value="Airtime & Data">Airtime &amp; Data</option>
                <option value="Stationery">Stationery &amp; Printing</option>
                <option value="Repairs & Maintenance">Repairs &amp; Maintenance</option>
                <option value="Marketing">Marketing &amp; Outreach</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="exp_amt">Amount (GHS) *</Label>
              <Input
                id="exp_amt"
                name="amount"
                type="number"
                min={1}
                step="0.01"
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="exp_date">Date *</Label>
              <Input
                id="exp_date"
                name="expense_date"
                type="date"
                defaultValue={new Date().toISOString().split("T")[0]}
                required
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="exp_desc">Description *</Label>
              <Input
                id="exp_desc"
                name="description"
                placeholder="e.g. Field officer motorbike fuel for Makola route"
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="exp_branch">Branch</Label>
              <select
                id="exp_branch"
                name="branch_id"
                defaultValue=""
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
              >
                <option value="">Head Office / Auto</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="exp_method">Payment Method</Label>
              <select
                id="exp_method"
                name="payment_method"
                defaultValue="cash"
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
              >
                <option value="cash">Petty Cash</option>
                <option value="mobile_money">Mobile Money</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="exp_ref">Receipt Ref (optional)</Label>
              <Input
                id="exp_ref"
                name="receipt_ref"
                placeholder="e.g. VCH-0042"
              />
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

          <Button type="submit" disabled={loading}>
            {loading ? "Saving expense..." : "Record Expense"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
