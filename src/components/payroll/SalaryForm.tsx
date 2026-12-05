"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { recordStaffSalary } from "@/lib/actions/payroll";
import { formatCurrency } from "@/lib/calculations/loan";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface StaffOption {
  id: string;
  full_name: string | null;
  email: string | null;
  role: string;
}

export function SalaryForm({ staffList }: { staffList: StaffOption[] }) {
  const router = useRouter();
  const [basic, setBasic] = useState("2500");
  const [allowance, setAllowance] = useState("300");
  const [deductions, setDeductions] = useState("0");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const netPay = Math.max(
    0,
    (Number(basic) || 0) + (Number(allowance) || 0) - (Number(deductions) || 0)
  );

  const defaultPeriod = new Date().toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);

    const res = await recordStaffSalary(new FormData(e.currentTarget));
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(false);

    if (res.success) {
      router.refresh();
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Process Staff Salary Payment</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="staff_id">Staff Member *</Label>
            <select
              id="staff_id"
              name="staff_id"
              required
              defaultValue=""
              className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
            >
              <option value="" disabled>
                Select staff member...
              </option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name || s.email} ({s.role.replace("_", " ")})
                </option>
              ))}
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="pay_period">Pay Period *</Label>
              <Input
                id="pay_period"
                name="pay_period"
                defaultValue={defaultPeriod}
                required
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="payment_method">Payment Method</Label>
              <select
                id="payment_method"
                name="payment_method"
                defaultValue="bank_transfer"
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
              >
                <option value="bank_transfer">Bank Transfer</option>
                <option value="mobile_money">Mobile Money</option>
                <option value="cash">Cash</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label htmlFor="basic_salary">Basic (GHS)</Label>
              <Input
                id="basic_salary"
                name="basic_salary"
                type="number"
                min={1}
                step="0.01"
                value={basic}
                onChange={(e) => setBasic(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="allowance">Allowance</Label>
              <Input
                id="allowance"
                name="allowance"
                type="number"
                min={0}
                step="0.01"
                value={allowance}
                onChange={(e) => setAllowance(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="deductions">Deductions</Label>
              <Input
                id="deductions"
                name="deductions"
                type="number"
                min={0}
                step="0.01"
                value={deductions}
                onChange={(e) => setDeductions(e.target.value)}
              />
            </div>
          </div>

          <div className="rounded-lg bg-teal-50 border border-teal-200 px-3 py-2 flex items-center justify-between text-sm">
            <span className="font-medium text-teal-900">Net Salary Payable</span>
            <span className="font-bold text-teal-700">{formatCurrency(netPay)}</span>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <Input name="reference_no" placeholder="Reference (optional)" />
            <Input name="notes" placeholder="Notes (optional)" />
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

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Processing Salary..." : "Record Salary & Send SMS"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
