export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  loan_officer: "Loan Officer",
  officer: "Loan Officer",
  collector: "Collector",
  client: "Client",
  guarantor: "Guarantor",
};

function normalizeRole(role?: string | null): string {
  return (role || "").trim().toLowerCase();
}

export function isAdmin(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "admin";
}

export function isStaff(role?: string | null): boolean {
  const r = normalizeRole(role);
  return (
    r === "super_admin" ||
    r === "admin" ||
    r === "loan_officer" ||
    r === "officer" ||
    r === "collector"
  );
}

export function canManageClients(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "admin" || r === "loan_officer" || r === "officer";
}

export function canApproveLoans(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "admin" || r === "loan_officer" || r === "officer";
}

export function canDisburse(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "admin" || r === "loan_officer" || r === "officer";
}

export function canRecordPayments(role?: string | null): boolean {
  const r = normalizeRole(role);
  return (
    r === "super_admin" ||
    r === "admin" ||
    r === "loan_officer" ||
    r === "officer" ||
    r === "collector"
  );
}

export function getRoleLabel(role?: string | null): string {
  const r = normalizeRole(role);
  return ROLE_LABELS[r] || role || "User";
}
