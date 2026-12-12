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
