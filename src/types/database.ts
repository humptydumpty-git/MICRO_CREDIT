export type UserRole =
  | "super_admin"
  | "admin"
  | "branch_manager"
  | "owner"
  | "loan_officer"
  | "officer"
  | "collector"
  | "client";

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

export type DepositStatus = "held" | "applied" | "refunded";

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
  assigned_officer_id: string | null;
  user_id: string | null;
  photo_path: string | null;
  form_fee: number;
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
  group_id: string | null;
  principal: number;
  interest_rate: number;
  tenure_weeks: number;
  deposit_amount: number;
  processing_fee: number;
  form_fee: number;
  total_repayable: number;
  weekly_installment: number;
  purpose: string | null;
  guarantor_name: string | null;
  guarantor_phone: string | null;
  guarantor_national_id: string | null;
  guarantor_relationship: string | null;
  rejection_reason: string | null;
  status: string;
  created_by: string | null;
  created_at: string;
}

export interface Loan {
  id: string;
  application_id: string | null;
  client_id: string;
  group_id: string | null;
  assigned_officer_id: string | null;
  principal: number;
  interest_amount: number;
  deposit_amount: number;
  processing_fee: number;
  form_fee: number;
  total_repayable: number;
  weekly_installment: number;
  outstanding_balance: number;
  deposit_status: string;
  deposit_settled_at: string | null;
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

export interface LoanAgreementRecord {
  id: string;
  loan_id: string;
  client_id: string;
  agreement_text: string | null;
  file_path: string | null;
  signed_at: string | null;
  signer_ip: string | null;
  status: string;
  created_at: string;
}

export interface LoanGroupRecord {
  id: string;
  name: string;
  head_client_id: string;
  officer_id: string;
  status: string;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface SupportMessageRecord {
  id: string;
  thread_user_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  category: string;
  message: string;
  is_read_by_admin: boolean;
  is_read_by_staff: boolean;
  created_at: string;
}
