import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Shield } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { formatCurrency } from "@/lib/calculations/loan";
import { isStaff, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { GroupLoanApplyForm } from "@/components/groups/GroupLoanApplyForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!isStaff(role)) redirect("/dashboard");

  const supabase = await createClient();
  const [{ data: group }, { data: members }, { data: groupApps }, { data: groupLoans }] =
    await Promise.all([
      supabase
        .from("loan_groups")
        .select(
          "*, head:clients!loan_groups_head_client_id_fkey(id, full_name, phone), officer:profiles!loan_groups_officer_id_fkey(full_name, email)"
        )
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("loan_group_members")
        .select("*, clients(id, full_name, phone, national_id, kyc_status)")
        .eq("group_id", id)
        .order("is_head", { ascending: false }),
      supabase
        .from("loan_applications")
        .select("*, clients(id, full_name)")
        .eq("group_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("loans")
        .select("*, clients(id, full_name)")
        .eq("group_id", id)
        .order("created_at", { ascending: false }),
    ]);

  if (!group) notFound();

  const head = group.head as unknown as {
    id: string;
    full_name: string;
    phone: string;
  } | null;
  const officer = group.officer as unknown as {
    full_name: string | null;
    email: string | null;
  } | null;

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="groups"
      />

      <main className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <Link
          href="/dashboard/groups"
          className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Groups
        </Link>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>{group.name}</CardTitle>
                <p className="text-xs text-gray-500 mt-1 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-teal-700" />
                  Mutual Joint Liability Guarantee • {(members || []).length} Members
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 capitalize">
                {group.status}
              </span>
            </div>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-xs text-gray-500 block">Group Head</span>
              {head ? (
                <Link
                  href={`/dashboard/clients/${head.id}`}
                  className="font-semibold text-teal-800 hover:underline"
                >
                  {head.full_name} ({head.phone})
                </Link>
              ) : (
                "—"
              )}
            </div>
            <div>
              <span className="text-xs text-gray-500 block">Assigned Loan Officer</span>
              <span className="font-semibold">
                {officer?.full_name || officer?.email || "Staff"}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Group Members ({(members || []).length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y text-sm">
              {(members || []).map((m) => {
                const c = m.clients as unknown as {
                  id: string;
                  full_name: string;
                  phone: string;
                  kyc_status: string;
                } | null;
                return (
                  <div
                    key={m.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      {c ? (
                        <Link
                          href={`/dashboard/clients/${c.id}`}
                          className="font-medium text-teal-800 hover:underline"
                        >
                          {c.full_name}
                        </Link>
                      ) : (
                        "Member"
                      )}
                      {m.is_head && (
                        <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold">
                          GROUP HEAD
                        </span>
                      )}
                      <p className="text-xs text-gray-500">{c?.phone}</p>
                    </div>
                    <span className="text-xs capitalize text-gray-600">
                      KYC: {c?.kyc_status}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <GroupLoanApplyForm
          groupId={group.id}
          memberCount={(members || []).length}
        />

        {((groupApps || []).length > 0 || (groupLoans || []).length > 0) && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Group Loan Applications &amp; Disbursed Loans
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {(groupLoans || []).map((l) => {
                const c = l.clients as unknown as { full_name: string } | null;
                return (
                  <Link
                    key={l.id}
                    href={`/dashboard/loans/${l.id}`}
                    className="flex items-center justify-between p-3 rounded-lg border hover:bg-gray-50"
                  >
                    <span>
                      <strong>{c?.full_name}</strong> —{" "}
                      {formatCurrency(Number(l.principal))} ({l.status})
                    </span>
                    <span className="text-teal-700 font-semibold">
                      Bal: {formatCurrency(Number(l.outstanding_balance))}
                    </span>
                  </Link>
                );
              })}
              {(groupApps || []).map((a) => {
                const c = a.clients as unknown as { full_name: string } | null;
                return (
                  <Link
                    key={a.id}
                    href={`/dashboard/loans/${a.id}`}
                    className="flex items-center justify-between p-3 rounded-lg border hover:bg-gray-50"
                  >
                    <span>
                      <strong>{c?.full_name}</strong> — Application{" "}
                      {formatCurrency(Number(a.principal))}
                    </span>
                    <span className="text-xs capitalize font-medium text-teal-800">
                      {a.status.replace("_", " ")}
                    </span>
                  </Link>
                );
              })}
            </CardContent>
          </Card>
        )}
      </main>
    </>
  );
}
