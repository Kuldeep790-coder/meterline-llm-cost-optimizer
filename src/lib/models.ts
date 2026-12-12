/**
 * Model catalog for TokenTrim.
 *
 * Pricing honesty rule (Day 1): every price below was read from the
 * provider's official pricing page on 2026-12-12, EXCEPT entries marked
 * `pricingStatus: "todo"`, where the official page could not be read
 * programmatically and the price is left as `null` instead of guessing.
 * See PRICING_SOURCES.md for the source URL behind every number.
 *
 * All prices are USD per 1 million tokens, standard (non-batch) tier.
 */

export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "llama-groq";

export type ModelTier = "flagship" | "mid" | "small";

export interface ModelInfo {
  /** Stable id used in form state, e.g. "openai/gpt-6.3-astra". */
  id: string;
  provider: ProviderId;
  providerLabel: string;
  /** Display name, e.g. "GPT-6.3 Astra". */
  name: string;
  /** Provider API model id where known. */
  apiModelId: string;
  tier: ModelTier;
  /** USD per 1M input tokens. null = not yet verified (TODO). */
  inputPricePer1M: number | null;
  /** USD per 1M output tokens. null = not yet verified (TODO). */
  outputPricePer1M: number | null;
  /** USD per 1M cached-input (cache read) tokens, if published. */
  cachedInputPricePer1M: number | null;
  /** Batch/background discount as a fraction (0.5 = 50% off), if published. */
  batchDiscount: number | null;
  pricingStatus: "verified" | "todo";
  pricingSourceUrl: string;
  pricingCheckedDate: string;
  notes?: string;
}

const CHECKED = "2026-12-12";

const OPENAI_SOURCE = "https://developers.openai.com/api/docs/pricing";
const ANTHROPIC_SOURCE = "https://platform.claude.com/docs/en/about-claude/pricing";
const GOOGLE_SOURCE = "https://ai.google.dev/gemini-api/docs/pricing";
const MISTRAL_SOURCE = "https://docs.mistral.ai/inference/pricing";
const DEEPSEEK_SOURCE = "https://api-docs.deepseek.com/quick_start/pricing";
const GROQ_SOURCE = "https://groq.com/pricing";

