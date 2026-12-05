"use client";

import { useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import { ClientPhotoBox } from "@/components/clients/ClientPhotoBox";
import { DocumentUploadForm } from "@/components/documents/DocumentUploadForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface DocItem {
  id: string;
  doc_type: string;
  file_path: string;
  created_at: string;
  signedUrl: string | null;
}

interface Props {
  clientId: string;
  clientName: string;
  kycStatus: string;
  initialPhotoUrl: string | null;
  documents: DocItem[];
  canUpload: boolean;
}

export function ClientDocumentsPanel({
  clientId,
  clientName,
  kycStatus,
  initialPhotoUrl,
  documents,
  canUpload,
}: Props) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(initialPhotoUrl);

  return (
    <div className="space-y-6">
      {/* KYC Portrait Box */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">KYC Client Portrait</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row items-center gap-4">
          <ClientPhotoBox
            photoUrl={photoUrl}
            clientName={clientName}
            kycStatus={kycStatus}
          />
          <div className="text-xs text-gray-500 space-y-1 text-center sm:text-left">
            <p className="font-medium text-gray-800">{clientName}</p>
            <p>
              Upload or take a photo with &ldquo;Client Passport Photo (KYC Box)&rdquo; selected
              to display and update this portrait immediately.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Documents & Upload/Camera */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            KYC Documents ({documents.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {documents.length === 0 ? (
            <p className="text-sm text-gray-500 mb-4">No documents uploaded yet.</p>
          ) : (
            <ul className="space-y-2.5 mb-4">
              {documents.map((d) => (
                <li
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-sm border-b pb-2.5 last:border-0"
                >
                  <div className="min-w-0">
                    <span className="font-medium capitalize block">
                      {d.doc_type.replace(/_/g, " ")}
                    </span>
                    <span className="text-gray-500 text-xs">
                      {new Date(d.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {d.signedUrl && (
                      <a
                        href={d.signedUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50"
                      >
                        <ExternalLink className="w-3 h-3" />
                        View
                      </a>
                    )}
                    <a
                      href={`/api/documents/${d.id}/download`}
                      className="inline-flex items-center gap-1 rounded-md bg-teal-50 border border-teal-200 px-2.5 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100"
                    >
                      <Download className="w-3 h-3" />
                      Download
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {canUpload && (
            <DocumentUploadForm
              clientId={clientId}
              onPhotoUploaded={(url) => setPhotoUrl(url)}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
