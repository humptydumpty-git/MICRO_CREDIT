import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { getClientDocuments, getDocumentSignedUrl } from "@/lib/actions/documents";
import { formatCurrency } from "@/lib/calculations/loan";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DocumentUploadForm } from "@/components/documents/DocumentUploadForm";
import { KycStatusActions } from "@/components/clients/KycStatusActions";
import { canManageClients } from "@/lib/utils/roles";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ClientDetailPage({ params }: PageProps) {
  const { id } = await params;
  const current = await getCurrentUser();
  const profile = current?.profile;
  const supabase = await createClient();

  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("id", id)
    .single();

  if (!client) notFound();

  const { data: documents } = await getClientDocuments(id);
  const docsWithUrls = await Promise.all(
    (documents || []).map(async (d) => ({
      ...d,
      signedUrl: await getDocumentSignedUrl(d.file_path),
    }))
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader userName={profile?.full_name} userRole={profile?.role} active="clients" />

      <main className="max-w-4xl mx-auto px-4 py-8">
        <Link href="/dashboard/clients" className="text-sm text-teal-700 hover:underline">
          ← Back to Clients
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-1 mb-6">
          {client.full_name || "Client Details"}
        </h1>

        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Profile & KYC</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-gray-500">Phone</p>
                <p className="font-medium">{client.phone || "—"}</p>
              </div>
              {client.email && (
                <div>
                  <p className="text-gray-500">Email</p>
                  <p className="font-medium">{client.email}</p>
                </div>
              )}
              <div>
                <p className="text-gray-500">National ID</p>
                <p className="font-medium">{client.national_id || "—"}</p>
              </div>
              <div>
                <p className="text-gray-500">KYC Status</p>
                <p className="font-medium capitalize">
                  {(client.kyc_status || "pending").replace("_", " ")}
                </p>
              </div>
              <div>
                <p className="text-gray-500">Address</p>
                <p>{client.address || "—"}</p>
              </div>
              <div>
                <p className="text-gray-500">Occupation</p>
                <p>{client.occupation || "—"}</p>
              </div>
              <div>
                <p className="text-gray-500">Monthly Income</p>
                <p>
                  {client.monthly_income != null
                    ? formatCurrency(Number(client.monthly_income))
                    : "—"}
                </p>
              </div>

              {canManageClients(profile?.role) && (
                <KycStatusActions
                  clientId={id}
                  currentStatus={client.kyc_status || "pending"}
                />
              )}
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">KYC Documents</CardTitle>
              </CardHeader>
              <CardContent>
                {docsWithUrls.length === 0 ? (
                  <p className="text-sm text-gray-500 mb-4">No documents uploaded yet.</p>
                ) : (
                  <ul className="space-y-2 mb-4">
                    {docsWithUrls.map((d) => (
                      <li key={d.id} className="flex items-center justify-between text-sm border-b pb-2">
                        <div>
                          <span className="font-medium capitalize">
                            {d.doc_type.replace("_", " ")}
                          </span>
                          <span className="block text-gray-500 text-xs">
                            {new Date(d.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        {d.signedUrl && (
                          <a
                            href={d.signedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-medium text-teal-700 hover:underline"
                          >
                            View file
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {canManageClients(profile?.role) && (
                  <DocumentUploadForm clientId={id} />
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
