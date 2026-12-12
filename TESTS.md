# Tests

Run with `npm test` (Vitest). CI runs lint, type-check, tests and build
on every push to `main`.

## Current tests — `src/lib/cost.test.ts` (11 tests, Day 1)

| Test | Covers |
|---|---|
| computes monthly cost from requests and average tokens | Core formula: requests × avg tokens, input/output priced separately per 1M |
| returns zero cost for zero requests | Zero-volume edge case |
| treats negative and NaN inputs as zero | Hostile/invalid user input cannot produce negative or NaN money |
| returns null cost for unverified-price model | TODO pricing (Groq) is excluded, never guessed |
| sums multiple lines and annualises | Multi-line total + ×12 annual figure |
| flags unpriced lines and excludes them | Summary warns instead of silently understating |
| handles an empty workload | Empty state |
| clamps percentages to 0–100 | Repeated-prefix / batchable share bounds |
| sanitises non-finite values | Infinity / non-numeric input |
| catalog covers six providers × flagship/mid/small | Assignment catalog requirement |
| every price has source URL + checked date; TODO ⇒ null | Pricing honesty rule enforced by test |

## Planned (Days 2–3, to reach the brief's minimums)

- ≥5 cost-engine tests including one proving levers are not
  double-counted (apply downgrade + caching + batch + routing to one
  line; assert combined saving ≤ sum of independent savings and equals
  the fixed-order calculation).
- ≥2 tests validating LLM intake output against the schema (valid
  payload passes; malformed/missing fields rejected with fallback).
- Boundary tests: 100% repeated prefix, 100% batchable, frontier-locked
  quality requirement produces no downgrade suggestion.
