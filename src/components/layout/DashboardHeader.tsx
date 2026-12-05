import { KeyRound } from "lucide-react";
import Link from "next/link";
import { signOut } from "@/lib/actions/auth";
import {
  canManageUsers,
  canRecordPayments,
  canViewReports,
  getRoleDefinition,
  isStaff,
  normalizeRole,
} from "@/lib/utils/roles";
import { Button } from "@/components/ui/button";
import { ClientSearchBox } from "@/components/layout/ClientSearchBox";
import { HumpLogoMark } from "@/components/layout/SiteFooter";

interface DashboardHeaderProps {
  userName?: string | null;
  userRole?: string | null;
  active?:
    | "dashboard"
    | "clients"
    | "groups"
    | "loans"
    | "savings"
    | "collections"
    | "repayments"
    | "collateral"
    | "accounting"
    | "reports"
    | "sms"
    | "support"
    | "payroll"
    | "admin";
}

export function DashboardHeader({
  userName,
  userRole,
  active = "dashboard",
}: DashboardHeaderProps) {
  const role = normalizeRole(userRole);
  const roleDef = getRoleDefinition(role);
  const staff = isStaff(role);

  const navItems: Array<{
    key: NonNullable<DashboardHeaderProps["active"]>;
    label: string;
    href: string;
    visible: boolean;
  }> = [
    { key: "dashboard", label: "Overview", href: "/dashboard", visible: true },
    {
      key: "clients",
      label: "Clients",
      href: "/dashboard/clients",
      visible: staff,
    },
    {
      key: "groups",
      label: "Group Loans",
      href: "/dashboard/groups",
      visible: staff,
    },
    {
      key: "loans",
      label: role === "client" ? "My Loans" : "Loans",
      href: "/dashboard/loans",
      visible: true,
    },
    {
      key: "savings",
      label: role === "client" ? "My Savings" : "Savings",
      href: "/dashboard/savings",
      visible: true,
    },
    {
      key: "collections",
      label: "Field Route",
      href: "/dashboard/collections",
      visible: canRecordPayments(role),
    },
    {
      key: "repayments",
      label: role === "client" ? "My Payments" : "Repayments",
      href: "/dashboard/repayments",
      visible: canRecordPayments(role) || role === "client",
    },
    {
      key: "collateral",
      label: "Collateral",
      href: "/dashboard/collateral",
      visible: staff,
    },
    {
      key: "accounting",
      label: "Accounting & P&L",
      href: "/dashboard/accounting",
      visible: canViewReports(role),
    },
    {
      key: "reports",
      label: "Reports",
      href: "/dashboard/reports",
      visible: canViewReports(role),
    },
    {
      key: "sms",
      label: "SMS Logs",
      href: "/dashboard/sms",
      visible: staff,
    },
    {
      key: "support",
      label: role === "client" ? "Requests & Help" : "Support Inbox",
      href: "/dashboard/support",
      visible: true,
    },
    {
      key: "payroll",
      label: "Payroll",
      href: "/dashboard/payroll",
      visible: canManageUsers(role),
    },
    {
      key: "admin",
      label: "Admin & Rules",
      href: "/dashboard/admin",
      visible: canManageUsers(role),
    },
  ];

  return (
    <header className="bg-white border-b sticky top-0 z-40 print:hidden">
      <div className="max-w-7xl mx-auto px-4 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/dashboard" className="flex items-center gap-2 shrink-0">
            <HumpLogoMark className="w-9 h-9" />
            <div>
              <span className="font-bold text-teal-950 block leading-none">
                Hump Credit
              </span>
              <span className="text-[11px] text-gray-500">Microcredit Portal</span>
            </div>
          </Link>

          <div className="flex flex-wrap items-center justify-end gap-2.5 flex-1 min-w-0">
            {staff && <ClientSearchBox />}

            <div className="text-right hidden md:block shrink-0">
              <p className="text-sm font-medium text-gray-900 leading-tight">
                {userName || "User"}
              </p>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border mt-0.5 ${roleDef.badgeClass}`}
              >
                {roleDef.label}
              </span>
            </div>

            {staff && (
              <Link
                href="/dashboard/change-password"
                title="Change Password"
                className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 min-h-[36px] text-xs font-medium text-gray-700 hover:bg-gray-50 shrink-0"
              >
                <KeyRound className="w-3.5 h-3.5 text-teal-700" />
                <span className="hidden sm:inline">Password</span>
              </Link>
            )}

            <form action={signOut} className="shrink-0">
              <Button type="submit" variant="outline" size="sm" className="min-h-[36px]">
                Sign out
              </Button>
            </form>
          </div>
        </div>

        <nav className="flex items-center gap-1 overflow-x-auto pb-0.5 -mx-1 px-1">
          {navItems
            .filter((item) => item.visible)
            .map((item) => (
              <Link
                key={item.key}
                href={item.href}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition min-h-[36px] inline-flex items-center ${
                  active === item.key
                    ? "bg-teal-50 text-teal-800 border border-teal-200"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                }`}
              >
                {item.label}
              </Link>
            ))}
        </nav>
      </div>
    </header>
  );
}
