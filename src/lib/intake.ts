/**
 * Plain-English intake (Day 3) — the ONLY place an LLM is used.
 *
 * Flow: user text -> server route -> LLM returns JSON -> this module
 * validates that JSON against a strict schema -> user reviews/edits the
 * extracted lines -> deterministic cost engine does all maths.
 *
 * If anything fails (no key, timeout, invalid JSON, schema mismatch),
 * validation returns an error and the UI falls back to the manual form.
 * The LLM never computes costs and never writes directly into form state
 * without the review step.
 */

import type { QualityRequirement, TaskType, WorkloadLine } from "./cost";
import { getModelById, MODEL_CATALOG, type ProviderId } from "./models";

export const MAX_INTAKE_CHARS = 2_000;

export type IntakeField =
  | "provider"
  | "modelId"
  | "requestsPerMonth"
  | "avgInputTokens"
  | "avgOutputTokens"
  | "taskType"
  | "quality"
  | "repeatedPrefixShare"
  | "batchableShare";

export interface IntakeLine extends Omit<WorkloadLine, "id"> {
  /** Fields the LLM guessed because the user did not state them. */
  inferredFields: IntakeField[];
}

export type IntakeResult =
  | { ok: true; lines: IntakeLine[] }
  | { ok: false; error: string };

const PROVIDERS: ProviderId[] = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
];
const TASK_TYPES: TaskType[] = [
  "chat",
  "classification-extraction",
  "summarisation",
  "code-generation",
  "rag-qa",
  "agentic",
];
const QUALITIES: QualityRequirement[] = [
  "must-stay-frontier",
  "good-enough",
  "cheapest-that-works",
];
const FIELDS: IntakeField[] = [
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "quality",
  "repeatedPrefixShare",
  "batchableShare",
];

/** Model ids the LLM is allowed to pick from — catalog only, no invention. */
export const INTAKE_MODEL_IDS = MODEL_CATALOG.map((m) => m.id);

/**
 * The full system prompt. Kept in code (single source of truth) and copied
 * verbatim into PROMPTS.md. Key ideas: JSON only, catalog model ids only,
 * mark every guessed field as inferred, never invent a workload that is
 * not described (empty lines array instead).
 */
export const INTAKE_SYSTEM_PROMPT = `You extract structured LLM workload data from a user's plain-English description for a cost calculator.

Return ONLY a JSON object, no markdown, in exactly this shape:
{"lines":[{"provider":"openai","modelId":"openai/gpt-6.2-sol","requestsPerMonth":40000,"avgInputTokens":1200,"avgOutputTokens":300,"taskType":"chat","quality":"good-enough","repeatedPrefixShare":50,"batchableShare":0,"inferredFields":["avgInputTokens","avgOutputTokens","repeatedPrefixShare"]}]}

Rules:
- One line per distinct workload the user describes (e.g. a support bot plus a nightly tagging job = 2 lines).
- provider must be one of: ${PROVIDERS.join(", ")}.
- modelId must be one of these exact catalog ids: ${INTAKE_MODEL_IDS.join(", ")}. Map names like "GPT-4-class" or "Claude" to the closest catalog model from that provider and mark modelId inferred. Never invent a model id.
- taskType must be one of: ${TASK_TYPES.join(", ")}.
- quality must be one of: ${QUALITIES.join(", ")}. Default "good-enough" unless the user demands top quality ("must-stay-frontier") or lowest cost ("cheapest-that-works").
- requestsPerMonth: convert "40k" to 40000, "2 lakh" to 200000, daily figures to monthly (x30).
- avgInputTokens / avgOutputTokens: use stated numbers; if only described ("long system prompt", "short replies"), estimate (long prompt ~2000 input, short reply ~150 output, typical chat ~800/300) and mark inferred.
- repeatedPrefixShare: percent of input that is a repeated system prompt/shared context (0-100). "long system prompt" suggests 50-70. Mark inferred unless stated.
- batchableShare: percent of requests that can wait up to 24 hours (0-100). Nightly/offline jobs are usually 100. Mark inferred unless stated.
- inferredFields must list EVERY field you guessed rather than read directly from the text. Be honest: a guessed field that is not marked is worse than a wrong guess.
- If the text does not describe a concrete workload (no task, no volume, nothing extractable), return {"lines":[]} instead of inventing one.
- Numbers must be plain numbers, no commas, no units, no nulls.`;

