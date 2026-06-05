import { test } from "node:test";
import assert from "node:assert/strict";
import { accruedInterestCents, perDiemCents, daysBetween, payoffStatement, ltvBps, formatCents } from "./money.mjs";

test("accrued interest is exact integer cents (Actual/365F, rounded once)", () => {
  // $100,000.00 at 8.99% for 30 days = 100000 * 0.0899 * 30/365 = $738.90
  assert.equal(accruedInterestCents(10_000_000, 8.99, 30), 73_890);
  // one day = $24.63
  assert.equal(perDiemCents(10_000_000, 8.99), 2_463);
});

test("rounds once per period, not per-day-then-summed (silent drift)", () => {
  // $10,000.00 at 8.99% for 30 days.
  const correct = accruedInterestCents(1_000_000, 8.99, 30); // $73.89
  const drifted = perDiemCents(1_000_000, 8.99) * 30;        // $73.80
  assert.equal(correct, 7_389);
  assert.equal(drifted, 7_380);
  assert.notEqual(correct, drifted); // 9-cent silent error if you round per-day then sum
});

test("payoff statement = principal + accrued interest + fees", () => {
  const s = payoffStatement({ principalCents: 10_000_000, annualRatePct: 8.99, lenderFeeCents: 25_000, lastAccruedDate: "2026-01-01", payoffDate: "2026-01-31" });
  assert.equal(s.days, 30);
  assert.equal(s.interestCents, 73_890);
  assert.equal(s.totalCents, 10_098_890); // $100,988.90
});

test("daysBetween counts leap day and is DST-proof (UTC)", () => {
  assert.equal(daysBetween("2026-01-01", "2026-01-31"), 30);
  assert.equal(daysBetween("2024-02-28", "2024-03-01"), 2); // 2024 leap year (Feb 29)
  assert.equal(daysBetween("2023-02-28", "2023-03-01"), 1); // 2023 non-leap
  assert.equal(daysBetween("2026-03-07", "2026-03-09"), 2); // spans US DST change
});

test("LTV in basis points, no float drift", () => {
  assert.equal(ltvBps(37_500_000, 50_000_000), 7_500); // $375k / $500k = 75.00%
  assert.equal(ltvBps(10_000_000, 30_000_000), 3_333); // 33.33%
});

test("integer cents avoid the float cent-loss naive dollar math hits", () => {
  let naive = 0;
  for (let i = 0; i < 10; i++) naive += 0.1; // expect $1.00
  assert.notEqual(naive, 1.0);               // 0.9999999999999999 — silently wrong
  let cents = 0;
  for (let i = 0; i < 10; i++) cents += 10;
  assert.equal(cents, 100);
});

test("formatCents", () => {
  assert.equal(formatCents(10_098_890), "$100,988.90");
  assert.equal(formatCents(2_463), "$24.63");
});
