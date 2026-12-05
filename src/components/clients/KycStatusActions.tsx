"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateClientKycStatus } from "@/lib/actions/clients";
import type { KycStatus } from "@/types/database";
import { Button } from "@/components/ui/button";

interface Props {
  clientId: string;
  currentStatus: string;
}

export function KycStatusActions({ clientId, currentStatus }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleUpdate = async (status: KycStatus) => {
    setLoading(status);
    setMessage(null);
    const res = await updateClientKycStatus(clientId, status);
    setMessage(res.message);
    setLoading(null);
    if (res.success) router.refresh();
  };

  return (
    <div className="border-t pt-4 space-y-2">
      <p className="text-xs font-medium text-gray-500 uppercase">KYC Review</p>
      <div className="flex flex-wrap gap-2">
        {currentStatus !== "under_review" && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading !== null}
            onClick={() => handleUpdate("under_review")}
          >
            Mark Under Review
          </Button>
        )}
        {currentStatus !== "approved" && (
          <Button
            type="button"
            size="sm"
            disabled={loading !== null}
            onClick={() => handleUpdate("approved")}
          >
            Approve KYC
          </Button>
        )}
        {currentStatus !== "rejected" && (
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={loading !== null}
            onClick={() => handleUpdate("rejected")}
          >
            Reject KYC
          </Button>
        )}
      </div>
      {message && <p className="text-xs text-teal-700">{message}</p>}
    </div>
  );
}
