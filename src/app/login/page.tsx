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
import { Label } from "@/components/ui/label";
import { SiteFooter } from "@/components/layout/SiteFooter";

export default function LoginPage() {
  const [mode, setMode] = useState<"staff" | "client">("staff");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [ghanaCard, setGhanaCard] = useState("");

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
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-teal-50 via-white to-amber-50">
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-5">
          <div className="text-center">
            <Link href="/" className="inline-flex items-center gap-2">
              <div className="w-10 h-10 rounded-lg bg-teal-700 flex items-center justify-center text-white font-bold text-xl">
                H
              </div>
              <span className="font-bold text-xl text-teal-950">Hump Credit</span>
            </Link>
          </div>

          <Card>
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
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      placeholder="••••••••"
                      required
                    />
                  </div>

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
                    Clients log in using their registered <strong>Full Name</strong> (at least
                    two names) and their <strong>Ghana Card / ID digits</strong> as password.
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
                      Ghana Card Number (Digits Only) *
                    </Label>
                    <Input
                      id="national_id"
                      name="national_id"
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]{6,20}"
                      value={ghanaCard}
                      onChange={(e) =>
                        setGhanaCard(e.target.value.replace(/[^0-9]/g, ""))
                      }
                      placeholder="Digits only — no letters or hyphens"
                      required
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

              <p className="text-center text-sm text-gray-600 mt-4">
                New staff member?{" "}
                <Link
                  href="/signup"
                  className="text-teal-700 font-medium hover:underline"
                >
                  Create staff account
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
