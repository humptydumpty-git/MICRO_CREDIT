"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createStaffUser } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

export function CreateStaffForm() {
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
    const res = await createStaffUser(new FormData(form));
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
        <CardTitle className="text-base">Add Staff / Manager Account</CardTitle>
        <p className="text-xs text-gray-500">
          Any account created here forces the staff member to change their password on
          first login.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="staff_full_name">Full Name *</Label>
              <Input
                id="staff_full_name"
                name="full_name"
                placeholder="e.g. Samuel Adjei"
                required
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="staff_email">Email *</Label>
              <Input
                id="staff_email"
                name="email"
                type="email"
                placeholder="samuel@humpcredit.com"
                required
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="staff_phone">Phone *</Label>
              <Input
                id="staff_phone"
                name="phone"
                type="tel"
                placeholder="024XXXXXXX"
                required
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="staff_role">Role *</Label>
              <select
                id="staff_role"
                name="role"
                defaultValue="loan_officer"
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
              >
                <option value="loan_officer">Loan Officer</option>
                <option value="collector">Collector / Field Agent</option>
                <option value="branch_manager">Branch Manager</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="staff_password">Temporary First-Login Password *</Label>
            <PasswordInput
              id="staff_password"
              name="password"
              minLength={6}
              placeholder="Minimum 6 characters"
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
            {loading ? "Creating user..." : "Create Staff User"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
