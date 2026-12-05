"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { updateSystemGovernanceSettings } from "@/lib/actions/expenses";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function GovernanceSettingsCard({
  makerCheckerEnabled,
  branchManagerLimit,
}: {
  makerCheckerEnabled: boolean;
  branchManagerLimit: number;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    const res = await updateSystemGovernanceSettings(new FormData(e.currentTarget));
    setMsg(res.message);
    setLoading(false);
    if (res.success) router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-teal-700" />
          Maker–Checker &amp; Approval Tier Rules
        </CardTitle>
        <p className="text-xs text-gray-500">
          Enforce two-person separation of duties and require Super Admin approval
          above the Branch Manager limit.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="flex items-start gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              name="maker_checker_enabled"
              defaultChecked={makerCheckerEnabled}
              className="mt-1 h-4 w-4 rounded border-gray-300 text-teal-700 focus:ring-teal-600"
            />
            <span>
              <strong className="block text-gray-900">
                Enforce Maker–Checker Separation
              </strong>
              <span className="text-xs text-gray-500">
                The staff user who created a loan application cannot approve it.
              </span>
            </span>
          </label>

          <div className="space-y-1 max-w-xs">
            <Label htmlFor="branch_manager_approval_limit">
              Branch Manager / Admin Max Limit (GHS)
            </Label>
            <Input
              id="branch_manager_approval_limit"
              name="branch_manager_approval_limit"
              type="number"
              min={500}
              step="100"
              defaultValue={branchManagerLimit}
              required
            />
            <p className="text-[11px] text-gray-500">
              Loans above this principal require Super Admin approval.
            </p>
          </div>

          {msg && <p className="text-xs font-medium text-teal-800">{msg}</p>}

          <Button type="submit" disabled={loading}>
            {loading ? "Saving Rules..." : "Save Governance Rules"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
