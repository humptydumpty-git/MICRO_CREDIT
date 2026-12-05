import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { updateClientKycStatus } from "@/lib/actions/clients";
import { formatCurrency } from "@/lib/calculations/loan";
import { computeBorrowerCreditScore } from "@/lib/calculations/creditScore";
import {
  canApproveLoans,
  canCreateClient,
  isAdminOrManager,
  isStaff,
  normalizeRole,
} from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { ClientDocumentsPanel } from "@/components/clients/ClientDocumentsPanel";
import { KycNotesForm } from "@/components/clients/KycNotesForm";
import { ReassignOfficerForm } from "@/components/clients/ReassignOfficerForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!isStaff(role)) redirect("/dashboard");

  const supabase = await createClient();

  const [
    { data: client },
    { data: documents },
    { data: loans },
    { data: applications },
    { data: savingsAccount },
    { data: officers },
  ] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("documents")
      .select("*")
      .eq("client_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("loans")
      .select("*")
      .eq("client_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("loan_applications")
      .select("*")
      .eq("client_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("mc_savings_accounts")
      .select("*")
      .eq("client_id", id)
      .maybeSingle(),
    isAdminOrManager(role)
      ? supabase
          .from("profiles")
          .select("id, full_name, email, role")
          .in("role", ["super_admin", "admin", "branch_manager", "loan_officer", "collector"])
          .order("full_name", { ascending: true })
      : Promise.resolve({ data: [] }),
  ]);

  if (!client) notFound();

  const loanIds = (loans || []).map((l) => l.id);
  const { data: loanSchedules } = loanIds.length
    ? await supabase
        .from("repayment_schedules")
        .select("loan_id, due_date, status, paid_at")
        .in("loan_id", loanIds)
    : { data: [] };

  const creditScore = computeBorrowerCreditScore(loans || [], loanSchedules || []);

  const docsWithUrls = await Promise.all(
    (documents || []).map(async (doc) => {
      const { data } = await supabase.storage
        .from("kyc-documents")
        .createSignedUrl(doc.file_path, 3600);
      return { ...doc, signedUrl: data?.signedUrl || null };
    })
  );

  // Determine KYC Portrait photo (prefer client.photo_path, fallback to latest doc_type === 'photo')
  let initialPhotoUrl: string | null = null;
  if (client.photo_path) {
    const { data } = await supabase.storage
      .from("kyc-documents")
      .createSignedUrl(client.photo_path, 3600);
    initialPhotoUrl = data?.signedUrl || null;
  } else {
    const photoDoc = docsWithUrls.find((d) => d.doc_type === "photo");
    initialPhotoUrl = photoDoc?.signedUrl || null;
  }

  async function approveAction() {
    "use server";
    await updateClientKycStatus(id, "approved");
  }

  async function rejectAction() {
    "use server";
    await updateClientKycStatus(id, "rejected");
  }

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="clients"
      />

      <main className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/dashboard/clients"
            className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Clients
          </Link>

          {canApproveLoans(role) && (
            <div className="flex flex-wrap gap-2">
              <form action={approveAction}>
                <Button type="submit" size="sm" variant="outline" className="gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                  Approve KYC
                </Button>
              </form>
              <form action={rejectAction}>
                <Button type="submit" size="sm" variant="destructive" className="gap-1.5">
                  <XCircle className="w-4 h-4" />
                  Reject KYC
                </Button>
              </form>
            </div>
          )}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>{client.full_name}</CardTitle>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Client Portal Hub • Login Name: <strong>{client.full_name}</strong>
                  </p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                    client.kyc_status === "approved"
                      ? "bg-green-100 text-green-800"
                      : client.kyc_status === "rejected"
                      ? "bg-red-100 text-red-800"
                      : "bg-yellow-100 text-yellow-800"
                  }`}
                >
                  KYC: {client.kyc_status}
                </span>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 text-sm">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <span className="text-gray-500 block text-xs">Phone</span>
                  <span className="font-medium">{client.phone}</span>
                </div>
                <div>
                  <span className="text-gray-500 block text-xs">
                    Ghana Card / National ID
                  </span>
                  <span className="font-mono font-medium">
                    {client.national_id || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block text-xs">Occupation</span>
                  <span className="font-medium">{client.occupation || "—"}</span>
                </div>
                <div>
                  <span className="text-gray-500 block text-xs">Monthly Income</span>
                  <span className="font-medium">
                    {client.monthly_income
                      ? formatCurrency(Number(client.monthly_income))
                      : "—"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block text-xs">Form Fee Paid</span>
                  <span className="font-medium">
                    {formatCurrency(Number(client.form_fee || 0))}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block text-xs">Email</span>
                  <span className="font-medium">{client.email || "—"}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-gray-500 block text-xs">Address</span>
                  <span className="font-medium">{client.address || "—"}</span>
                </div>
              </div>

              {isAdminOrManager(role) && officers && officers.length > 0 && (
                <ReassignOfficerForm
                  clientId={client.id}
                  currentOfficerId={client.assigned_officer_id}
                  officers={officers}
                />
              )}

              {canCreateClient(role) && (
                <KycNotesForm
                  clientId={client.id}
                  currentStatus={client.kyc_status}
                  initialNotes={client.kyc_notes || ""}
                />
              )}

              <div className="border-t pt-4 grid sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Borrower Credit Tier</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${creditScore.badgeClass}`}
                    >
                      {creditScore.tier} ({creditScore.score}/100)
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 mt-1.5">
                    On-time rate: <strong>{creditScore.onTimeRate}%</strong> • Closed
                    loans: <strong>{creditScore.completedLoans}</strong> • Suggested limit:{" "}
                    <strong>{formatCurrency(creditScore.recommendedLimit)}</strong>
                  </p>
                </div>

                <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-teal-900 font-medium">
                      Savings Wallet
                    </span>
                    {savingsAccount ? (
                      <Link
                        href={`/dashboard/savings/${savingsAccount.id}/statement`}
                        className="text-[11px] font-semibold text-teal-700 hover:underline"
                      >
                        {savingsAccount.account_number} (Passbook)
                      </Link>
                    ) : (
                      <Link
                        href="/dashboard/savings"
                        className="text-[11px] font-semibold text-teal-700 hover:underline"
                      >
                        Open Optional Savings
                      </Link>
                    )}
                  </div>
                  {savingsAccount ? (
                    <p className="text-xs text-gray-700 mt-1.5">
                      Available:{" "}
                      <strong className="text-emerald-700">
                        {formatCurrency(Number(savingsAccount.available_balance || 0))}
                      </strong>{" "}
                      • Locked 10% Deposit:{" "}
                      <strong className="text-amber-700">
                        {formatCurrency(Number(savingsAccount.locked_deposit_balance || 0))}
                      </strong>
                    </p>
                  ) : (
                    <p className="text-xs text-gray-500 mt-1.5">
                      No savings account yet (auto-created if a loan is approved).
                    </p>
                  )}
                </div>
              </div>

              <div className="border-t pt-4">
                <p className="font-semibold text-gray-800 mb-2">
                  Loan Applications ({(applications || []).length})
                </p>
                {!applications || applications.length === 0 ? (
                  <p className="text-gray-500 text-xs">No loan applications yet.</p>
                ) : (
                  <div className="space-y-2 mb-4">
                    {applications.map((a) => (
                      <Link
                        key={a.id}
                        href={`/dashboard/loans/${a.id}`}
                        className="flex items-center justify-between p-3 rounded-lg border hover:bg-gray-50"
                      >
                        <div>
                          <span className="font-medium">
                            {formatCurrency(Number(a.principal))}
                          </span>
                          <span className="text-xs text-gray-500 ml-2 capitalize">
                            {a.status.replace("_", " ")}
                          </span>
                        </div>
                        <span className="text-xs text-teal-700 font-medium">
                          Open Application
                        </span>
                      </Link>
                    ))}
                  </div>
                )}

                <p className="font-semibold text-gray-800 mb-2">
                  Active / Closed Loans ({(loans || []).length})
                </p>
                {!loans || loans.length === 0 ? (
                  <p className="text-gray-500 text-xs">No disbursed loans yet.</p>
                ) : (
                  <div className="space-y-2">
                    {loans.map((l) => (
                      <Link
                        key={l.id}
                        href={`/dashboard/loans/${l.id}`}
                        className="flex items-center justify-between p-3 rounded-lg border hover:bg-gray-50"
                      >
                        <div>
                          <span className="font-medium">
                            {formatCurrency(Number(l.principal))}
                          </span>
                          <span className="text-xs text-gray-500 ml-2 capitalize">
                            ({l.status})
                          </span>
                        </div>
                        <span className="text-sm font-semibold text-teal-700">
                          Balance: {formatCurrency(Number(l.outstanding_balance))}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <ClientDocumentsPanel
            clientId={client.id}
            clientName={client.full_name}
            kycStatus={client.kyc_status}
            initialPhotoUrl={initialPhotoUrl}
            documents={docsWithUrls}
            canUpload={canCreateClient(role)}
          />
        </div>
      </main>
    </>
  );
}
