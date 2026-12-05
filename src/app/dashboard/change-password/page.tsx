import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/actions/auth";
import { normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";

export default async function ChangePasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ forced?: string }>;
}) {
  const { forced } = await searchParams;
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  const isForced = forced === "1" || Boolean(current.profile?.must_change_password);

  return (
    <>
      {!isForced && (
        <DashboardHeader
          userName={current.profile?.full_name || current.user.email}
          userRole={role}
        />
      )}
      <main className="max-w-4xl mx-auto px-4 py-10">
        <ChangePasswordForm forced={isForced} />
      </main>
    </>
  );
}
