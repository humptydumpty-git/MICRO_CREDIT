import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import {
  canCreateClient,
  isAdminOrManager,
  normalizeRole,
} from "@/lib/utils/roles";
import { ClientKycForm } from "@/components/forms/ClientKycForm";
import { DashboardHeader } from "@/components/layout/DashboardHeader";

export default async function NewClientPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!canCreateClient(role)) redirect("/dashboard");

  const canAssign = isAdminOrManager(role);
  const supabase = await createClient();
  const { data: officers } = canAssign
    ? await supabase
        .from("profiles")
        .select("id, full_name, email, role")
        .in("role", ["super_admin", "admin", "branch_manager", "loan_officer", "collector"])
        .order("full_name", { ascending: true })
    : { data: [] };

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="clients"
      />

      <main className="max-w-3xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <Link
          href="/dashboard/clients"
          className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Clients
        </Link>

        <ClientKycForm
          officers={officers || []}
          canAssignOfficer={canAssign}
        />
      </main>
    </>
  );
}
