"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { createBranch } from "@/lib/actions/branches";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface BranchItem {
  id: string;
  name: string;
  code: string;
  location: string | null;
  phone: string | null;
  manager?: { full_name: string | null; email: string | null } | null;
}

interface StaffItem {
  id: string;
  full_name: string | null;
  email: string | null;
}

export function BranchManagerCard({
  branches,
  managers,
}: {
  branches: BranchItem[];
  managers: StaffItem[];
}) {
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
    const res = await createBranch(new FormData(form));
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
        <CardTitle className="text-base flex items-center gap-2">
          <Building2 className="w-4 h-4 text-teal-700" />
          Multi-Branch Management ({branches.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="divide-y text-sm">
          {branches.map((b) => (
            <div key={b.id} className="py-2 flex flex-wrap justify-between gap-2">
              <div>
                <p className="font-semibold text-gray-900">
                  {b.name}{" "}
                  <span className="text-xs font-mono bg-gray-100 px-1.5 py-0.5 rounded">
                    {b.code}
                  </span>
                </p>
                <p className="text-xs text-gray-500">
                  {b.location || "No location"} {b.phone ? `• ${b.phone}` : ""}
                </p>
              </div>
              <span className="text-xs text-gray-600">
                Mgr: {b.manager?.full_name || "Unassigned"}
              </span>
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="border-t pt-4 space-y-3">
          <p className="text-xs font-semibold uppercase text-gray-500">
            Add New Branch
          </p>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="b_name">Branch Name *</Label>
              <Input id="b_name" name="name" placeholder="Kumasi Adum Branch" required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="b_code">Branch Code *</Label>
              <Input id="b_code" name="code" placeholder="KUM-002" required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="b_loc">Location</Label>
              <Input id="b_loc" name="location" placeholder="Adum, Kumasi" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="b_mgr">Branch Manager</Label>
              <select
                id="b_mgr"
                name="manager_id"
                defaultValue=""
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
              >
                <option value="">Unassigned</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name || m.email}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {feedback && (
            <div
              className={`rounded-lg px-3 py-2 text-xs ${
                feedback.type === "success"
                  ? "bg-green-50 border border-green-200 text-green-800"
                  : "bg-red-50 border border-red-200 text-red-700"
              }`}
            >
              {feedback.text}
            </div>
          )}

          <Button type="submit" size="sm" disabled={loading}>
            {loading ? "Adding branch..." : "Add Branch"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
