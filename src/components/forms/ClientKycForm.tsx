"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClientRecord } from "@/lib/actions/clients";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface OfficerOption {
  id: string;
  full_name: string | null;
  email: string | null;
  role: string;
}

interface Props {
  officers?: OfficerOption[];
  canAssignOfficer?: boolean;
}

export function ClientKycForm({ officers = [], canAssignOfficer = false }: Props) {
  const router = useRouter();
  const [nationalId, setNationalId] = useState("");
  const [phone, setPhone] = useState("");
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
        <CardTitle className="text-lg">Client &amp; KYC Registration</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="full_name">Full Name (Unique, min. 2 names) *</Label>
              <Input
                id="full_name"
                name="full_name"
                placeholder="e.g. Ama Akosua Mensah"
                required
              />
              <p className="text-[11px] text-gray-500">
                Also used for Client Portal login. Must be unique across all clients.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone">Mobile Number (Unique) *</Label>
              <Input
                id="phone"
                name="phone"
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^0-9+]/g, ""))}
                placeholder="024XXXXXXX"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="national_id">
                Ghana Card / ID Number (Numbers Only, Unique) *
              </Label>
              <Input
                id="national_id"
                name="national_id"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6,20}"
                value={nationalId}
                onChange={(e) =>
                  setNationalId(e.target.value.replace(/[^0-9]/g, ""))
                }
                placeholder="Digits only e.g. 1234567890"
                required
              />
              <p className="text-[11px] text-gray-500">
                Digits only (no letters or hyphens). Serves as the client&apos;s portal password.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email (optional)</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="client@example.com"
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

            <div className="space-y-1.5">
              <Label htmlFor="form_fee">Registration / Form Fee Paid (GHS)</Label>
              <Input
                id="form_fee"
                name="form_fee"
                type="number"
                min={0}
                step="0.01"
                defaultValue="0"
                placeholder="e.g. 20.00"
              />
            </div>

            {canAssignOfficer && officers.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="assigned_officer_id">Assign to Staff Officer</Label>
                <select
                  id="assigned_officer_id"
                  name="assigned_officer_id"
                  defaultValue=""
                  className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
                >
                  <option value="">Assign to me (default)</option>
                  {officers.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.full_name || o.email} ({o.role.replace("_", " ")})
                    </option>
                  ))}
                </select>
              </div>
            )}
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

          <Button type="submit" disabled={loading} className="w-full sm:w-auto min-h-[44px]">
            {loading ? "Saving client..." : "Register Client & Provision Portal"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
