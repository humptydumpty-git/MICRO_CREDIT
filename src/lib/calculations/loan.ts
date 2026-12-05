import { addWeeks, format } from "date-fns";

export const LOAN_INTEREST_RATE = 0.2; // 20% flat
export const LOAN_TENURE_WEEKS = 12; // 12 weeks
export const LOAN_DEPOSIT_RATE = 0.1; // 10% collateral deposit

export interface LoanCalculationInput {
  principal: number;
}

export interface LoanCalculationResult {
  principal: number;
  depositAmount: number;
  interestAmount: number;
  totalRepayable: number;
  weeklyInstallment: number;
  tenureWeeks: number;
  interestRatePercent: number;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateLoan({ principal }: LoanCalculationInput): LoanCalculationResult {
  const safePrincipal = Number.isFinite(principal) && principal > 0 ? roundMoney(principal) : 0;
  const depositAmount = roundMoney(safePrincipal * LOAN_DEPOSIT_RATE);
  const interestAmount = roundMoney(safePrincipal * LOAN_INTEREST_RATE);
  const totalRepayable = roundMoney(safePrincipal + interestAmount);
  const weeklyInstallment = roundMoney(totalRepayable / LOAN_TENURE_WEEKS);

  return {
    principal: safePrincipal,
    depositAmount,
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
