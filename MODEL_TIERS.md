# Model Tiers

> **Day 1 status: placeholder structure.** Tier placement below is by
> provider positioning and price only. Day 2 task: back every placement
> with a public benchmark/leaderboard/provider-doc link per task type,
> and record judgement calls where benchmarks disagree.

## Quality tiers (draft)

- **Frontier:** OpenAI GPT-6.3 Astra, Anthropic Claude Fable 5.2,
  Google Gemini 4 Carbon, Mistral Magistral Medium, DeepSeek V4 Pro.
- **Mid:** GPT-6.2 Sol, Claude Sonnet 5.5, Gemini 3.8 Flash,
  Mistral Large 4, DeepSeek Flash (thinking), Llama 3.3 70B (Groq).
- **Small:** GPT-6 Luna, Claude Haiku 5.5, Gemini 3.5 Flash-Lite,
  Mistral Small 4, DeepSeek Flash (non-thinking), Llama 3.1 8B (Groq).

## Per-task-type notes (to evidence on Day 2)

| Task type | Draft minimum tier | Evidence needed |
|---|---|---|
| Chat | small–mid | Leaderboard chat scores |
| Classification / extraction | small | Provider docs positioning small models for extraction (e.g. Haiku) |
| Summarisation | small–mid | Long-context benchmarks |
| Code generation | mid–frontier | SWE-style benchmarks |
| RAG / Q&A | mid | Faithfulness/grounding evals |
| Agentic / multi-step | frontier | Agentic benchmarks |

## Judgement notes

- DeepSeek mid/small share one API model (thinking vs non-thinking);
  treat as one tier with different expected output lengths until
  evidence says otherwise.
- Mistral flagship choice (Magistral Medium over Large 4) is by price
  and reasoning positioning; verify with benchmarks.
- Llama placements are provisional until Groq availability/pricing is
  verified (see PRICING_SOURCES.md TODO).
