"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { uploadKycDocument } from "@/lib/actions/documents";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

interface Props {
  clientId: string;
}

export function DocumentUploadForm({ clientId }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const formData = new FormData(e.currentTarget);
    formData.set("client_id", clientId);

    const result = await uploadKycDocument(formData);
    setMessage({ type: result.success ? "success" : "error", text: result.message });
    setLoading(false);

    if (result.success) {
      (e.target as HTMLFormElement).reset();
      router.refresh();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 border-t pt-4">
      <p className="text-sm font-medium text-gray-700">Upload Document</p>

      <div className="space-y-1">
        <Label htmlFor="doc_type">Document Type</Label>
        <select
          id="doc_type"
          name="doc_type"
          required
          className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
        >
          <option value="national_id">National ID / Ghana Card</option>
          <option value="photo">Passport Photo</option>
          <option value="proof_of_address">Proof of Address</option>
          <option value="other">Other</option>
        </select>
      </div>

      <div className="space-y-1">
        <Label htmlFor="file">File (JPEG, PNG, WebP, PDF — max 5MB)</Label>
        <input
          id="file"
          name="file"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          required
          className="block w-full text-sm text-gray-500 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-teal-50 file:text-teal-700 file:font-medium"
        />
      </div>

      {message && (
        <div className={`rounded-lg px-3 py-2 text-sm ${
          message.type === "success"
            ? "bg-green-50 border border-green-200 text-green-800"
            : "bg-red-50 border border-red-200 text-red-700"
        }`}>
          {message.text}
        </div>
      )}

      <Button type="submit" size="sm" disabled={loading}>
        {loading ? "Uploading..." : "Upload Document"}
      </Button>
    </form>
  );
}
