import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import {
  canCreateClient,
  isAdminOrManager,
  isStaff,
  normalizeRole,
} from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ClientsPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!isStaff(role)) redirect("/dashboard");

  const supabase = await createClient();
  const { data: clients } = await supabase
    .from("clients")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="clients"
      />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {isAdminOrManager(role) ? "All Branch Clients" : "My Assigned Clients"}
            </h1>
            <p className="text-sm text-gray-500">
              Click any client name to open their Client Portal / KYC Hub.
            </p>
          </div>
          {canCreateClient(role) && (
            <Link
              href="/dashboard/clients/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800"
            >
              <Plus className="w-4 h-4" />
              Register Client
            </Link>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Client Directory ({(clients || []).length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!clients || clients.length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center">
                No assigned clients found yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-gray-500">
                      <th className="py-2.5 pr-4 font-medium">Client Name</th>
                      <th className="py-2.5 pr-4 font-medium">Phone</th>
                      <th className="py-2.5 pr-4 font-medium">Ghana Card / ID</th>
                      <th className="py-2.5 pr-4 font-medium">Occupation</th>
                      <th className="py-2.5 pr-4 font-medium">KYC</th>
                      <th className="py-2.5 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {clients.map((c) => (
                      <tr key={c.id} className="hover:bg-gray-50">
                        <td className="py-3 pr-4 font-medium">
                          <Link
                            href={`/dashboard/clients/${c.id}`}
                            className="text-teal-800 hover:underline font-semibold"
                          >
                            {c.full_name}
                          </Link>
                        </td>
                        <td className="py-3 pr-4 text-gray-600">{c.phone}</td>
                        <td className="py-3 pr-4 text-gray-600 font-mono text-xs">
                          {c.national_id || "—"}
                        </td>
                        <td className="py-3 pr-4 text-gray-600">{c.occupation || "—"}</td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                              c.kyc_status === "approved"
                                ? "bg-green-100 text-green-800"
                                : c.kyc_status === "rejected"
                                ? "bg-red-100 text-red-800"
                                : "bg-yellow-100 text-yellow-800"
                            }`}
                          >
                            {c.kyc_status}
                          </span>
                        </td>
                        <td className="py-3">
                          <Link
                            href={`/dashboard/clients/${c.id}`}
                            className="text-teal-700 hover:underline text-xs font-medium"
                          >
                            Open Hub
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
      </main>
    </>
  );
}
