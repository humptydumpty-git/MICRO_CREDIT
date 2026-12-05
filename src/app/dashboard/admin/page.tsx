import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { updateUserRole } from "@/lib/actions/admin";
import { assignUserBranch, getBranches } from "@/lib/actions/branches";
import { canManageUsers, getRoleDefinition, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { CreateStaffForm } from "@/components/admin/CreateStaffForm";
import { BranchManagerCard } from "@/components/admin/BranchManagerCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function AdminPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!canManageUsers(role)) redirect("/dashboard");

  const supabase = await createClient();
  const [{ data: profiles }, { data: auditLogs }, { data: branches }] =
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
    ]);

  const staffManagers = (profiles || []).filter((p) => p.role !== "client");

  async function changeRoleBranchAction(formData: FormData) {
    "use server";
    const userId = String(formData.get("user_id") || "");
    const nextRole = String(formData.get("role") || "");
    const nextBranch = String(formData.get("branch_id") || "");
    if (userId && nextRole) {
      await updateUserRole(userId, nextRole);
    }
    if (userId) {
      await assignUserBranch(userId, nextBranch);
    }
  }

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
            Create staff accounts, configure branches, manage roles, and inspect audit
            trails.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <CreateStaffForm />
          <BranchManagerCard branches={branches} managers={staffManagers} />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Registered Users ({(profiles || []).length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y max-h-[420px] overflow-y-auto text-sm">
              {(profiles || []).map((p) => {
                const rDef = getRoleDefinition(p.role);
                return (
                  <div
                    key={p.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900 truncate">
                        {p.full_name || "Unnamed User"}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {p.email} {p.phone ? `• ${p.phone}` : ""}
                      </p>
                    </div>

                    <form
                      action={changeRoleBranchAction}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <input type="hidden" name="user_id" value={p.id} />
                      <select
                        name="branch_id"
                        defaultValue={p.branch_id || ""}
                        className="h-8 rounded-lg border border-gray-300 bg-white px-2 text-xs"
                      >
                        <option value="">No Branch</option>
                        {branches.map((b: { id: string; name: string }) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                      <select
                        name="role"
                        defaultValue={p.role}
                        className={`h-8 rounded-lg border px-2 text-xs font-medium ${rDef.badgeClass}`}
                      >
                        <option value="super_admin">Super Admin</option>
                        <option value="admin">Admin</option>
                        <option value="branch_manager">Branch Manager</option>
                        <option value="loan_officer">Loan Officer</option>
                        <option value="collector">Collector</option>
                        <option value="client">Client</option>
                      </select>
                      <button
                        type="submit"
                        className="h-8 px-2.5 rounded-lg border border-gray-300 bg-white text-xs font-medium hover:bg-gray-50"
                      >
                        Save
                      </button>
                    </form>
                  </div>
                );
              })}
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
