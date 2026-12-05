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

export type LoanStatus = "active" | "closed" | "defaulted" | "written_off";

export type DepositStatus = "held" | "applied" | "refunded";

export type ScheduleStatus = "pending" | "partial" | "paid" | "overdue";

export interface BranchRecord {
  id: string;
  name: string;
  code: string;
  location: string | null;
  phone: string | null;
  manager_id: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string;
  phone: string | null;
  branch_id?: string | null;
  is_active?: boolean;
  must_change_password?: boolean;
  suspended_at?: string | null;
  suspended_reason?: string | null;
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
  kyc_notes?: string | null;
  assigned_officer_id: string | null;
  branch_id?: string | null;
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
  appraisal_notes?: string | null;
  risk_flag?: string | null;
  has_collateral?: boolean;
  collateral_type?: string | null;
  collateral_cash_amount?: number | null;
  collateral_description?: string | null;
  status: string;
  created_by: string | null;
  appraised_by?: string | null;
  approved_by?: string | null;
  approved_at?: string | null;
  created_at: string;
}

export interface Loan {
  id: string;
  application_id: string | null;
  client_id: string;
  group_id: string | null;
  assigned_officer_id: string | null;
  branch_id?: string | null;
  principal: number;
  interest_amount: number;
  deposit_amount: number;
  processing_fee: number;
  form_fee: number;
  penalty_amount?: number;
  early_settlement_discount?: number;
  total_repayable: number;
  weekly_installment: number;
  outstanding_balance: number;
  deposit_status: string;
  deposit_settled_at: string | null;
  closed_reason?: string | null;
  restructured_from_loan_id?: string | null;
  restructured_at?: string | null;
  restructure_notes?: string | null;
  has_collateral?: boolean;
  collateral_type?: string | null;
  collateral_cash_amount?: number | null;
  collateral_description?: string | null;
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
  penalty_fee?: number;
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
  branch_id?: string | null;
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

export interface StaffSalaryRecord {
  id: string;
  staff_id: string;
  branch_id: string | null;
  pay_period: string;
  basic_salary: number;
  allowance: number;
  deductions: number;
  net_pay: number;
  payment_method: string;
  reference_no: string | null;
  notes: string | null;
  paid_by: string | null;
  paid_at: string;
  created_at: string;
}

export interface SmsLogRecord {
  id: string;
  recipient_phone: string;
  template_key: string;
  payload: Record<string, unknown>;
  status: string;
  provider_response: Record<string, unknown> | null;
  error_message: string | null;
  sent_by: string | null;
  created_at: string;
}

export interface SavingsAccountRecord {
  id: string;
  client_id: string;
  account_number: string;
  account_type: "voluntary" | "susu" | "loan_linked";
  available_balance: number;
  locked_deposit_balance: number;
  status: "active" | "frozen" | "closed";
  opened_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SavingsTransactionRecord {
  id: string;
  account_id: string;
  client_id: string;
  loan_id: string | null;
  tx_type:
    | "deposit"
    | "withdrawal"
    | "collateral_lock"
    | "collateral_release"
    | "collateral_applied"
    | "interest_credit";
  amount: number;
  payment_method: string;
  reference: string | null;
  notes: string | null;
  recorded_by: string | null;
  created_at: string;
}

export interface CollectionLogRecord {
  id: string;
  loan_id: string;
  schedule_id: string | null;
  client_id: string;
  collector_id: string | null;
  visit_date: string;
  outcome: "paid" | "partial" | "promised" | "absent" | "unreachable";
  promised_date: string | null;
  amount_collected: number;
  notes: string | null;
  created_at: string;
}

export interface CashHandoverRecord {
  id: string;
  collector_id: string;
  branch_id: string | null;
  handover_date: string;
  expected_cash: number;
  expected_momo: number;
  submitted_cash: number;
  submitted_momo: number;
  variance: number;
  notes: string | null;
  status: "pending" | "verified" | "discrepancy";
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
}

export interface BranchExpenseRecord {
  id: string;
  branch_id: string | null;
  category: string;
  description: string;
  amount: number;
  payment_method: string;
  receipt_ref: string | null;
  expense_date: string;
  recorded_by: string | null;
  approved_by: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

export interface SystemSettingsRecord {
  id: number;
  maker_checker_enabled: boolean;
  branch_manager_approval_limit: number;
  updated_by: string | null;
  updated_at: string;
}

export interface CollateralRegisterRecord {
  id: string;
  loan_id: string | null;
  application_id: string | null;
  client_id: string;
  collateral_type: "cash" | "asset";
  cash_amount: number;
  description: string | null;
  serial_or_ref: string | null;
  estimated_value: number;
  custody_status: "pending_intake" | "held_in_vault" | "released" | "seized";
  custodian_notes: string | null;
  intake_by: string | null;
  released_by: string | null;
  released_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupportTicketRecord {
  id: string;
  client_id: string | null;
  user_id: string | null;
  sender_name: string;
  sender_phone: string | null;
  ticket_type: "inquiry" | "loan_renewal" | "callback" | "complaint";
  requested_amount: number | null;
  subject: string;
  message: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  staff_reply: string | null;
  replied_by: string | null;
  replied_at: string | null;
  created_at: string;
}
