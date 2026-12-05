export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Super Admin",
  loan_officer: "Loan Officer",
  officer: "Loan Officer",
  collector: "Collector / Field Agent",
  client: "Client (Borrower)",
  guarantor: "Guarantor",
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
    summary: "Full system control across clients, loans, disbursements, repayments, and reports.",
    responsibilities: [
      "Register clients, upload KYC documents, and approve/reject KYC",
      "Create, approve, reject, and disburse loan applications (with 10% deposit)",
      "Record weekly repayments and view full transaction ledger",
      "Access all portfolio, collection, delinquency, and deposit reports",
    ],
  },
  loan_officer: {
    key: "loan_officer",
    label: "Loan Officer",
    badgeClass: "bg-teal-100 text-teal-800 border-teal-200",
    summary: "Handles client onboarding, KYC review, loan origination, approval, and disbursement.",
    responsibilities: [
      "Register new clients and verify/approve KYC documents",
      "Create and review loan applications with guarantor details",
      "Approve or reject applications and disburse approved loans",
      "Monitor portfolio reports and weekly repayments",
    ],
  },
  collector: {
    key: "collector",
    label: "Collector / Field Agent",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    summary: "Field agent focused on collecting weekly installments and tracking overdue schedules.",
    responsibilities: [
      "Record weekly cash, Mobile Money, or bank transfer repayments",
      "View active loans and 12-week repayment schedules",
      "Follow up on overdue installments (cannot approve or disburse loans)",
    ],
  },
  client: {
    key: "client",
    label: "Client (Borrower)",
    badgeClass: "bg-blue-100 text-blue-800 border-blue-200",
    summary: "Borrower portal to track loan status, repayment schedule, deposit, and payment history.",
    responsibilities: [
      "View your own loan applications, active loans, and 12-week schedule",
      "Track remaining balance, next installment, and 10% collateral deposit",
      "Use the loan calculator to estimate weekly payments before applying",
    ],
  },
  guarantor: {
    key: "guarantor",
    label: "Guarantor",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    summary: "Track loans you have guaranteed and monitor repayment status.",
    responsibilities: [
      "View loan applications and active loans linked to your phone/guarantee",
      "Monitor repayment progress and overdue alerts",
    ],
  },
};

export function normalizeRole(role?: string | null): string {
  const r = (role || "").trim().toLowerCase();
  if (r === "admin") return "super_admin";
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

export function isAdmin(role?: string | null): boolean {
  return normalizeRole(role) === "super_admin";
}

export function isStaff(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "loan_officer" || r === "collector";
}

export function canManageClients(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "loan_officer";
}

export function canApproveLoans(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "loan_officer";
}

export function canDisburse(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "loan_officer";
}

export function canRecordPayments(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "loan_officer" || r === "collector";
}

export function canViewReports(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "super_admin" || r === "loan_officer";
}

export function getRoleLabel(role?: string | null): string {
  const r = normalizeRole(role);
  return ROLE_LABELS[r] || role || "User";
}
