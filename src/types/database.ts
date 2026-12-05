export type UserRole =
  | "super_admin"
  | "admin"
  | "loan_officer"
  | "officer"
  | "collector"
  | "client"
  | "guarantor";

export type KycStatus = "pending" | "under_review" | "approved" | "rejected";

export type LoanApplicationStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected"
  | "disbursed"
  | "returned";

export type LoanStatus = "active" | "closed" | "defaulted";

export type ScheduleStatus = "pending" | "partial" | "paid" | "overdue";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string;
  phone: string | null;
  created_at: string;
}

export interface ClientRecord {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  national_id: string | null;
  address: string | null;
  occupation: string | null;
  monthly_income: number | null;
  kyc_status: string;
  created_by: string | null;
  created_at: string;
}

export interface DocumentRecord {
  id: string;
  client_id: string;
  doc_type: string;
  file_path: string;
  uploaded_by: string | null;
  created_at: string;
}

export interface LoanApplication {
  id: string;
  client_id: string;
  principal: number;
  interest_rate: number;
  tenure_weeks: number;
  deposit_amount: number;
  total_repayable: number;
  weekly_installment: number;
  purpose: string | null;
  guarantor_name: string | null;
  guarantor_phone: string | null;
  guarantor_relationship: string | null;
  status: string;
  created_by: string | null;
  created_at: string;
}

export interface Loan {
  id: string;
  application_id: string | null;
  client_id: string;
  principal: number;
  interest_amount: number;
  deposit_amount: number;
  total_repayable: number;
  weekly_installment: number;
  outstanding_balance: number;
  status: string;
  disbursed_at: string | null;
  created_at: string;
}

export interface RepaymentSchedule {
  id: string;
  loan_id: string;
  week_number: number;
  due_date: string;
  amount_due: number;
  amount_paid: number;
  status: string;
  paid_at: string | null;
}

export interface TransactionRecord {
  id: string;
  loan_id: string | null;
  client_id: string | null;
  type: string;
  amount: number;
  payment_method: string | null;
  reference: string | null;
  notes: string | null;
  recorded_by: string | null;
  created_at: string;
}
