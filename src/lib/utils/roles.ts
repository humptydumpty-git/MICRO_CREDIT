export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Super Admin",
  owner: "Owner / Admin",
  branch_manager: "Branch Manager",
  loan_officer: "Loan Officer",
  officer: "Loan Officer",
  collector: "Collector / Field Agent",
  client: "Client (Borrower)",
};

export interface RoleDefinition {
  key: string;
  label: string;
  badgeClass: string;
  summary: string;
  responsibilities: string[];
}

export const ROLE_DEFINITIONS: Record<string, RoleDefinition> = {
  super_admin: {
    key: "super_admin",
    label: "Super Admin",
    badgeClass: "bg-purple-100 text-purple-800 border-purple-200",
    summary:
      "Full platform visibility across all staff, clients, groups, accounting, audit logs, and live support chat.",
    responsibilities: [
      "View and manage ALL clients, loan groups, applications, and loans across all staff",
      "Add staff users (Branch Managers, Loan Officers, Collectors) and reassign clients",
      "Accept, approve, reject (pre-disbursement), and disburse loans with 3% processing fee",
      "Access business accounting, CSV reports, audit logs, and live staff support chat",
    ],
  },
  branch_manager: {
    key: "branch_manager",
    label: "Branch Manager",
    badgeClass: "bg-indigo-100 text-indigo-800 border-indigo-200",
    summary:
      "Branch-wide oversight across all officers, clients, groups, approvals, accounting, and staff onboarding.",
    responsibilities: [
      "View all branch clients, groups, and active loans across every loan officer",
      "Add and manage staff users and assign clients to officers",
      "Accept, approve, reject (pre-disbursement), and disburse loans",
      "Review business revenue (20% interest, 3% processing fee, form fees) and reports",
    ],
  },
  loan_officer: {
    key: "loan_officer",
    label: "Loan Officer",
    badgeClass: "bg-teal-100 text-teal-800 border-teal-200",
    summary:
      "Manages assigned clients, digital KYC, group loans (5–7 members), approvals, and disbursements.",
    responsibilities: [
      "Register clients (assigned exclusively to you) with unique Name, Phone, and numeric Ghana Card",
      "Capture client photos via camera, upload KYC docs, and review KYC status",
      "Accept, approve, reject (before disbursement), and disburse assigned loans & group loans",
      "Monitor your overdue collections, apply held deposit (after 4 weeks), and chat with Admin",
    ],
  },
  collector: {
    key: "collector",
    label: "Collector / Field Agent",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    summary:
      "Field agent focused on collecting weekly repayments and following up on due/overdue installments.",
    responsibilities: [
      "View assigned clients and their 12-week repayment schedules",
      "Record weekly Cash, Mobile Money, or Bank Transfer repayments",
      "Work the Due Today / Overdue queue and send SMS reminders",
    ],
  },
  client: {
    key: "client",
    label: "Client (Borrower)",
    badgeClass: "bg-blue-100 text-blue-800 border-blue-200",
    summary:
      "Borrower portal to monitor your loan status, 12-week schedule, held deposit, and payment history.",
    responsibilities: [
      "Sign in securely using your Full Name and numeric Ghana Card number",
      "View your KYC photo, documents, loan agreement, and 12-week repayment progress",
      "Track weekly installments paid and 10% collateral deposit status",
    ],
  },
};

export function normalizeRole(role?: string | null): string {
  const r = (role || "").trim().toLowerCase();
  if (r === "admin" || r === "owner") return "super_admin";
  if (r === "officer") return "loan_officer";
  return r || "client";
}

export function getRoleDefinition(role?: string | null): RoleDefinition {
  const normalized = normalizeRole(role);
  return (
    ROLE_DEFINITIONS[normalized] || {
      key: normalized,
      label: ROLE_LABELS[normalized] || role || "User",
      badgeClass: "bg-gray-100 text-gray-800 border-gray-200",
      summary: "Standard system user.",
      responsibilities: ["View assigned workspace data."],
    }
  );
}

export function isSuperAdmin(role?: string | null): boolean {
  return normalizeRole(role) === "super_admin";
}

export function isAdminOrManager(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "branch_manager";
}

export function isStaff(role?: string | null): boolean {
  const r = normalizeRole(role);
  return (
    r === "super_admin" ||
    r === "branch_manager" ||
    r === "loan_officer" ||
    r === "collector"
  );
}

export function canManageClients(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "branch_manager" || r === "loan_officer";
}

export function canManageGroups(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "branch_manager" || r === "loan_officer";
}

export function canApproveLoans(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "branch_manager" || r === "loan_officer";
}

export function canDisburse(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "branch_manager" || r === "loan_officer";
}

export const canCreateClient = canManageClients;
export const canCreateLoan = canManageClients;
export const canDisburseLoans = canDisburse;

export function canRecordPayments(role?: string | null): boolean {
  const r = normalizeRole(role);
  return (
    r === "super_admin" ||
    r === "branch_manager" ||
    r === "loan_officer" ||
    r === "collector"
  );
}

export function canViewReports(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "branch_manager" || r === "loan_officer";
}

export function canManageUsers(role?: string | null): boolean {
  return isAdminOrManager(role);
}

export function getRoleLabel(role?: string | null): string {
  const r = normalizeRole(role);
  return ROLE_LABELS[r] || role || "User";
}
