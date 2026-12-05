import Link from "next/link";
import { signOut } from "@/lib/actions/auth";
import { getRoleLabel } from "@/lib/utils/roles";
import { Button } from "@/components/ui/button";

interface DashboardHeaderProps {
  userName?: string | null;
  userRole?: string | null;
  active?: "dashboard" | "clients" | "loans" | "repayments" | "reports";
}

const navItems: Array<{
  key: NonNullable<DashboardHeaderProps["active"]>;
  label: string;
  href: string;
}> = [
  { key: "dashboard", label: "Overview", href: "/dashboard" },
  { key: "clients", label: "Clients", href: "/dashboard/clients" },
  { key: "loans", label: "Loans", href: "/dashboard/loans" },
  { key: "repayments", label: "Repayments", href: "/dashboard/repayments" },
  { key: "reports", label: "Reports", href: "/dashboard/reports" },
];

export function DashboardHeader({
  userName,
  userRole,
  active = "dashboard",
}: DashboardHeaderProps) {
  return (
    <header className="bg-white border-b sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-teal-700 flex items-center justify-center text-white font-bold text-sm">
              M
            </div>
            <span className="font-semibold text-teal-950">MicroCredit</span>
          </Link>

          <nav className="flex items-center gap-1 overflow-x-auto">
            {navItems.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                  active === item.key
                    ? "bg-teal-50 text-teal-800"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-medium text-gray-900 leading-tight">
              {userName || "Staff User"}
            </p>
            <p className="text-xs text-teal-700">{getRoleLabel(userRole)}</p>
          </div>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
