# Pricing Sources

All prices are USD per 1M tokens, standard tier, checked **2026-12-12**
against the official provider page listed. "Cached input" is the cache
read price. Batch = discount on the batchable share.

## OpenAI — https://developers.openai.com/api/docs/pricing

| Model | Tier | Input | Output | Cached input | Batch |
|---|---|---|---|---|---|
| GPT-6.3 Astra (`gpt-6.3-astra`) | flagship | $8.00 | $40.00 | $0.40 | 30% off background (2h); 40% (8h) |
| GPT-6.2 Sol (`gpt-6.2-sol`) | mid | $2.00 | $10.00 | $0.10 | 30% / 40% as above |
| GPT-6 Luna (`gpt-6-luna`) | small | $0.10 | $0.50 | $0.01 | 30% / 40% as above |

Cache writes are priced separately (30-min and 12-hour writes); Day 2
caching maths must decide how to amortise writes.

## Anthropic — https://platform.claude.com/docs/en/about-claude/pricing

| Model | Tier | Input | Output | Cached input (read) | Batch |
|---|---|---|---|---|---|
| Claude Fable 5.2 | flagship | $8.00 | $40.00 | $0.20 | 50% off |
| Claude Sonnet 5.5 | mid | $2.00 | $10.00 | $0.10 | 50% off |
| Claude Haiku 5.5 | small | $0.10 | $0.50 | $0.01 | 50% off |

Notes: Haiku 5.5 rate is for prompts up to 100,000 tokens; longer prompts
are $0.50/$2.50 with $0.05 cache read. Cache write = 1.25x base input
(5-min) or 2x (1-hour). Claude Opus 5.5 ($4/$20) exists between Fable
and Sonnet; not in the Day 1 catalog to keep three tiers per provider.

## Google Gemini — https://ai.google.dev/gemini-api/docs/pricing

| Model | Tier | Input | Output | Cached input | Batch |
|---|---|---|---|---|---|
| Gemini 4 Carbon (`gemini-4-carbon`) | flagship | $4.00 | $20.00 | $0.20 | 50% off |
| Gemini 3.8 Flash (`gemini-3.8-flash`) | mid | $0.75 | $3.75 | $0.075 | 50% off |
| Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) | small | $0.30 | $2.50 | $0.03 | 50% off |

Notes: Gemini 3.8 Flash price is introductory through 2026-12-31 and
doubles 2027-01-01 ($1.50/$7.50, cache $0.15) — re-check before
submission. Gemini also charges cache storage per hour; ignored in Day 1
maths, flagged for Day 2.

## Mistral — https://docs.mistral.ai/inference/pricing

| Model | Tier | Input | Output | Cached input | Batch |
|---|---|---|---|---|---|
| Magistral Medium | flagship | $2.00 | $5.00 | not published | not published |
| Mistral Large 4 | mid | $0.70 | $2.10 | $0.07 | not published |
| Mistral Small 4 | small | $0.15 | $0.60 | not published | not published |

Notes: tiering is by price/reasoning positioning; MODEL_TIERS.md must
back this with benchmarks on Day 2. Regional (EU) inference adds 10%.

## DeepSeek — https://api-docs.deepseek.com/quick_start/pricing

| Model | Tier | Input (cache miss) | Output | Cached input (hit) | Batch |
|---|---|---|---|---|---|
| DeepSeek V4 Pro (`deepseek-v4-pro`) | flagship | $0.66 | $1.98 | $0.022 | n/a |
| DeepSeek Flash thinking (`deepseek-flash`) | mid | $0.15 | $0.60 | $0.003 | n/a |
| DeepSeek Flash non-thinking (`deepseek-flash`) | small | $0.15 | $0.60 | $0.003 | n/a |

Notes: rates above are **off-peak**. Peak hours (01:00–04:00 and
06:00–10:00 UTC, Mon–Fri excl. Chinese public holidays) are exactly 2x.
DeepSeek lists only two API models, so mid/small share one model in
different modes — placeholder tiering to revisit Day 2. Day 2 should
model an assumed peak share instead of silently using off-peak.

## Llama via Groq — https://groq.com/pricing — TODO

| Model | Tier | Input | Output | Cached input | Batch |
|---|---|---|---|---|---|
| Llama 3.3 70B Versatile | flagship | TODO | TODO | TODO | 50% off (Batch API docs) |
| Llama 4 Scout 17B | mid | TODO | TODO | TODO | 50% off |
| Llama 3.1 8B Instant | small | TODO | TODO | TODO | 50% off |

**Status:** the official Groq pricing page did not expose per-token
prices to our fetch on 2026-12-12, and secondary sources conflict
(including on whether Llama 3.1 8B Instant is retired). Per the honesty
rule, prices are `null` in code and excluded from totals with a UI
warning. **Day 2 task:** open the official page manually, record prices
+ checked date here and in `src/lib/models.ts`, confirm model
availability.
