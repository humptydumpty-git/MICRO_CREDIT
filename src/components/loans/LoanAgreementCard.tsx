"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileSignature, Printer } from "lucide-react";
import { signLoanAgreement } from "@/lib/actions/loans";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Props {
  loanId: string;
  agreementText: string;
  status: string;
  signedAt: string | null;
}

export function LoanAgreementCard({
  loanId,
  agreementText,
  status,
  signedAt,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSign = async () => {
    setLoading(true);
    setFeedback(null);
    const res = await signLoanAgreement(loanId);
    setFeedback(res.message);
    setLoading(false);
    if (res.success) router.refresh();
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-base">Loan Agreement &amp; E-Signature</CardTitle>
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
            status === "signed"
              ? "bg-green-100 text-green-800"
              : "bg-amber-100 text-amber-800"
          }`}
        >
          {status === "signed" ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" /> Signed
            </>
          ) : (
            "Pending Signature"
          )}
        </span>
      </CardHeader>
      <CardContent className="space-y-3">
        <pre className="whitespace-pre-wrap rounded-lg bg-gray-50 border p-3 text-xs text-gray-700 font-sans leading-relaxed">
          {agreementText}
        </pre>

        {signedAt && (
          <p className="text-xs text-green-700 font-medium">
            Digitally accepted on {new Date(signedAt).toLocaleString()}
          </p>
        )}

        {feedback && <p className="text-xs text-teal-700">{feedback}</p>}

        <div className="flex flex-wrap gap-2">
          {status !== "signed" && (
            <Button
              type="button"
              size="sm"
              onClick={handleSign}
              disabled={loading}
              className="gap-1.5"
            >
              <FileSignature className="w-4 h-4" />
              {loading ? "Signing..." : "Accept & Sign Agreement"}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handlePrint}
            className="gap-1.5"
          >
            <Printer className="w-4 h-4" />
            Print / Save PDF
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
