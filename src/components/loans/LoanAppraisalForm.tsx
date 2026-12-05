"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveLoanAppraisal } from "@/lib/actions/loans";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

interface Props {
  applicationId: string;
  initialNotes: string;
  initialRiskFlag: string;
}

export function LoanAppraisalForm({
  applicationId,
  initialNotes,
  initialRiskFlag,
}: Props) {
  const router = useRouter();
  const [notes, setNotes] = useState(initialNotes);
  const [riskFlag, setRiskFlag] = useState(initialRiskFlag || "low");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    const res = await saveLoanAppraisal(applicationId, notes, riskFlag);
    setMsg(res.message);
    setLoading(false);
    if (res.success) router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Credit Appraisal &amp; Risk Flag</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="risk_flag">Risk Assessment Level</Label>
            <select
              id="risk_flag"
              value={riskFlag}
              onChange={(e) => setRiskFlag(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
            >
              <option value="low">Low Risk — Verified Cashflow &amp; Guarantor</option>
              <option value="medium">Medium Risk — Monitor Closely</option>
              <option value="high">High Risk — Escalate to Branch Manager</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="appraisal_notes">Officer Appraisal Notes</Label>
            <textarea
              id="appraisal_notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Document site visit observations, business turnover, and guarantor verification..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          {msg && <p className="text-xs text-teal-700 font-medium">{msg}</p>}
          <Button type="submit" size="sm" variant="outline" disabled={loading}>
            {loading ? "Saving..." : "Save Appraisal Notes"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
