# Build Log

## Day 1 — 2026-12-12

**Hours worked:** 1

**Shipped today:** Named the tool TokenTrim by Meterline. Scaffolded
Next.js + TypeScript + Tailwind app with an accessible landing page,
multi-line workload form (provider/model, requests/month, average
input/output tokens, task type, quality requirement, repeated-prefix
share, batchable share) persisted to localStorage, a model catalog
covering six providers (OpenAI, Anthropic, Google Gemini, Mistral,
DeepSeek, Llama via Groq) with flagship/mid/small entries, and a
deterministic current-spend calculation with a preliminary summary.
Added 11 unit tests, lint/typecheck/test scripts, GitHub Actions CI,
.env.example, and initial versions of all required docs. Verified prices
against official provider pricing pages for five of six providers.

**Learned:** Provider pricing has more structure than a single rate card:
DeepSeek charges peak/off-peak (2x), Anthropic's small model reprices
above 100k-token prompts, and Gemini's mid model has an introductory
price that doubles on 2027-01-01. The catalog needs notes/edge-case
fields, not just two numbers. Also learned React's
useSyncExternalStore pattern for reading localStorage without hydration
mismatch or setState-in-effect lint errors.

**Stuck on:** Groq's official pricing page did not expose per-token
prices to programmatic fetch, and secondary sources disagree (including
whether Llama 3.1 8B is retired). Marked Groq prices TODO/null rather
than copying a blog number.

**Tomorrow:** Day 2 — verify Groq prices manually, build the optimisation
levers (downgrade, caching, batch, routing, Meterline 20% committed
capacity) in a fixed non-double-counting order with tests, and start
MODEL_TIERS.md benchmark backing. Also begin customer-conversation
outreach (3 real conversations required).

## Day 2 — 2026-12-13

**Hours worked:** 1 (placeholder — replace with real hours)

**Shipped today:** Verified current Groq open-weight models on official
GroqDocs pages and replaced the retired Day 1 Llama entries with
GPT-OSS 120B ($0.33/$0.71, cached $0.17), Qwen3.8-27B ($0.80/$4.00) and
GPT-OSS 20B ($0.17/$0.36, cached $0.09), all batch/caching rules noted.
Built the deterministic savings engine (`src/lib/optimizer.ts`): model
downgrade to the cheapest model meeting the task quality floor, prompt
caching on the non-batchable share, batch pricing, routing of an
assumed easy share to the cheapest small model, and Meterline flat 20%
committed capacity — applied in that fixed order so savings are never
double-counted. UI now shows current vs optimised monthly/annual spend,
a per-lever savings breakdown, per-line recommendations with reasons,
and an honest under-$50/month low-savings message. MODEL_TIERS.md now
has per-task quality floors with benchmark/leaderboard sources. Tests
grew from 11 to 25, including a no-double-counting proof.

**Learned:** Groq retired its Llama lineup for free/Developer tiers in
mid-2026, and its batch discount explicitly does not stack with prompt
caching — exactly the kind of interaction that makes naive
"add up all the savings" maths wrong. Fixed-order lever application on
a running cost, with caching excluded from batchable traffic, keeps
the total honest and testable.

**Stuck on:** Qwen3.8-27B has no published cached-input or batch price
and its output price exceeds the Groq flagship's, so tier-by-quality
and tier-by-price disagree; documented as a judgement call instead of
forcing the numbers to fit. Customer conversations still not started —
contacts not yet supplied.

**Tomorrow:** Day 3 — plain-English LLM intake with schema validation
and manual-form fallback, top-3 model comparison per line, and start
customer-conversation outreach.
