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

## Open-weight via Groq — verified 2026-12-13 on official GroqDocs

Day 1 listed Llama models on Groq with TODO prices. On Day 2 the Groq
changelog (https://console.groq.com/docs/changelog) confirmed those
entries are retired for free/Developer tiers: Llama 3.1 8B Instant and
Llama 3.3 70B Versatile shut down 2026-08-16, Llama 4 Scout shut down
2026-07-17. They were replaced with the current hosted open-weight
lineup below, priced from each model's official GroqDocs page.

| Model | Tier | Input | Output | Cached input | Batch | Source |
|---|---|---|---|---|---|---|
| GPT-OSS 120B (`openai/gpt-oss-120b`) | flagship | $0.33 | $0.71 | $0.17 | 50% off | https://console.groq.com/docs/model/openai/gpt-oss-120b |
| Qwen3.8-27B (`qwen/qwen3.8-27b`) | mid | $0.80 | $4.00 | not published | not listed | https://console.groq.com/docs/model/qwen/qwen3.8-27b |
| GPT-OSS 20B (`openai/gpt-oss-20b`) | small | $0.17 | $0.36 | $0.09 | 50% off | https://console.groq.com/docs/model/openai/gpt-oss-20b |

Notes: Groq prompt caching is a 50% discount on cached input tokens,
supported on both GPT-OSS models (https://console.groq.com/docs/prompt-caching).
Groq Batch API is 50% off and explicitly does **not stack** with
prompt-caching discounts (https://console.groq.com/docs/batch) — the
savings engine therefore applies caching only to the non-batchable
share. Qwen3.8-27B appears on neither the caching nor the batch
supported-model list, so both stay `null` in code. Its output price is
higher than GPT-OSS 120B's; "mid" is a quality/size tier, not a price
ranking (see MODEL_TIERS.md).

## Savings-engine assumptions (Day 2)

- DeepSeek catalog prices are off-peak (peak = 2x). The engine assumes
  20% of traffic lands in peak windows → effective 1.2x multiplier.
- Claude Haiku 5.5 lines with average input over 100,000 tokens are
  priced at the published 5x long-prompt rate.
- Cache-write fees and Gemini cache-storage-per-hour are treated as
  amortised/ignored, so the caching lever is an upper bound.
- Routing assumes 60% of synchronous chat/classification/summarisation/
  RAG traffic is "easy", 30% for code generation, 0% for agentic or
  frontier-locked lines.
- Meterline committed capacity is a flat 20% off the remaining cost,
  per the assignment brief.
