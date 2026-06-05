// mortgage money-math, done so it cannot silently lose cents.
//
// Three correctness rules a servicing copilot must never break:
//   1. Money is integer cents, never floating-point dollars.
//      0.1 + 0.2 === 0.30000000000000004 — float silently loses/creates fractions
//      of a cent; over thousands of accruals that is a real reconciliation gap.
//   2. The day-count convention is explicit (here: Actual/365-Fixed) and never
//      mixed, computed in UTC so a DST transition can't add or drop a day.
//   3. Rounding to the cent is half-up, applied once per statement period — not
//      per-day-then-summed, which accumulates drift.
//
// All money inputs/outputs are integer cents (e.g. $1,234.56 -> 123456).

// Half-up integer division for non-negative BigInt operands.
function roundDivHalfUp(numerator, denominator) {
  const q = numerator / denominator;
  const r = numerator % denominator;
  return 2n * r >= denominator ? q + 1n : q;
}

// Interest accrued on `principalCents` at `annualRatePct` over `days`, Actual/365F,
// rounded to the cent once over the whole period.
export function accruedInterestCents(principalCents, annualRatePct, days) {
  if (!Number.isInteger(principalCents) || principalCents < 0) throw new Error("principalCents must be a non-negative integer");
  if (!Number.isInteger(days) || days < 0) throw new Error("days must be a non-negative integer");
  const p = BigInt(principalCents);
  const rateScaled = BigInt(Math.round(annualRatePct * 100)); // 0.01%-units; 8.99% -> 899
  const d = BigInt(days);
  // p * (rateScaled/10000) * days / 365  ==  p*rateScaled*d / (10000*365)
  return Number(roundDivHalfUp(p * rateScaled * d, 3650000n));
}

// Per-diem (one day) interest, for display on a statement.
export function perDiemCents(principalCents, annualRatePct) {
  return accruedInterestCents(principalCents, annualRatePct, 1);
}

// Whole calendar days between two ISO dates (YYYY-MM-DD), in UTC.
export function daysBetween(isoStart, isoEnd) {
  const toUTC = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) throw new Error(`bad ISO date: ${s}`);
    return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  };
  return Math.round((toUTC(isoEnd) - toUTC(isoStart)) / 86400000);
}

// Payoff / discharge statement to a given date.
export function payoffStatement({ principalCents, annualRatePct, lenderFeeCents = 0, lastAccruedDate, payoffDate }) {
  const days = daysBetween(lastAccruedDate, payoffDate);
  if (days < 0) throw new Error("payoffDate is before lastAccruedDate");
  const interestCents = accruedInterestCents(principalCents, annualRatePct, days);
  const totalCents = principalCents + interestCents + lenderFeeCents;
  return { days, principalCents, interestCents, lenderFeeCents, totalCents };
}

// Loan-to-value in basis points (integer; 75.00% -> 7500), no float drift.
export function ltvBps(loanCents, appraisedValueCents) {
  if (!Number.isInteger(loanCents) || loanCents < 0) throw new Error("loanCents must be a non-negative integer");
  if (!Number.isInteger(appraisedValueCents) || appraisedValueCents <= 0) throw new Error("appraisedValueCents must be a positive integer");
  return Number(roundDivHalfUp(BigInt(loanCents) * 10000n, BigInt(appraisedValueCents)));
}

// Display helper.
export function formatCents(c) {
  const sign = c < 0 ? "-" : "";
  const a = Math.abs(c);
  return `${sign}$${Math.trunc(a / 100).toLocaleString("en-US")}.${String(a % 100).padStart(2, "0")}`;
}
