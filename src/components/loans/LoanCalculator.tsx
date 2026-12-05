"use client";

import { useState } from "react";
import { calculateLoan, formatCurrency } from "@/lib/calculations/loan";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoanCalculator() {
  const [amount, setAmount] = useState<string>("2000");
  const principal = Number(amount) || 0;
  const calc = calculateLoan({ principal });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Loan Calculator</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="calc-principal">Principal Amount (GHS)</Label>
          <Input
            id="calc-principal"
            type="number"
            min={100}
            step={100}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="e.g. 2000"
          />
          <div className="flex flex-wrap gap-2 pt-1">
            {[1000, 2000, 3000, 5000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className="text-xs px-2.5 py-1 rounded-md border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 transition"
              >
                {formatCurrency(preset)}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg bg-gray-50 border p-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">Collateral Deposit (10%)</span>
            <span className="font-medium text-amber-700">
              {formatCurrency(calc.depositAmount)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Flat Interest (20%)</span>
            <span className="font-medium">{formatCurrency(calc.interestAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Total Repayable</span>
            <span className="font-semibold">{formatCurrency(calc.totalRepayable)}</span>
          </div>
          <div className="border-t pt-2 flex justify-between text-base">
            <span className="font-semibold text-teal-900">
              Weekly Installment (12 wks)
            </span>
            <span className="font-bold text-teal-700">
              {formatCurrency(calc.weeklyInstallment)}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
