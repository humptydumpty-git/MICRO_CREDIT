import { addWeeks, format } from "date-fns";

export const LOAN_INTEREST_RATE = 0.2; // 20% flat
export const LOAN_TENURE_WEEKS = 12; // 12 weeks
export const LOAN_DEPOSIT_RATE = 0.1; // 10% collateral deposit
export const LOAN_PROCESSING_FEE_RATE = 0.03; // 3% processing fee
export const MIN_WEEKS_FOR_DEPOSIT_USE = 4; // Deposit can only be applied after 4 paid weeks

export interface LoanCalculationInput {
  principal: number;
  formFee?: number;
}

export interface LoanCalculationResult {
  principal: number;
  depositAmount: number;
  processingFee: number;
  formFee: number;
  interestAmount: number;
  totalRepayable: number;
  weeklyInstallment: number;
  tenureWeeks: number;
  interestRatePercent: number;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateLoan({
  principal,
  formFee = 0,
}: LoanCalculationInput): LoanCalculationResult {
  const safePrincipal =
    Number.isFinite(principal) && principal > 0 ? roundMoney(principal) : 0;
  const safeFormFee =
    Number.isFinite(formFee) && formFee >= 0 ? roundMoney(formFee) : 0;

  const depositAmount = roundMoney(safePrincipal * LOAN_DEPOSIT_RATE);
  const processingFee = roundMoney(safePrincipal * LOAN_PROCESSING_FEE_RATE);
  const interestAmount = roundMoney(safePrincipal * LOAN_INTEREST_RATE);
  const totalRepayable = roundMoney(safePrincipal + interestAmount);
  const weeklyInstallment = roundMoney(totalRepayable / LOAN_TENURE_WEEKS);

  return {
    principal: safePrincipal,
    depositAmount,
    processingFee,
    formFee: safeFormFee,
    interestAmount,
    totalRepayable,
    weeklyInstallment,
    tenureWeeks: LOAN_TENURE_WEEKS,
    interestRatePercent: 20,
  };
}

export function generateRepaymentSchedule(principal: number, startDate = new Date()) {
  const calc = calculateLoan({ principal });
  const rows: Array<{
    week_number: number;
    due_date: string;
    amount_due: number;
    amount_paid: number;
    status: string;
  }> = [];

  let allocated = 0;
  for (let week = 1; week <= LOAN_TENURE_WEEKS; week++) {
    const isLast = week === LOAN_TENURE_WEEKS;
    const amountDue = isLast
      ? roundMoney(calc.totalRepayable - allocated)
      : calc.weeklyInstallment;
    allocated = roundMoney(allocated + amountDue);

    rows.push({
      week_number: week,
      due_date: format(addWeeks(startDate, week), "yyyy-MM-dd"),
      amount_due: amountDue,
      amount_paid: 0,
      status: "pending",
    });
  }

  return rows;
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}
