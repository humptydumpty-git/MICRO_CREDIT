import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { getClientDocuments } from "@/lib/actions/documents";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DocumentUploadForm } from "@/components/documents/DocumentUploadForm";
import { canManageClients } from "@/lib/utils/roles";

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

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader userName={profile?.full_name} userRole={profile?.role} active="clients" />

      <main className="max-w-4xl mx-auto px-4 py-8">
        <Link href="/dashboard/clients" className="text-sm text-teal-700 hover:underline">
          ← Back to Clients
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-1 mb-6">Client Details</h1>

        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Profile & KYC</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-gray-500">National ID</p>
                <p className="font-medium">{client.national_id}</p>
              </div>
              <div>
                <p className="text-gray-500">KYC Status</p>
                <p className="font-medium capitalize">{client.kyc_status?.replace("_", " ")}</p>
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
                <p className="text-gray-500">Income Info</p>
                <p>{client.income_info || "—"}</p>
              </div>
              {client.kyc_notes && (
                <div>
                  <p className="text-gray-500">Notes</p>
                  <p className="text-gray-700">{client.kyc_notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">KYC Documents</CardTitle>
              </CardHeader>
              <CardContent>
                {!documents || documents.length === 0 ? (
                  <p className="text-sm text-gray-500 mb-4">No documents uploaded yet.</p>
                ) : (
                  <ul className="space-y-2 mb-4">
                    {(documents as any[]).map((d) => (
                      <li key={d.id} className="flex justify-between text-sm border-b pb-2">
                        <span className="font-medium capitalize">{d.doc_type.replace("_", " ")}</span>
                        <span className="text-gray-500 text-xs">
                          {new Date(d.created_at).toLocaleDateString()}
                        </span>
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
