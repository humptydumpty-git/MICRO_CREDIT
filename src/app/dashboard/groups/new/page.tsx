import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { isStaff, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { CreateGroupForm } from "@/components/groups/CreateGroupForm";

export default async function NewGroupPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!isStaff(role)) redirect("/dashboard");

  const supabase = await createClient();
  const [{ data: clients }, { data: officers }] = await Promise.all([
    supabase.from("clients").select("*").order("full_name", { ascending: true }),
    supabase
      .from("profiles")
      .select("id, full_name, email, role")
      .in("role", ["super_admin", "admin", "branch_manager", "loan_officer", "collector"])
      .order("full_name", { ascending: true }),
  ]);

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="groups"
      />

      <main className="max-w-4xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <Link
          href="/dashboard/groups"
          className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Groups
        </Link>

        <CreateGroupForm
          clients={clients || []}
          officers={officers || []}
          currentUserId={current.user.id}
        />
      </main>
    </>
  );
}
