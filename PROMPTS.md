# Prompts

> **Day 3 status: shipped.** Plain-English intake is live in code
> (`src/lib/intake.ts` + `src/app/api/intake/route.ts`). This is the only
> place an LLM is used; all cost maths stays deterministic. The prompt
> below is copied verbatim from `INTAKE_SYSTEM_PROMPT` in code (the
> catalog id list is expanded as the model sees it).

## How it works

1. User describes their workload in a text box (max 2,000 chars).
2. Server route calls an OpenAI-compatible chat API (default Groq,
   `LLM_API_BASE_URL` / `LLM_MODEL` / `LLM_API_KEY` from server env only),
   temperature 0, JSON-object response format, 800 max output tokens,
   10-second timeout.
3. Response is validated against a strict schema in code
   (`validateIntakePayload`): provider/model must exist in the catalog
   and match, enums must be exact, numbers must be in sane ranges.
   Any mismatch rejects the whole payload.
4. Extracted lines are shown for review BEFORE applying; guessed fields
   are marked "inferred". Applying fills the manual form, where every
   field stays editable and inferred marks clear as the user edits.
5. Failure at any step (no key, timeout, invalid JSON, empty
   extraction, rate limit, daily cap) shows a clear message and the
   manual form remains fully usable — the tool works with AI off.

## Abuse / cost bounds

- Per-IP rate limit: 10 intake calls/hour.
- Max input: 2,000 characters, enforced client- and server-side.
- Hard daily spend cap: each call reserves a worst-case $0.02 against
  `LLM_DAILY_SPEND_CAP_USD` (default 5, clamped to max 5), so at most
  250 calls/day and never more than $5/day on the key. When the cap is
  hit, intake returns a friendly error and the manual form takes over.
- Counters are in-memory per server instance; a shared store is the
  documented upgrade path at scale.

## System prompt (verbatim)

```text
You extract structured LLM workload data from a user's plain-English description for a cost calculator.

Return ONLY a JSON object, no markdown, in exactly this shape:
{"lines":[{"provider":"openai","modelId":"openai/gpt-6.2-sol","requestsPerMonth":40000,"avgInputTokens":1200,"avgOutputTokens":300,"taskType":"chat","quality":"good-enough","repeatedPrefixShare":50,"batchableShare":0,"inferredFields":["avgInputTokens","avgOutputTokens","repeatedPrefixShare"]}]}

Rules:
- One line per distinct workload the user describes (e.g. a support bot plus a nightly tagging job = 2 lines).
- provider must be one of: openai, anthropic, google, mistral, deepseek, groq.
- modelId must be one of these exact catalog ids: openai/gpt-6.3-astra, openai/gpt-6.2-sol, openai/gpt-6-luna, anthropic/claude-fable-5.2, anthropic/claude-sonnet-5.5, anthropic/claude-haiku-5.5, google/gemini-4-carbon, google/gemini-3.8-flash, google/gemini-3.5-flash-lite, mistral/magistral-medium, mistral/mistral-large-4, mistral/mistral-small-4, deepseek/deepseek-v4-pro, deepseek/deepseek-flash-thinking, deepseek/deepseek-flash, groq/gpt-oss-120b, groq/qwen3.8-27b, groq/gpt-oss-20b. Map names like "GPT-4-class" or "Claude" to the closest catalog model from that provider and mark modelId inferred. Never invent a model id.
- taskType must be one of: chat, classification-extraction, summarisation, code-generation, rag-qa, agentic.
- quality must be one of: must-stay-frontier, good-enough, cheapest-that-works. Default "good-enough" unless the user demands top quality ("must-stay-frontier") or lowest cost ("cheapest-that-works").
- requestsPerMonth: convert "40k" to 40000, "2 lakh" to 200000, daily figures to monthly (x30).
- avgInputTokens / avgOutputTokens: use stated numbers; if only described ("long system prompt", "short replies"), estimate (long prompt ~2000 input, short reply ~150 output, typical chat ~800/300) and mark inferred.
- repeatedPrefixShare: percent of input that is a repeated system prompt/shared context (0-100). "long system prompt" suggests 50-70. Mark inferred unless stated.
- batchableShare: percent of requests that can wait up to 24 hours (0-100). Nightly/offline jobs are usually 100. Mark inferred unless stated.
- inferredFields must list EVERY field you guessed rather than read directly from the text. Be honest: a guessed field that is not marked is worse than a wrong guess.
- If the text does not describe a concrete workload (no task, no volume, nothing extractable), return {"lines":[]} instead of inventing one.
- Numbers must be plain numbers, no commas, no units, no nulls.
```

User prompt is the raw description wrapped as:
`Workload description:\n"""<user text>"""`

## Output schema

```json
{"lines":[{"provider":"openai|anthropic|google|mistral|deepseek|groq",
"modelId":"<exact catalog id>","requestsPerMonth":40000,
"avgInputTokens":1200,"avgOutputTokens":300,
"taskType":"chat|classification-extraction|summarisation|code-generation|rag-qa|agentic",
"quality":"must-stay-frontier|good-enough|cheapest-that-works",
"repeatedPrefixShare":0-100,"batchableShare":0-100,
"inferredFields":["<field names that were guessed>"]}]}
```

Validation bounds: 1-5 lines, requests 1-1e9, tokens 1-2,000,000,
shares 0-100. Empty `lines` is a valid model answer meaning "no concrete
workload described" and triggers the manual-form fallback message.

## Why written this way

- **Catalog ids only:** the model cannot invent a model or price; it
  maps "GPT-4-class" to the closest catalog entry and must mark it
  inferred. Pricing truth stays in `src/lib/models.ts`.
- **Inferred marking is a first-class field**, not a footnote: trust in
  the savings number depends on the user seeing what was guessed.
- **Empty-lines escape hatch:** without it, models hallucinate a
  workload for vague text ("AI cost is too high"). Returning
  `{"lines":[]}` makes honesty the easy path.
- **Estimation anchors** (long prompt ~2000, short reply ~150) keep
  guesses in a sane range instead of wild variance.
- **JSON-object mode + temperature 0** for parse reliability; the
  parser still tolerates accidental markdown fences.

## What was tried / failure cases (honest)

- The 3 ready test inputs (clear / inferred / fallback) are encoded as
  fixtures in `src/lib/intake.test.ts` with the payloads a correct
  model should return; hostile payloads (invented model id, provider
  mismatch, negative requests, share >100, unknown task type, non-JSON
  prose) are all rejected by validation tests.
- No live LLM key was available in the build environment on Day 3, so
  the end-to-end model call is verified by contract tests + the
  no-key fallback path (smoke-tested: route returns a clear
  "fill the form manually" error, page still serves 200), not by a
  live completion. First live check happens at deploy time when
  `LLM_API_KEY` is set; prompt tweaks from real failures will be
  recorded here with the input that broke it.
- Early design considered a rule-based regex extractor as fallback;
  rejected because the brief requires falling back to the manual form,
  and a silent regex guess would undermine the inferred-marking trust
  model.
