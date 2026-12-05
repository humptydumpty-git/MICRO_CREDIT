import Link from "next/link";
import { getCurrentUser } from "@/lib/actions/auth";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { ClientKycForm } from "@/components/forms/ClientKycForm";

export const dynamic = "force-dynamic";

export default async function NewClientPage() {
  const current = await getCurrentUser();
  const profile = current?.profile;

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader
        userName={profile?.full_name}
        userRole={profile?.role}
        active="clients"
      />

      <main className="max-w-3xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Register New Client</h1>
          <Link href="/dashboard/clients" className="text-sm text-teal-700 hover:underline">
            ← Back to Clients
          </Link>
        </div>
        <ClientKycForm />
      </main>
    </div>
  );
}