export const MODEL_CATALOG: ModelInfo[] = [
  // ---- OpenAI -----------------------------------------------------------
  {
    id: "openai/gpt-6.3-astra",
    provider: "openai",
    providerLabel: "OpenAI",
    name: "GPT-6.3 Astra",
    apiModelId: "gpt-6.3-astra",
    tier: "flagship",
    inputPricePer1M: 8.0,
    outputPricePer1M: 40.0,
    cachedInputPricePer1M: 0.4,
    batchDiscount: 0.3,
    pricingStatus: "verified",
    pricingSourceUrl: OPENAI_SOURCE,
    pricingCheckedDate: CHECKED,
    notes: "Background requests: 30% below standard (2h window), 40% (8h). Day 1 uses the conservative 30%.",
  },
  {
    id: "openai/gpt-6.2-sol",
    provider: "openai",
    providerLabel: "OpenAI",
    name: "GPT-6.2 Sol",
    apiModelId: "gpt-6.2-sol",
    tier: "mid",
    inputPricePer1M: 2.0,
    outputPricePer1M: 10.0,
    cachedInputPricePer1M: 0.1,
    batchDiscount: 0.3,
    pricingStatus: "verified",
    pricingSourceUrl: OPENAI_SOURCE,
    pricingCheckedDate: CHECKED,
  },
  {
    id: "openai/gpt-6-luna",
    provider: "openai",
    providerLabel: "OpenAI",
    name: "GPT-6 Luna",
    apiModelId: "gpt-6-luna",
    tier: "small",
    inputPricePer1M: 0.1,
    outputPricePer1M: 0.5,
    cachedInputPricePer1M: 0.01,
    batchDiscount: 0.3,
    pricingStatus: "verified",
    pricingSourceUrl: OPENAI_SOURCE,
    pricingCheckedDate: CHECKED,
  },

  // ---- Anthropic --------------------------------------------------------
  {
    id: "anthropic/claude-fable-5.2",
    provider: "anthropic",
    providerLabel: "Anthropic",
    name: "Claude Fable 5.2",
    apiModelId: "claude-fable-5-2",
    tier: "flagship",
    inputPricePer1M: 8.0,
    outputPricePer1M: 40.0,
    cachedInputPricePer1M: 0.2,
    batchDiscount: 0.5,
    pricingStatus: "verified",
    pricingSourceUrl: ANTHROPIC_SOURCE,
    pricingCheckedDate: CHECKED,
    notes: "Cache write (5-min) is 1.25x base input; cache read shown here.",
  },
  {
    id: "anthropic/claude-sonnet-5.5",
    provider: "anthropic",
    providerLabel: "Anthropic",
    name: "Claude Sonnet 5.5",
    apiModelId: "claude-sonnet-5-5",
    tier: "mid",
    inputPricePer1M: 2.0,
    outputPricePer1M: 10.0,
    cachedInputPricePer1M: 0.1,
    batchDiscount: 0.5,
    pricingStatus: "verified",
    pricingSourceUrl: ANTHROPIC_SOURCE,
    pricingCheckedDate: CHECKED,
  },
  {
    id: "anthropic/claude-haiku-5.5",
    provider: "anthropic",
    providerLabel: "Anthropic",
    name: "Claude Haiku 5.5",
    apiModelId: "claude-haiku-5-5",
    tier: "small",
    inputPricePer1M: 0.1,
    outputPricePer1M: 0.5,
    cachedInputPricePer1M: 0.01,
    batchDiscount: 0.5,
    pricingStatus: "verified",
    pricingSourceUrl: ANTHROPIC_SOURCE,
    pricingCheckedDate: CHECKED,
    notes: "Rate shown is for prompts up to 100,000 tokens; longer prompts cost 5x. Day 2: handle this edge case.",
  },

  // ---- Google Gemini ----------------------------------------------------
  {
    id: "google/gemini-4-carbon",
    provider: "google",
    providerLabel: "Google Gemini",
    name: "Gemini 4 Carbon",
    apiModelId: "gemini-4-carbon",
    tier: "flagship",
    inputPricePer1M: 4.0,
    outputPricePer1M: 20.0,
    cachedInputPricePer1M: 0.2,
    batchDiscount: 0.5,
    pricingStatus: "verified",
    pricingSourceUrl: GOOGLE_SOURCE,
    pricingCheckedDate: CHECKED,
  },
  {
    id: "google/gemini-3.8-flash",
    provider: "google",
    providerLabel: "Google Gemini",
    name: "Gemini 3.8 Flash",
    apiModelId: "gemini-3.8-flash",
    tier: "mid",
    inputPricePer1M: 0.75,
    outputPricePer1M: 3.75,
    cachedInputPricePer1M: 0.075,
    batchDiscount: 0.5,
    pricingStatus: "verified",
    pricingSourceUrl: GOOGLE_SOURCE,
    pricingCheckedDate: CHECKED,
    notes: "Introductory price through 2026-12-31; doubles on 2027-01-01. Re-check before submission.",
  },
  {
    id: "google/gemini-3.5-flash-lite",
    provider: "google",
    providerLabel: "Google Gemini",
    name: "Gemini 3.5 Flash-Lite",
    apiModelId: "gemini-3.5-flash-lite",
    tier: "small",
    inputPricePer1M: 0.3,
    outputPricePer1M: 2.5,
    cachedInputPricePer1M: 0.03,
    batchDiscount: 0.5,
    pricingStatus: "verified",
    pricingSourceUrl: GOOGLE_SOURCE,
    pricingCheckedDate: CHECKED,
  },

  // ---- Mistral ----------------------------------------------------------
  {
    id: "mistral/magistral-medium",
    provider: "mistral",
    providerLabel: "Mistral",
    name: "Magistral Medium",
    apiModelId: "magistral-medium",
    tier: "flagship",
    inputPricePer1M: 2.0,
    outputPricePer1M: 5.0,
    cachedInputPricePer1M: null,
    batchDiscount: null,
    pricingStatus: "verified",
    pricingSourceUrl: MISTRAL_SOURCE,
    pricingCheckedDate: CHECKED,
    notes: "Reasoning flagship by price. No cached-input price published on the pricing page.",
  },
  {
    id: "mistral/mistral-large-4",
    provider: "mistral",
    providerLabel: "Mistral",
    name: "Mistral Large 4",
    apiModelId: "mistral-large-4",
    tier: "mid",
    inputPricePer1M: 0.7,
    outputPricePer1M: 2.1,
    cachedInputPricePer1M: 0.07,
    batchDiscount: null,
    pricingStatus: "verified",
    pricingSourceUrl: MISTRAL_SOURCE,
    pricingCheckedDate: CHECKED,
  },
  {
    id: "mistral/mistral-small-4",
    provider: "mistral",
    providerLabel: "Mistral",
    name: "Mistral Small 4",
    apiModelId: "mistral-small-4",
    tier: "small",
    inputPricePer1M: 0.15,
    outputPricePer1M: 0.6,
    cachedInputPricePer1M: null,
    batchDiscount: null,
    pricingStatus: "verified",
    pricingSourceUrl: MISTRAL_SOURCE,
    pricingCheckedDate: CHECKED,
  },

  // ---- DeepSeek ---------------------------------------------------------
  // DeepSeek's official page lists only two API models. The mid/small split
  // below uses the same Flash model in thinking vs non-thinking mode; the
  // price is identical, so this is a placeholder tiering to revisit on
  // Day 2 when MODEL_TIERS.md gets benchmark backing.
  {
    id: "deepseek/deepseek-v4-pro",
    provider: "deepseek",
    providerLabel: "DeepSeek",
    name: "DeepSeek V4 Pro",
    apiModelId: "deepseek-v4-pro",
    tier: "flagship",
    inputPricePer1M: 0.66,
    outputPricePer1M: 1.98,
    cachedInputPricePer1M: 0.022,
    batchDiscount: null,
    pricingStatus: "verified",
    pricingSourceUrl: DEEPSEEK_SOURCE,
    pricingCheckedDate: CHECKED,
    notes: "Off-peak rate shown. Peak (01:00-04:00, 06:00-10:00 UTC weekdays) is exactly 2x. Day 2: model peak share explicitly.",
  },
  {
    id: "deepseek/deepseek-flash-thinking",
    provider: "deepseek",
    providerLabel: "DeepSeek",
    name: "DeepSeek Flash (thinking)",
    apiModelId: "deepseek-flash",
    tier: "mid",
    inputPricePer1M: 0.15,
    outputPricePer1M: 0.6,
    cachedInputPricePer1M: 0.003,
    batchDiscount: null,
    pricingStatus: "verified",
    pricingSourceUrl: DEEPSEEK_SOURCE,
    pricingCheckedDate: CHECKED,
    notes: "Off-peak rate; peak is 2x. Served by DeepSeek-V4.1-Flash-1017.",
  },
  {
    id: "deepseek/deepseek-flash",
    provider: "deepseek",
    providerLabel: "DeepSeek",
    name: "DeepSeek Flash (non-thinking)",
    apiModelId: "deepseek-flash",
    tier: "small",
    inputPricePer1M: 0.15,
    outputPricePer1M: 0.6,
    cachedInputPricePer1M: 0.003,
    batchDiscount: null,
    pricingStatus: "verified",
    pricingSourceUrl: DEEPSEEK_SOURCE,
    pricingCheckedDate: CHECKED,
    notes: "Same model/price as thinking mode; non-thinking typically emits fewer output tokens.",
  },

  // ---- Llama via Groq (open-weight, hosted) -----------------------------
  // TODO Day 2: Groq's pricing page did not expose per-token prices to our
  // fetch on 2026-12-12, and secondary sources disagree. Prices are left
  // null on purpose rather than copied from a blog. Verify manually at
  // https://groq.com/pricing and fill in before submission.
  {
    id: "llama-groq/llama-3.3-70b-versatile",
    provider: "llama-groq",
    providerLabel: "Llama via Groq",
    name: "Llama 3.3 70B Versatile (Groq)",
    apiModelId: "llama-3.3-70b-versatile",
    tier: "flagship",
    inputPricePer1M: null,
    outputPricePer1M: null,
    cachedInputPricePer1M: null,
    batchDiscount: 0.5,
    pricingStatus: "todo",
    pricingSourceUrl: GROQ_SOURCE,
    pricingCheckedDate: CHECKED,
    notes: "TODO Day 2: verify price on official Groq pricing page. Batch discount 50% per Groq Batch API docs.",
  },
  {
    id: "llama-groq/llama-4-scout",
    provider: "llama-groq",
    providerLabel: "Llama via Groq",
    name: "Llama 4 Scout 17B (Groq)",
    apiModelId: "meta-llama/llama-4-scout-17b-16e-instruct",
    tier: "mid",
    inputPricePer1M: null,
    outputPricePer1M: null,
    cachedInputPricePer1M: null,
    batchDiscount: 0.5,
    pricingStatus: "todo",
    pricingSourceUrl: GROQ_SOURCE,
    pricingCheckedDate: CHECKED,
    notes: "TODO Day 2: verify availability + price on official Groq pricing page.",
  },
  {
    id: "llama-groq/llama-3.1-8b-instant",
    provider: "llama-groq",
    providerLabel: "Llama via Groq",
    name: "Llama 3.1 8B Instant (Groq)",
    apiModelId: "llama-3.1-8b-instant",
    tier: "small",
    inputPricePer1M: null,
    outputPricePer1M: null,
    cachedInputPricePer1M: null,
    batchDiscount: 0.5,
    pricingStatus: "todo",
    pricingSourceUrl: GROQ_SOURCE,
    pricingCheckedDate: CHECKED,
    notes: "TODO Day 2: verify availability (some sources claim retirement) + price on official Groq pricing page.",
  },
];

export const PROVIDERS: { id: ProviderId; label: string }[] = [
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Anthropic" },
  { id: "google", label: "Google Gemini" },
  { id: "mistral", label: "Mistral" },
  { id: "deepseek", label: "DeepSeek" },
  { id: "llama-groq", label: "Llama via Groq" },
];

export function getModelById(id: string): ModelInfo | undefined {
  return MODEL_CATALOG.find((model) => model.id === id);
}

export function getModelsForProvider(provider: ProviderId): ModelInfo[] {
  return MODEL_CATALOG.filter((model) => model.provider === provider);
}
