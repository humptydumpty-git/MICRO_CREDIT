import { getCurrentUser } from "@/lib/actions/auth";
import { isStaff } from "@/lib/utils/roles";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SupportChatWidget } from "@/components/support/SupportChatWidget";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const current = await getCurrentUser();
  const staff = isStaff(current?.profile?.role);

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <div className="flex-1">{children}</div>
      <SiteFooter />
      {staff && <SupportChatWidget />}
    </div>
  );
}
