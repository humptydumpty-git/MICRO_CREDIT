import Link from "next/link";
import { getCurrentUser } from "@/lib/actions/auth";
import { getClients } from "@/lib/actions/clients";
import { canManageClients, isStaff, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const current = await getCurrentUser();
  const profile = current?.profile;
  const role = normalizeRole(profile?.role);
  const staff = isStaff(role);
  const canCreate = canManageClients(role);
  const { data: clients } = staff ? await getClients() : { data: [] };

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader
        userName={profile?.full_name}
        userRole={profile?.role}
        active="clients"
      />

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Clients</h1>
            <p className="text-gray-500 text-sm">
              {canCreate
                ? "Manage clients and KYC status"
                : "View registered clients"}
            </p>
          </div>
          {canCreate && (
            <Link href="/dashboard/clients/new">
              <Button>+ New Client / KYC</Button>
            </Link>
          )}
        </div>

        {!staff ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-gray-600">
              Client directory is restricted to staff accounts. Visit{" "}
              <Link href="/dashboard/loans" className="text-teal-700 font-medium hover:underline">
                your loans page
              </Link>{" "}
              to view your loan details.
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                All Clients {Array.isArray(clients) ? `(${clients.length})` : ""}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!clients || clients.length === 0 ? (
                <div className="text-center py-10 text-gray-500">
                  <p className="mb-3">No clients yet.</p>
                  {canCreate && (
                    <Link href="/dashboard/clients/new">
                      <Button variant="outline">Register the first client</Button>
                    </Link>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-gray-500">
                        <th className="pb-3 font-medium">Name</th>
                        <th className="pb-3 font-medium">National ID</th>
                        <th className="pb-3 font-medium">Phone</th>
                        <th className="pb-3 font-medium">KYC Status</th>
                        <th className="pb-3 font-medium">Occupation</th>
                        <th className="pb-3 font-medium"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {clients.map((c) => (
                        <tr key={c.id} className="border-b last:border-0">
                          <td className="py-3 font-medium text-gray-900">{c.full_name}</td>
                          <td className="py-3 text-gray-600">{c.national_id || "—"}</td>
                          <td className="py-3 text-gray-600">{c.phone}</td>
                          <td className="py-3">
                            <StatusBadge status={c.kyc_status} />
                          </td>
                          <td className="py-3 text-gray-600">{c.occupation || "—"}</td>
                          <td className="py-3 text-right">
                            <Link
                              href={`/dashboard/clients/${c.id}`}
                              className="text-teal-700 hover:underline text-xs font-medium"
                            >
                              View
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    approved: "bg-green-100 text-green-800",
    pending: "bg-yellow-100 text-yellow-800",
    under_review: "bg-blue-100 text-blue-800",
    rejected: "bg-red-100 text-red-800",
  };
  return (
    <span
      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
        colors[status] || "bg-gray-100 text-gray-700"
      }`}
    >
      {(status || "pending").replace("_", " ")}
    </span>
  );
}