export function buildIntakeUserPrompt(text: string): string {
  return `Workload description:\n"""${text}"""`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function boundedNumber(
  value: unknown,
  min: number,
  max: number,
): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (value < min || value > max) return null;
  return value;
}

/**
 * Validate untrusted LLM output. Strict on purpose: any mismatch rejects
 * the whole payload so the UI falls back to the manual form rather than
 * silently calculating from half-broken data.
 */
export function validateIntakePayload(payload: unknown): IntakeResult {
  if (!isRecord(payload) || !Array.isArray(payload.lines)) {
    return { ok: false, error: "AI response was not in the expected format." };
  }
  if (payload.lines.length === 0) {
    return {
      ok: false,
      error:
        "We could not find a concrete workload in that description. Please add details like model, monthly requests and task, or fill the form manually below.",
    };
  }
  if (payload.lines.length > 5) {
    return { ok: false, error: "AI returned too many workload lines." };
  }

  const lines: IntakeLine[] = [];
  for (const raw of payload.lines) {
    if (!isRecord(raw)) {
      return { ok: false, error: "AI returned a malformed workload line." };
    }
    const provider = raw.provider;
    const modelId = raw.modelId;
    const taskType = raw.taskType;
    const quality = raw.quality;
    if (
      typeof provider !== "string" ||
      !PROVIDERS.includes(provider as ProviderId) ||
      typeof modelId !== "string" ||
      typeof taskType !== "string" ||
      !TASK_TYPES.includes(taskType as TaskType) ||
      typeof quality !== "string" ||
      !QUALITIES.includes(quality as QualityRequirement)
    ) {
      return { ok: false, error: "AI returned unknown provider/model/task values." };
    }
    const model = getModelById(modelId);
    if (!model || model.provider !== provider) {
      return {
        ok: false,
        error: "AI suggested a model that is not in our catalog.",
      };
    }
    const requestsPerMonth = boundedNumber(raw.requestsPerMonth, 1, 1_000_000_000);
    const avgInputTokens = boundedNumber(raw.avgInputTokens, 1, 2_000_000);
    const avgOutputTokens = boundedNumber(raw.avgOutputTokens, 1, 2_000_000);
    const repeatedPrefixShare = boundedNumber(raw.repeatedPrefixShare, 0, 100);
    const batchableShare = boundedNumber(raw.batchableShare, 0, 100);
    if (
      requestsPerMonth === null ||
      avgInputTokens === null ||
      avgOutputTokens === null ||
      repeatedPrefixShare === null ||
      batchableShare === null
    ) {
      return { ok: false, error: "AI returned numbers outside sane ranges." };
    }
    const inferredRaw = Array.isArray(raw.inferredFields)
      ? raw.inferredFields
      : [];
    const inferredFields = inferredRaw.filter(
      (f): f is IntakeField =>
        typeof f === "string" && FIELDS.includes(f as IntakeField),
    );
    lines.push({
      provider: provider as ProviderId,
      modelId,
      requestsPerMonth: Math.round(requestsPerMonth),
      avgInputTokens: Math.round(avgInputTokens),
      avgOutputTokens: Math.round(avgOutputTokens),
      taskType: taskType as TaskType,
      quality: quality as QualityRequirement,
      repeatedPrefixShare: Math.round(repeatedPrefixShare),
      batchableShare: Math.round(batchableShare),
      inferredFields: [...new Set(inferredFields)],
    });
  }
  return { ok: true, lines };
}

/** Parse raw LLM text (tolerates accidental markdown fences) + validate. */
export function parseIntakeResponse(text: string): IntakeResult {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return { ok: false, error: "AI response was not valid JSON." };
  }
  return validateIntakePayload(parsed);
}

/** The 3 ready test inputs from Day 3 planning, used in tests/fixtures. */
export const INTAKE_TEST_INPUTS = {
  clear:
    "We use GPT-4o for support chat, about 200,000 requests a month, average 800 input tokens and 300 output tokens.",
  inferred: "We run a chatbot for our shop, maybe 50k chats monthly, replies are short.",
  fallback: "Our app is growing fast and AI cost is too high.",
} as const;
