"use client";

import { useState } from "react";
import Link from "next/link";
import { clientPortalSignIn, signIn } from "@/lib/actions/auth";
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
import { GhanaCardInput } from "@/components/ui/ghana-card-input";
import { Label } from "@/components/ui/label";
import { HumpLogoMark, SiteFooter } from "@/components/layout/SiteFooter";
import { AnimatedPeopleBackground } from "@/components/layout/AnimatedPeopleBackground";

export default function LoginPage() {
  const [mode, setMode] = useState<"staff" | "client">("staff");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showForgotNote, setShowForgotNote] = useState(false);

  const handleStaffSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const result = await signIn(
      { success: false, message: "" },
      new FormData(e.currentTarget)
    );
    if (result && !result.success) {
      setError(result.message);
      setLoading(false);
    }
  };

  const handleClientSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const result = await clientPortalSignIn(
      { success: false, message: "" },
      new FormData(e.currentTarget)
    );
    if (result && !result.success) {
      setError(result.message);
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col">
      <AnimatedPeopleBackground />

      <div className="relative z-10 flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-5">
          <div className="text-center">
            <Link href="/" className="inline-flex items-center gap-2 bg-white/80 backdrop-blur-sm px-4 py-2 rounded-full border border-white/80 shadow-sm">
              <HumpLogoMark className="w-9 h-9" />
              <span className="font-bold text-xl text-teal-950">Hump Credit</span>
            </Link>
          </div>

          <Card className="bg-white/92 backdrop-blur-md shadow-lg">
            <CardHeader>
              <CardTitle>Sign In</CardTitle>
              <CardDescription>
                Choose Staff Login or Client Portal Login
              </CardDescription>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode("staff");
                    setError(null);
                  }}
                  className={`py-2 px-3 rounded-lg text-sm font-medium border transition ${
                    mode === "staff"
                      ? "bg-teal-700 text-white border-teal-700"
                      : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  Staff Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("client");
                    setError(null);
                  }}
                  className={`py-2 px-3 rounded-lg text-sm font-medium border transition ${
                    mode === "client"
                      ? "bg-teal-700 text-white border-teal-700"
                      : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  Client Portal
                </button>
              </div>
            </CardHeader>

            <CardContent>
              {mode === "staff" ? (
                <form onSubmit={handleStaffSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Staff Email</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="officer@humpcredit.com"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Password</Label>
                      <button
                        type="button"
                        onClick={() => setShowForgotNote((v) => !v)}
                        className="text-xs text-teal-700 hover:underline font-medium"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <PasswordInput
                      id="password"
                      name="password"
                      placeholder="••••••••"
                      required
                    />
                  </div>

                  {showForgotNote && (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs text-amber-900">
                      <strong>Password Reset Required:</strong> If you forgot your
                      password, please contact your <strong>Admin</strong> or{" "}
                      <strong>Super Admin</strong>. They will reset your account and issue
                      a temporary password requiring you to set a new password upon login.
                    </div>
                  )}

                  {error && (
                    <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                      {error}
                    </div>
                  )}

                  <Button type="submit" className="w-full min-h-[44px]" disabled={loading}>
                    {loading ? "Signing in..." : "Sign In as Staff"}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleClientSubmit} className="space-y-4">
                  <div className="rounded-lg bg-teal-50 border border-teal-200 px-3 py-2 text-xs text-teal-900">
                    Clients cannot self-register. Your Client Portal becomes active only
                    after your loan has been <strong>approved and disbursed</strong>. Log
                    in using your registered <strong>Full Name</strong> and{" "}
                    <strong>Ghana Card</strong>.
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="full_name">Full Name (Two Names) *</Label>
                    <Input
                      id="full_name"
                      name="full_name"
                      placeholder="e.g. Ama Mensah"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="national_id">
                      Ghana Card Number (Password) *
                    </Label>
                    <GhanaCardInput
                      id="national_id"
                      name="national_id"
                      required
                      secretToggle
                    />
                  </div>

                  {error && (
                    <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                      {error}
                    </div>
                  )}

                  <Button type="submit" className="w-full min-h-[44px]" disabled={loading}>
                    {loading ? "Verifying..." : "Open Client Portal"}
                  </Button>
                </form>
              )}

              <p className="text-center text-xs text-gray-500 mt-4">
                Staff accounts are created by an Admin or Super Admin.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="relative z-10">
        <SiteFooter />
      </div>
    </div>
  );
}
