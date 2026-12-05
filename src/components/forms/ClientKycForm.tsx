"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClientRecord } from "@/lib/actions/clients";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ClientKycForm() {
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

    const formData = new FormData(e.currentTarget);
    const res = await createClientRecord(formData);
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(false);

    if (res.success && res.clientId) {
      router.push(`/dashboard/clients/${res.clientId}`);
      router.refresh();
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Client & KYC Details</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="full_name">Full Name *</Label>
              <Input
                id="full_name"
                name="full_name"
                placeholder="e.g. Ama Mensah"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone Number *</Label>
              <Input
                id="phone"
                name="phone"
                type="tel"
                placeholder="024XXXXXXX"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="client@example.com"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="national_id">National ID / Ghana Card *</Label>
              <Input
                id="national_id"
                name="national_id"
                placeholder="GHA-XXXXXXXXX-X"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="occupation">Occupation *</Label>
              <Input
                id="occupation"
                name="occupation"
                placeholder="e.g. Trader, Seamstress"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="monthly_income">Monthly Income (GHS)</Label>
              <Input
                id="monthly_income"
                name="monthly_income"
                type="number"
                min={0}
                step="0.01"
                placeholder="0.00"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="address">Residential / Business Address *</Label>
            <Input
              id="address"
              name="address"
              placeholder="House No., Street, Area, City"
              required
            />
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
            {loading ? "Saving client..." : "Register Client"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
