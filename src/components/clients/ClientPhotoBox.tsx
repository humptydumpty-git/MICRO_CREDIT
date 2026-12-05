"use client";

import { User } from "lucide-react";

interface Props {
  photoUrl: string | null;
  clientName: string;
  kycStatus: string;
}

export function ClientPhotoBox({ photoUrl, clientName, kycStatus }: Props) {
  const statusStyles: Record<string, string> = {
    approved: "bg-green-100 text-green-800 border-green-200",
    pending: "bg-yellow-100 text-yellow-800 border-yellow-200",
    under_review: "bg-blue-100 text-blue-800 border-blue-200",
    rejected: "bg-red-100 text-red-800 border-red-200",
  };

  return (
    <div className="flex flex-col items-center sm:items-start gap-2 shrink-0">
      <div className="w-32 h-40 rounded-xl border-2 border-teal-200 bg-gray-100 overflow-hidden shadow-sm flex items-center justify-center relative">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoUrl}
            alt={`${clientName} KYC portrait`}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-gray-400 p-3 text-center">
            <User className="w-10 h-10 mb-1" />
            <span className="text-[11px] font-medium">No KYC Photo</span>
          </div>
        )}
      </div>
      <span
        className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${
          statusStyles[kycStatus] || "bg-gray-100 text-gray-700 border-gray-200"
        }`}
      >
        KYC: {(kycStatus || "pending").replace("_", " ")}
      </span>
    </div>
  );
}
