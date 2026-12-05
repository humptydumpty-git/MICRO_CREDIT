"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import { changeMyPassword } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await changeMyPassword(
      { success: false, message: "" },
      new FormData(e.currentTarget)
    );
    if (res && !res.success) {
      setError(res.message);
      setLoading(false);
    }
  };

  return (
    <Card className="max-w-md mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-teal-700" />
          {forced ? "Password Change Required" : "Change My Password"}
        </CardTitle>
        <CardDescription>
          {forced
            ? "Your account was created or reset by an Admin / Super Admin. Please set a new personal password before continuing."
            : "Update your account password anytime to keep your profile secure."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="new_password">New Password *</Label>
            <PasswordInput
              id="new_password"
              name="new_password"
              minLength={6}
              placeholder="Minimum 6 characters"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm_password">Confirm New Password *</Label>
            <PasswordInput
              id="confirm_password"
              name="confirm_password"
              minLength={6}
              placeholder="Re-enter new password"
              required
            />
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <Button type="submit" className="w-full min-h-[44px]" disabled={loading}>
            {loading ? "Updating Password..." : "Save New Password"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
