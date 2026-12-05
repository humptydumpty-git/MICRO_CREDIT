"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createLoanGroup } from "@/lib/actions/groups";
import type { ClientRecord } from "@/types/database";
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
  clients: ClientRecord[];
  officers: OfficerOption[];
  currentUserId: string;
}

export function CreateGroupForm({ clients, officers, currentUserId }: Props) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [headClientId, setHeadClientId] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const toggleMember = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        const next = prev.filter((x) => x !== id);
        if (headClientId === id) setHeadClientId("");
        return next;
      }
      if (prev.length >= 7) return prev;
      return [...prev, id];
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);

    const formData = new FormData(e.currentTarget);
    selectedIds.forEach((id) => formData.append("member_ids", id));

    const res = await createLoanGroup(formData);
    setFeedback({ type: res.success ? "success" : "error", text: res.message });
    setLoading(false);

    if (res.success && res.groupId) {
      router.push(`/dashboard/groups/${res.groupId}`);
      router.refresh();
    }
  };

  const selectedClients = clients.filter((c) => selectedIds.includes(c.id));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">
          Create Loan Group (5 to 7 Members • Mutual Guarantee)
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="group_name">Group Name *</Label>
              <Input
                id="group_name"
                name="name"
                placeholder="e.g. Makola Market Traders Group A"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="officer_id">Assigned Loan Officer *</Label>
              <select
                id="officer_id"
                name="officer_id"
                defaultValue={currentUserId}
                required
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
              >
                {officers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.full_name || o.email} ({o.role.replace("_", " ")})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>
                Select Members ({selectedIds.length} selected — min 5, max 7) *
              </Label>
              <span
                className={`text-xs font-medium ${
                  selectedIds.length >= 5 && selectedIds.length <= 7
                    ? "text-green-700"
                    : "text-amber-700"
                }`}
              >
                {selectedIds.length < 5
                  ? `Need ${5 - selectedIds.length} more`
                  : "Valid group size"}
              </span>
            </div>

            {clients.length === 0 ? (
              <p className="text-sm text-gray-500">
                Register at least 5 clients first to form a group.
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto border rounded-xl p-3 bg-gray-50">
                {clients.map((c) => {
                  const checked = selectedIds.includes(c.id);
                  const disabled = !checked && selectedIds.length >= 7;
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center gap-2.5 rounded-lg border p-2.5 text-sm cursor-pointer transition ${
                        checked
                          ? "bg-teal-50 border-teal-300 text-teal-950"
                          : "bg-white border-gray-200"
                      } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => toggleMember(c.id)}
                        className="rounded text-teal-700"
                      />
                      <div className="min-w-0">
                        <p className="font-medium truncate">{c.full_name}</p>
                        <p className="text-xs text-gray-500 truncate">{c.phone}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="head_client_id">Group Head (must be a member) *</Label>
              <select
                id="head_client_id"
                name="head_client_id"
                value={headClientId}
                onChange={(e) => setHeadClientId(e.target.value)}
                required
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
              >
                <option value="" disabled>
                  Select Group Head from chosen members...
                </option>
                {selectedClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.phone})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">Group Notes (optional)</Label>
              <Input
                id="notes"
                name="notes"
                placeholder="Meeting day / location"
              />
            </div>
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

          <Button
            type="submit"
            disabled={loading || selectedIds.length < 5 || selectedIds.length > 7}
            className="min-h-[44px]"
          >
            {loading ? "Creating group..." : "Create Loan Group"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
