# mortgage-money-math

A small, dependency-free demonstration of the correctness discipline mortgage
servicing requires: **money math that cannot silently lose cents.**

In servicing, a wrong number isn't a UI bug — it's a reconciliation or compliance
event. This module shows how I'd build the money-critical core of a servicing
copilot so the common silent-error traps simply can't occur:

1. **Integer cents, never float dollars.** `0.1 + 0.2 === 0.30000000000000004`.
   Float silently loses fractions of a cent; over thousands of accruals that's a
   real gap. Every value here is integer cents.
2. **Explicit day-count (Actual/365-Fixed), never mixed.** Per-diem interest is
   computed against a stated basis, in UTC so a DST transition can't add/drop a day.
3. **Round once per statement period, half-up.** Rounding per-day then summing
   drifts — the tests include a 30-day payoff where doing it wrong produces a
   9-cent error.

## Run

    node --test

(7 tests, zero dependencies.)

## API

- `accruedInterestCents(principalCents, annualRatePct, days)` / `perDiemCents(...)`
- `payoffStatement({ principalCents, annualRatePct, lenderFeeCents, lastAccruedDate, payoffDate })`
- `ltvBps(loanCents, appraisedValueCents)` — loan-to-value in basis points
- `daysBetween(isoStart, isoEnd)` — UTC, DST- and leap-day-proof
- `formatCents(cents)`

## Why

This is the same silent-divergence discipline I used to find and fix wrong-results
bugs in five production databases this month (PowerSync, Rocicorp's Zero, InstantDB,
ElectricSQL, Dexie). Mortgage money-math is the same problem with higher stakes.
