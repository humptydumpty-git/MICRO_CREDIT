"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  openStandaloneSavingsAccount,
  recordSavingsTransaction,
} from "@/lib/actions/savings";
import { formatCurrency } from "@/lib/calculations/loan";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ClientChoice {
  id: string;
  full_name: string;
  phone: string;
}

interface AccountChoice {
  id: string;
  account_number: string;
  client_id: string;
  available_balance: number;
  locked_deposit_balance: number;
  client_name: string;
}

export function SavingsManager({
  clientsWithoutSavings,
  accounts,
}: {
  clientsWithoutSavings: ClientChoice[];
  accounts: AccountChoice[];
}) {
  const router = useRouter();
  const [openLoading, setOpenLoading] = useState(false);
  const [openFeedback, setOpenFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [txLoading, setTxLoading] = useState(false);
  const [txFeedback, setTxFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleOpen = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setOpenLoading(true);
    setOpenFeedback(null);
    const form = e.currentTarget;
    const res = await openStandaloneSavingsAccount(new FormData(form));
    setOpenFeedback({
      type: res.success ? "success" : "error",
      text: res.message,
    });
    setOpenLoading(false);
    if (res.success) {
      form.reset();
      router.refresh();
    }
  };

  const handleTx = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setTxLoading(true);
    setTxFeedback(null);
    const form = e.currentTarget;
    const res = await recordSavingsTransaction(new FormData(form));
    setTxFeedback({
      type: res.success ? "success" : "error",
      text: res.message,
    });
    setTxLoading(false);
    if (res.success) {
      form.reset();
      router.refresh();
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Open Standalone Savings / Susu Account
          </CardTitle>
          <p className="text-xs text-gray-500">
            Savings is optional — clients can save here without taking a loan. Any
            approved loan also opens a Savings Account automatically for the 10%
            mandatory deposit.
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleOpen} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="sav_client_id">Client *</Label>
              <select
                id="sav_client_id"
                name="client_id"
                required
                defaultValue=""
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
              >
                <option value="" disabled>
                  {clientsWithoutSavings.length === 0
                    ? "All registered clients already have a savings account"
                    : "Select client..."}
                </option>
                {clientsWithoutSavings.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.phone})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="account_type">Account Plan</Label>
                <select
                  id="account_type"
                  name="account_type"
                  defaultValue="voluntary"
                  className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
                >
                  <option value="voluntary">Voluntary Savings</option>
                  <option value="susu">Daily Susu Savings</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="initial_deposit">Opening Deposit (GHS)</Label>
                <Input
                  id="initial_deposit"
                  name="initial_deposit"
                  type="number"
                  min={0}
                  step="0.01"
                  defaultValue="0"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="open_method">Method</Label>
                <select
                  id="open_method"
                  name="payment_method"
                  defaultValue="cash"
                  className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
                >
                  <option value="cash">Cash</option>
                  <option value="mobile_money">Mobile Money</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="open_notes">Notes</Label>
                <Input
                  id="open_notes"
                  name="notes"
                  placeholder="Optional remark"
                />
              </div>
            </div>

            {openFeedback && (
              <div
                className={`rounded-lg px-3 py-2 text-sm ${
                  openFeedback.type === "success"
                    ? "bg-green-50 border border-green-200 text-green-800"
                    : "bg-red-50 border border-red-200 text-red-700"
                }`}
              >
                {openFeedback.text}
              </div>
            )}

            <Button
              type="submit"
              disabled={openLoading || clientsWithoutSavings.length === 0}
            >
              {openLoading ? "Opening..." : "Open Savings Account"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Deposit / Withdraw Voluntary Savings
          </CardTitle>
          <p className="text-xs text-gray-500">
            Withdrawals draw only from Available Savings. Held 10% loan collateral
            deposits stay protected until loan closure or 4+ paid weeks.
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleTx} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="tx_account_id">Savings Account *</Label>
              <select
                id="tx_account_id"
                name="account_id"
                required
                defaultValue=""
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
              >
                <option value="" disabled>
                  Select savings account...
                </option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.account_number} — {a.client_name} (Avail:{" "}
                    {formatCurrency(a.available_balance)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="tx_type">Action *</Label>
                <select
                  id="tx_type"
                  name="tx_type"
                  defaultValue="deposit"
                  className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
                >
                  <option value="deposit">Deposit (+)</option>
                  <option value="withdrawal">Withdraw (-)</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="tx_amount">Amount (GHS) *</Label>
                <Input
                  id="tx_amount"
                  name="amount"
                  type="number"
                  min={1}
                  step="0.01"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="tx_method">Method</Label>
                <select
                  id="tx_method"
                  name="payment_method"
                  defaultValue="cash"
                  className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
                >
                  <option value="cash">Cash</option>
                  <option value="mobile_money">Mobile Money</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="tx_notes">Notes</Label>
              <Input
                id="tx_notes"
                name="notes"
                placeholder="e.g. Daily market susu collection"
              />
            </div>

            {txFeedback && (
              <div
                className={`rounded-lg px-3 py-2 text-sm ${
                  txFeedback.type === "success"
                    ? "bg-green-50 border border-green-200 text-green-800"
                    : "bg-red-50 border border-red-200 text-red-700"
                }`}
              >
                {txFeedback.text}
              </div>
            )}

            <Button type="submit" disabled={txLoading || accounts.length === 0}>
              {txLoading ? "Posting..." : "Post Savings Transaction"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
