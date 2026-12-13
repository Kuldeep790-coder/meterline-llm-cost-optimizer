# Tests

Run with `npm test` (Vitest). CI runs lint, type-check, tests and build
on every push to `main`.

## Current tests — 25 tests (Day 2)

### `src/lib/cost.test.ts` (12 tests)

| Test | Covers |
|---|---|
| computes monthly cost from requests and average tokens | Core formula: requests × avg tokens, input/output priced separately per 1M |
| returns zero cost for zero requests | Zero-volume edge case |
| treats negative and NaN inputs as zero | Hostile/invalid user input cannot produce negative or NaN money |
| returns null cost for unknown/unpriced model | Unpriced lines are excluded, never guessed |
| prices Groq GPT-OSS models verified on Day 2 | Groq catalog replacement priced from official GroqDocs |
| sums multiple lines and annualises | Multi-line total + ×12 annual figure |
| flags unpriced lines and excludes them | Summary warns instead of silently understating |
| handles an empty workload | Empty state |
| clamps percentages to 0–100 | Repeated-prefix / batchable share bounds |
| sanitises non-finite values | Infinity / non-numeric input |
| catalog covers six providers × flagship/mid/small | Assignment catalog requirement |
| every price has source URL + checked date; TODO ⇒ null | Pricing honesty rule enforced by test |

### `src/lib/optimizer.test.ts` (13 tests, Day 2)

| Test | Covers |
|---|---|
| quality floors per task/requirement | Frontier lock, agentic/code floors |
| routing off for frontier-locked/agentic | Routing never violates quality bar |
| recommends cheaper model meeting floor | Downgrade logic |
| never recommends below flagship when required | Quality floor enforcement |
| lever savings sum exactly to current − optimised | **No double-counting proof** |
| caching claims nothing on 100%-batchable line | Batch/caching non-stacking |
| batch saving uses published discount | Batch lever |
| Meterline lever is 20% of remaining cost | Committed-capacity lever |
| already-cheapest line: no downgrade, still optimises | Honest zero downgrade |
| Groq GPT-OSS line priced + optimisable | Day 2 Groq verification |
| DeepSeek peak blend (1.2x) | Provider edge case |
| Haiku 5x repricing over 100k tokens | Provider edge case |
| aggregation + annualising + low-savings flag | Summary + honest <$50 message |

## Planned (Day 3)

- ≥2 tests validating LLM intake output against the schema (valid
  payload passes; malformed/missing fields rejected with fallback).
