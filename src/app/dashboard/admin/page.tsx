import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { getBranches } from "@/lib/actions/branches";
import { canManageUsers, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { CreateStaffForm } from "@/components/admin/CreateStaffForm";
import { BranchManagerCard } from "@/components/admin/BranchManagerCard";
import { GovernanceSettingsCard } from "@/components/admin/GovernanceSettingsCard";
import { UserManagementRow } from "@/components/admin/UserManagementRow";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function AdminPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!canManageUsers(role)) redirect("/dashboard");

  const supabase = await createClient();
  const [{ data: profiles }, { data: auditLogs }, { data: branches }, { data: govSettings }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
      getBranches(),
      supabase.from("mc_system_settings").select("*").eq("id", 1).maybeSingle(),
    ]);

  const staffManagers = (profiles || []).filter((p) => p.role !== "client");

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="admin"
      />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Users, Branches &amp; Audit Logs
          </h1>
          <p className="text-sm text-gray-500">
            Add, suspend, remove, or reset passwords (with forced change on next login)
            for staff accounts, manage branches, and review audit logs.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <CreateStaffForm />
          <BranchManagerCard branches={branches} managers={staffManagers} />
        </div>

        <GovernanceSettingsCard
          makerCheckerEnabled={govSettings?.maker_checker_enabled ?? true}
          branchManagerLimit={Number(govSettings?.branch_manager_approval_limit ?? 5000)}
        />

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Account Management ({(profiles || []).length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y max-h-[520px] overflow-y-auto text-sm">
              {(profiles || []).map((p) => (
                <UserManagementRow
                  key={p.id}
                  profile={p}
                  branches={branches}
                  currentUserId={current.user.id}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              System Audit Log ({(auditLogs || []).length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!auditLogs || auditLogs.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">No audit entries yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-gray-500">
                      <th className="py-2 pr-4 font-medium">Time</th>
                      <th className="py-2 pr-4 font-medium">Action</th>
                      <th className="py-2 pr-4 font-medium">Entity</th>
                      <th className="py-2 font-medium">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50">
                        <td className="py-2.5 pr-4 text-xs text-gray-500 whitespace-nowrap">
                          {new Date(log.created_at).toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-4 font-medium capitalize">
                          {log.action.replace(/_/g, " ")}
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-gray-600">
                          {log.entity_type}
                        </td>
                        <td className="py-2.5 text-xs text-gray-600 font-mono">
                          {log.details ? JSON.stringify(log.details) : "—"}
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
