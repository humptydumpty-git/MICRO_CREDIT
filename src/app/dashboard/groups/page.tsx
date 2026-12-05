import Link from "next/link";
import { redirect } from "next/navigation";
import { Layers, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { isStaff, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function GroupsPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!isStaff(role)) redirect("/dashboard");

  const supabase = await createClient();
  const { data: groups } = await supabase
    .from("loan_groups")
    .select(
      "*, head:clients!loan_groups_head_client_id_fkey(id, full_name, phone), officer:profiles!loan_groups_officer_id_fkey(full_name), loan_group_members(count)"
    )
    .order("created_at", { ascending: false });

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="groups"
      />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Group Loans</h1>
            <p className="text-sm text-gray-500">
              5 to 7 members per group • Designated Group Head • Mandatory mutual guarantee
            </p>
          </div>
          <Link
            href="/dashboard/groups/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800"
          >
            <Plus className="w-4 h-4" />
            Create Loan Group
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Registered Groups ({(groups || []).length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!groups || groups.length === 0 ? (
              <div className="text-center py-10 space-y-2">
                <Layers className="w-10 h-10 text-teal-600 mx-auto" />
                <p className="text-sm text-gray-500">
                  No loan groups created yet. Groups require 5 to 7 registered clients.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-gray-500">
                      <th className="py-2.5 pr-4 font-medium">Group Name</th>
                      <th className="py-2.5 pr-4 font-medium">Group Head</th>
                      <th className="py-2.5 pr-4 font-medium">Members</th>
                      <th className="py-2.5 pr-4 font-medium">Loan Officer</th>
                      <th className="py-2.5 pr-4 font-medium">Status</th>
                      <th className="py-2.5 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {groups.map((g) => {
                      const head = g.head as unknown as {
                        id: string;
                        full_name: string;
                      } | null;
                      const officer = g.officer as unknown as {
                        full_name: string | null;
                      } | null;
                      const countArr = g.loan_group_members as unknown as Array<{
                        count: number;
                      }>;
                      const memberCount = countArr?.[0]?.count ?? 0;

                      return (
                        <tr key={g.id} className="hover:bg-gray-50">
                          <td className="py-3 pr-4 font-semibold text-gray-900">
                            {g.name}
                          </td>
                          <td className="py-3 pr-4">
                            {head ? (
                              <Link
                                href={`/dashboard/clients/${head.id}`}
                                className="text-teal-800 hover:underline font-medium"
                              >
                                {head.full_name}
                              </Link>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-3 pr-4">{memberCount} members</td>
                          <td className="py-3 pr-4 text-gray-600">
                            {officer?.full_name || "Assigned"}
                          </td>
                          <td className="py-3 pr-4">
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 capitalize">
                              {g.status}
                            </span>
                          </td>
                          <td className="py-3">
                            <Link
                              href={`/dashboard/groups/${g.id}`}
                              className="text-teal-700 hover:underline text-xs font-semibold"
                            >
                              Manage &amp; Apply
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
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
