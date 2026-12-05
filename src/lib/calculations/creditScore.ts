export interface CreditScoreResult {
  tier: "New" | "Bronze" | "Silver" | "Gold";
  score: number;
  completedLoans: number;
  onTimeRate: number;
  recommendedLimit: number;
  badgeClass: string;
}

export function computeBorrowerCreditScore(
  loans: Array<{
    id: string;
    principal: number;
    status: string;
  }>,
  schedules: Array<{
    loan_id: string;
    due_date: string;
    status: string;
    paid_at: string | null;
  }>
): CreditScoreResult {
  if (!loans || loans.length === 0) {
    return {
      tier: "New",
      score: 60,
      completedLoans: 0,
      onTimeRate: 100,
      recommendedLimit: 2000,
      badgeClass: "bg-gray-100 text-gray-700 border-gray-200",
    };
  }

  const completedLoans = loans.filter((l) => l.status === "closed").length;
  const writtenOff = loans.filter(
    (l) => l.status === "written_off" || l.status === "defaulted"
  ).length;
  const maxPrincipal = Math.max(...loans.map((l) => Number(l.principal || 0)), 1000);

  const paidSchedules = schedules.filter((s) => s.status === "paid");
  const overdueOrLate = schedules.filter((s) => {
    if (s.status === "overdue") return true;
    if (s.status === "paid" && s.paid_at) {
      return s.paid_at.split("T")[0] > s.due_date;
    }
    return false;
  }).length;

  const evaluated = Math.max(1, paidSchedules.length + overdueOrLate);
  const onTimeRate = Math.round(
    (Math.max(0, paidSchedules.length - overdueOrLate) / evaluated) * 100
  );

  let score = 60 + completedLoans * 12 + Math.round((onTimeRate - 70) * 0.4) - writtenOff * 35;
  score = Math.max(10, Math.min(100, score));

  if (writtenOff > 0 || score < 55) {
    return {
      tier: "Bronze",
      score,
      completedLoans,
      onTimeRate,
      recommendedLimit: Math.min(2000, maxPrincipal),
      badgeClass: "bg-amber-100 text-amber-800 border-amber-300",
    };
  }

  if (completedLoans >= 2 && onTimeRate >= 85 && score >= 82) {
    return {
      tier: "Gold",
      score,
      completedLoans,
      onTimeRate,
      recommendedLimit: Math.round(maxPrincipal * 1.5),
      badgeClass: "bg-yellow-100 text-yellow-900 border-yellow-400",
    };
  }

  if (completedLoans >= 1 && onTimeRate >= 70) {
    return {
      tier: "Silver",
      score,
      completedLoans,
      onTimeRate,
      recommendedLimit: Math.round(maxPrincipal * 1.25),
      badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
    };
  }

  return {
    tier: "Bronze",
    score,
    completedLoans,
    onTimeRate,
    recommendedLimit: Math.max(2000, maxPrincipal),
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  };
}
