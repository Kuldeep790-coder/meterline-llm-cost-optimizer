# Tests

Run with `npm test` (Vitest). CI runs lint, type-check, tests and build
on every push to `main`.

## Current tests — 39 tests (Day 4)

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

### `src/lib/intake.test.ts` (6 tests, Day 3)

| Test | Covers |
|---|---|
| accepts the clear-case payload | Test input 1 fixture: stated values extracted, schema passes |
| keeps inferred marking for the guess-heavy case | Test input 2 fixture: guessed fields marked, unknown markers dropped |
| rejects empty extraction → manual fallback | Test input 3 fixture: vague text, `{"lines":[]}` rejected with fallback message |
| rejects invalid JSON and markdown-wrapped junk | Non-JSON prose rejected; code-fenced valid JSON tolerated |
| rejects invented models / provider mismatch / absurd numbers | Hallucinated model id, wrong provider, negative requests, share >100, unknown task |
| top-3 options sorted, always include current | Day 3 comparison: cost order, current baseline, trade-off text |

### `src/lib/leads.test.ts` (5 tests, Day 4)

| Test | Covers |
|---|---|
| accepts a valid lead and normalises email | Trim/lowercase, spend band + intent kept |
| rejects invalid emails and unknown spend bands | Format, band enum, length bounds |
| rejects honeypot-filled bot submissions | Bot autofill trap |
| defaults unknown intent to save-report | Intent enum safety |
| rate limiter allows limit then blocks | 5/IP/window, other IPs unaffected, window recovery |

### `src/lib/report.test.ts` (3 tests, Day 4)

| Test | Covers |
|---|---|
| round-trips workload lines | Encode/decode + URL-safe path |
| strips PII and internal ids | Email/company/id never in public link |
| rejects tampered or garbage data | Invented model / invalid payload rejected |
