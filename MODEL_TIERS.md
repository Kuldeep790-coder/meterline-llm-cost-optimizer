# Model Tiers

How TokenTrim decides whether a cheaper model is "good enough" for a
task. The engine (`src/lib/optimizer.ts`) uses three quality tiers —
**flagship / mid / small** — and a minimum tier ("floor") per task type
and user quality requirement. The recommended model is the cheapest
priced model at or above the floor for that line's token mix.

## Quality tiers

- **Flagship:** OpenAI GPT-6.3 Astra, Anthropic Claude Fable 5.2,
  Google Gemini 4 Carbon, Mistral Magistral Medium, DeepSeek V4 Pro,
  GPT-OSS 120B (Groq).
- **Mid:** GPT-6.2 Sol, Claude Sonnet 5.5, Gemini 3.8 Flash,
  Mistral Large 4, DeepSeek Flash (thinking), Qwen3.8-27B (Groq).
- **Small:** GPT-6 Luna, Claude Haiku 5.5, Gemini 3.5 Flash-Lite,
  Mistral Small 4, DeepSeek Flash (non-thinking), GPT-OSS 20B (Groq).

## Minimum tier per task type

| Task type | "Good enough" floor | "Cheapest that works" floor | Why |
|---|---|---|---|
| Chat | mid | small | Support/chat quality is user-visible; small models handle scripted flows, mid handles open-ended ones |
| Classification / extraction | small | small | Structured, narrow tasks; providers position small models exactly here |
| Summarisation | mid | small | Long inputs punish weak models on faithfulness; short summaries are fine on small |
| Code generation | mid | mid | Coding benchmarks show a steep quality cliff below mid tier |
| RAG / Q&A | mid | small | Grounding/faithfulness needs mid; simple lookup Q&A works on small |
| Agentic / multi-step | flagship | mid | Errors compound across steps; under-powered agents fail expensively |

"Must stay frontier" always floors at flagship and disables routing.

## Evidence

- Cross-provider quality/price comparison:
  Artificial Analysis leaderboard — https://artificialanalysis.ai/leaderboards/models
- Human-preference chat quality:
  LMArena leaderboard — https://lmarena.ai/leaderboard
- Coding: SWE-bench — https://www.swebench.com/ and each provider's
  model page. Groq's official pages report GPT-OSS 120B at MMLU 90.0 /
  SWE-Bench Verified 62.4, GPT-OSS 20B at MMLU 85.3 / SWE-Bench
  Verified 60.7, and Qwen3.8-27B at GPQA Diamond 89.2 / LiveCodeBench
  v6 90.3 (https://console.groq.com/docs/model/openai/gpt-oss-120b,
  https://console.groq.com/docs/model/openai/gpt-oss-20b,
  https://console.groq.com/docs/model/qwen/qwen3.8-27b).
- Provider positioning/pricing pages (checked dates in
  PRICING_SOURCES.md): OpenAI https://developers.openai.com/api/docs/pricing,
  Anthropic https://platform.claude.com/docs/en/about-claude/pricing,
  Google https://ai.google.dev/gemini-api/docs/pricing,
  Mistral https://docs.mistral.ai/inference/pricing,
  DeepSeek https://api-docs.deepseek.com/quick_start/pricing.

## Judgement calls (where evidence is thin or conflicting)

- **Tiers are within-provider positioning, not a global ranking.** A
  "mid" model from one provider may beat a "flagship" from another on a
  given benchmark. The engine only uses tiers as a floor and then
  chooses purely on price; the top-3 comparison (Day 3) will show the
  trade-off explicitly instead of hiding it.
- **Qwen3.8-27B is "mid" by size/positioning but priced above the Groq
  flagship on output tokens** ($4.00 vs $0.71 per 1M). Its published
  coding/reasoning benchmarks are frontier-level, so on quality alone
  it could be flagship; we keep it mid because Groq positions GPT-OSS
  120B as the flagship open-weight model, and the engine's price-first
  choice means Qwen is only recommended when it is actually cheapest
  for the token mix.
- **DeepSeek mid/small share one API model** (thinking vs
  non-thinking, same price). Thinking mode is treated as mid because it
  spends more output tokens reasoning; the price maths is identical.
- **Mistral flagship = Magistral Medium** (reasoning positioning and
  price) over Mistral Large 4; benchmark coverage for both is thinner
  than for OpenAI/Anthropic/Google, so this is the weakest placement.
- **Routing easy-share (60% / 30% / 0%)** is an assumption, not a
  measurement; it is stated in the UI copy and in optimizer.ts, and
  customer conversations may revise it.
