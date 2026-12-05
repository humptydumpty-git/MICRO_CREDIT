"use client";

import { useState } from "react";
import Link from "next/link";
import { signUp } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { HumpLogoMark, SiteFooter } from "@/components/layout/SiteFooter";

export default function SignupPage() {
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    const formData = new FormData(e.currentTarget);
    const result = await signUp({ success: false, message: "" }, formData);
    if (result && !result.success) {
      setError(result.message);
    } else if (result?.message) {
      setMessage(result.message);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-teal-50 via-white to-amber-50">
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-5">
          <div className="text-center">
            <Link href="/" className="inline-flex items-center gap-2">
              <HumpLogoMark className="w-10 h-10" />
              <span className="font-bold text-xl text-teal-950">Hump Credit</span>
            </Link>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Staff Registration</CardTitle>
              <CardDescription>
                For Hump Credit staff only. Clients cannot create their own accounts — a
                Loan Officer registers them and their login activates once their loan is
                disbursed.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="full_name">Full Name</Label>
                  <Input
                    id="full_name"
                    name="full_name"
                    placeholder="Kwame Mensah"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="kwame@humpcredit.com"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    placeholder="024XXXXXXX"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">Staff Role</Label>
                  <select
                    id="role"
                    name="role"
                    defaultValue="loan_officer"
                    className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="loan_officer">Loan Officer</option>
                    <option value="collector">Collector / Field Agent</option>
                    <option value="branch_manager">Branch Manager</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <PasswordInput
                    id="password"
                    name="password"
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    required
                  />
                </div>

                {error && (
                  <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                    {error}
                  </div>
                )}

                {message && (
                  <div className="rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-sm text-green-700">
                    {message}
                  </div>
                )}

                <Button type="submit" className="w-full min-h-[44px]" disabled={loading}>
                  {loading ? "Creating account..." : "Create Staff Account"}
                </Button>
              </form>

              <p className="text-center text-sm text-gray-600 mt-4">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="text-teal-700 font-medium hover:underline"
                >
                  Sign in
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
}
