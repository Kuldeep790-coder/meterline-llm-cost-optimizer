/**
 * Deterministic savings engine (Day 2).
 *
 * Plain code only — no LLM anywhere near the maths (assignment rule).
 *
 * Levers are applied in a FIXED order to a running cost, and each lever
 * only ever sees the traffic/cost left by the previous ones, so savings
 * cannot be double-counted:
 *
 *   1. Model downgrade   — cheapest model whose tier meets the task's
 *                          quality floor replaces the current model for
 *                          the whole line.
 *   2. Prompt caching    — repeated-prefix input tokens on the
 *                          NON-batchable share are repriced at the
 *                          recommended model's cached-input price.
 *                          (Batch traffic is excluded here because e.g.
 *                          Groq's batch discount does not stack with
 *                          caching discounts.)
 *   3. Batch pricing     — the batchable share of the post-downgrade
 *                          cost gets the recommended model's published
 *                          batch discount.
 *   4. Routing           — an assumed "easy" share of the remaining
 *                          synchronous traffic moves to the cheapest
 *                          small model. The routed segment's current
 *                          cost already includes its caching saving, so
 *                          routing never re-claims it.
 *   5. Meterline         — flat 20% committed-capacity discount on
 *      committed capacity  whatever cost is left (assignment assumption).
 *
 * Invariant (tested): sum of lever savings === current - optimised.
 *
 * Documented assumptions:
 * - DeepSeek prices in the catalog are off-peak; peak is 2x. We assume
 *   20% of DeepSeek traffic lands in peak windows, i.e. an effective
 *   1.2x multiplier, applied equally to current and recommended costs.
 * - Claude Haiku 5.5 reprices 5x when the average prompt exceeds
 *   100,000 input tokens; modelled from avgInputTokens.
 * - Cache-write fees (e.g. Anthropic 1.25x for a 5-minute write) are
 *   treated as amortised to ~zero: the same prefix is re-read on every
 *   request, so one write is spread over the whole month. Gemini cache
 *   storage-per-hour is likewise ignored. Both are flagged in
 *   PRICING_SOURCES.md; the caching lever is therefore an upper bound.
 * - Routing easy-share: 60% for chat / classification / summarisation /
 *   RAG, 30% for code generation, 0% for agentic work, and 0% whenever
 *   the user said "must stay frontier". Rationale: most support/chat/
 *   extraction traffic is routine, code has a longer hard tail, and
 *   multi-step agents fail expensively when under-powered.
 */

import {
  clampPercent,
  sanitizeNonNegative,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from "./cost";
import { getModelById, MODEL_CATALOG, type ModelInfo, type ModelTier } from "./models";

export type LeverId = "downgrade" | "caching" | "batch" | "routing" | "meterline";

export interface LeverSaving {
  id: LeverId;
  label: string;
  monthlySaving: number;
}

export interface LineOptimisation {
  lineId: string;
  currentModel: ModelInfo | undefined;
  recommendedModel: ModelInfo | undefined;
  /** USD/month before optimisation. null = current price unverified. */
  currentMonthlyCost: number | null;
  optimisedMonthlyCost: number | null;
  monthlySaving: number;
  levers: LeverSaving[];
  /** One-sentence human reason for the recommendation. */
  reason: string;
}

export interface OptimisationSummary {
  lines: LineOptimisation[];
  currentMonthlyCost: number;
  optimisedMonthlyCost: number;
  monthlySaving: number;
  annualSaving: number;
  /** Lever totals across all lines, in application order. */
  levers: LeverSaving[];
  hasUnpricedLines: boolean;
  /** Honest flag: savings under $50/month are not worth overselling. */
  lowSavings: boolean;
}

const TIER_RANK: Record<ModelTier, number> = { small: 1, mid: 2, flagship: 3 };

/** Minimum acceptable tier per task when quality is "good enough". */
const GOOD_ENOUGH_FLOOR: Record<TaskType, ModelTier> = {
  chat: "mid",
  "classification-extraction": "small",
  summarisation: "mid",
  "code-generation": "mid",
  "rag-qa": "mid",
  agentic: "flagship",
};

/** Minimum tier when the user wants the cheapest thing that works. */
const CHEAPEST_FLOOR: Record<TaskType, ModelTier> = {
  chat: "small",
  "classification-extraction": "small",
  summarisation: "small",
  "code-generation": "mid",
  "rag-qa": "small",
  agentic: "mid",
};

export function minimumTier(
  taskType: TaskType,
  quality: QualityRequirement,
): ModelTier {
  if (quality === "must-stay-frontier") return "flagship";
  return quality === "cheapest-that-works"
    ? CHEAPEST_FLOOR[taskType]
    : GOOD_ENOUGH_FLOOR[taskType];
}

/** Assumed share of synchronous traffic that is "easy" enough to route. */
export function routingEasyShare(line: WorkloadLine): number {
  if (line.quality === "must-stay-frontier") return 0;
  switch (line.taskType) {
    case "agentic":
      return 0;
    case "code-generation":
      return 0.3;
    default:
      return 0.6;
  }
}

interface EffectivePrices {
  input: number;
  output: number;
  cachedInput: number | null;
}

/**
 * Prices actually charged for this line, after provider edge cases
 * (DeepSeek peak blend, Haiku long-prompt repricing). null = unpriced.
 */
export function effectivePrices(
  model: ModelInfo,
  line: WorkloadLine,
): EffectivePrices | null {
  if (model.inputPricePer1M === null || model.outputPricePer1M === null) {
    return null;
  }
  let multiplier = 1;
  if (model.provider === "deepseek") multiplier = 1.2; // 20% peak at 2x
  if (
    model.id === "anthropic/claude-haiku-5.5" &&
    sanitizeNonNegative(line.avgInputTokens) > 100_000
  ) {
    multiplier = 5;
  }
  return {
    input: model.inputPricePer1M * multiplier,
    output: model.outputPricePer1M * multiplier,
    cachedInput:
      model.cachedInputPricePer1M === null
        ? null
        : model.cachedInputPricePer1M * multiplier,
  };
}

function tokenVolumes(line: WorkloadLine) {
  const requests = sanitizeNonNegative(line.requestsPerMonth);
  return {
    inputTokens: requests * sanitizeNonNegative(line.avgInputTokens),
    outputTokens: requests * sanitizeNonNegative(line.avgOutputTokens),
  };
}

/** Full monthly cost of a line on a given model, before any levers. */
export function modelMonthlyCost(
  model: ModelInfo,
  line: WorkloadLine,
): number | null {
  const prices = effectivePrices(model, line);
  if (!prices) return null;
  const { inputTokens, outputTokens } = tokenVolumes(line);
  return (
    (inputTokens / 1_000_000) * prices.input +
    (outputTokens / 1_000_000) * prices.output
  );
}

/** Cheapest priced model at or above the line's quality floor. */
export function recommendModel(line: WorkloadLine): ModelInfo | undefined {
  const floor = TIER_RANK[minimumTier(line.taskType, line.quality)];
  let best: ModelInfo | undefined;
  let bestCost = Number.POSITIVE_INFINITY;
  for (const model of MODEL_CATALOG) {
    if (TIER_RANK[model.tier] < floor) continue;
    const cost = modelMonthlyCost(model, line);
    if (cost !== null && cost < bestCost) {
      best = model;
      bestCost = cost;
    }
  }
  return best;
}

const LEVER_LABELS: Record<LeverId, string> = {
  downgrade: "Model downgrade",
  caching: "Prompt caching",
  batch: "Batch pricing",
  routing: "Routing easy requests",
  meterline: "Meterline committed capacity (20%)",
};

export function optimiseLine(line: WorkloadLine): LineOptimisation {
  const currentModel = getModelById(line.modelId);
  const currentCost = currentModel
    ? modelMonthlyCost(currentModel, line)
    : null;
  const levers: LeverSaving[] = (
    Object.keys(LEVER_LABELS) as LeverId[]
  ).map((id) => ({ id, label: LEVER_LABELS[id], monthlySaving: 0 }));

  if (!currentModel || currentCost === null) {
    return {
      lineId: line.id,
      currentModel,
      recommendedModel: undefined,
      currentMonthlyCost: null,
      optimisedMonthlyCost: null,
      monthlySaving: 0,
      levers,
      reason: "Price not verified yet for this model, so no savings are claimed.",
    };
  }

  const { inputTokens } = tokenVolumes(line);
  const prefixShare = clampPercent(line.repeatedPrefixShare) / 100;
  const batchShare = clampPercent(line.batchableShare) / 100;

  // 1) Downgrade: only switch if the recommended model is truly cheaper.
  const candidate = recommendModel(line);
  const candidateCost = candidate ? modelMonthlyCost(candidate, line) : null;
  const useCandidate =
    candidate !== undefined &&
    candidateCost !== null &&
    candidateCost < currentCost;
  const recommended = useCandidate ? candidate : currentModel;
  let running = useCandidate ? (candidateCost as number) : currentCost;
  const postDowngradeCost = running;
  levers[0].monthlySaving = currentCost - running;

  // 2) Caching on the non-batchable share only (no stacking with batch).
  const recPrices = effectivePrices(recommended, line);
  let cachingSaving = 0;
  if (recPrices && recPrices.cachedInput !== null) {
    cachingSaving =
      ((inputTokens * prefixShare * (1 - batchShare)) / 1_000_000) *
      Math.max(0, recPrices.input - recPrices.cachedInput);
  }
  cachingSaving = Math.min(cachingSaving, running);
  running -= cachingSaving;
  levers[1].monthlySaving = cachingSaving;

  // 3) Batch discount on the batchable share of post-downgrade cost.
  //    That share was excluded from caching, so nothing is counted twice.
  const batchSaving =
    recommended.batchDiscount === null
      ? 0
      : batchShare * postDowngradeCost * recommended.batchDiscount;
  running -= batchSaving;
  levers[2].monthlySaving = batchSaving;

  // 4) Routing: easy share of synchronous traffic to cheapest small model.
  let routingSaving = 0;
  const easyShare = routingEasyShare(line);
  if (easyShare > 0 && recommended.tier !== "small") {
    const syncShare = 1 - batchShare;
    // Current cost of the routed segment, caching saving already removed.
    const segmentCurrent =
      syncShare * easyShare * postDowngradeCost - easyShare * cachingSaving;
    // Cheapest small model for the same token volumes.
    let smallBest: ModelInfo | undefined;
    let smallBestCost = Number.POSITIVE_INFINITY;
    for (const model of MODEL_CATALOG) {
      if (model.tier !== "small") continue;
      const cost = modelMonthlyCost(model, line);
      if (cost !== null && cost < smallBestCost) {
        smallBest = model;
        smallBestCost = cost;
      }
    }
    if (smallBest) {
      const smallPrices = effectivePrices(smallBest, line);
      let segmentNew = syncShare * easyShare * smallBestCost;
      if (smallPrices && smallPrices.cachedInput !== null) {
        segmentNew -=
          ((inputTokens * prefixShare * syncShare * easyShare) / 1_000_000) *
          Math.max(0, smallPrices.input - smallPrices.cachedInput);
      }
      routingSaving = Math.max(0, segmentCurrent - segmentNew);
      routingSaving = Math.min(routingSaving, running);
    }
  }
  running -= routingSaving;
  levers[3].monthlySaving = routingSaving;

  // 5) Meterline committed capacity: flat 20% off what is left.
  const meterlineSaving = running * 0.2;
  running -= meterlineSaving;
  levers[4].monthlySaving = meterlineSaving;

  const reason = useCandidate
    ? `${recommended.name} meets your ${minimumTier(line.taskType, line.quality)}-tier quality floor for ${line.taskType.replace(/-/g, " ")} at a lower per-token price than ${currentModel.name}.`
    : `${currentModel.name} is already the cheapest model that meets your quality floor, so savings come from caching, batch, routing and committed capacity only.`;

  return {
    lineId: line.id,
    currentModel,
    recommendedModel: recommended,
    currentMonthlyCost: currentCost,
    optimisedMonthlyCost: running,
    monthlySaving: currentCost - running,
    levers,
    reason,
  };
}

export function optimiseWorkload(lines: WorkloadLine[]): OptimisationSummary {
  const optimised = lines.map(optimiseLine);
  const currentMonthlyCost = optimised.reduce(
    (sum, line) => sum + (line.currentMonthlyCost ?? 0),
    0,
  );
  const optimisedMonthlyCost = optimised.reduce(
    (sum, line) => sum + (line.optimisedMonthlyCost ?? 0),
    0,
  );
  const monthlySaving = currentMonthlyCost - optimisedMonthlyCost;
  const levers = (Object.keys(LEVER_LABELS) as LeverId[]).map((id) => ({
    id,
    label: LEVER_LABELS[id],
    monthlySaving: optimised.reduce(
      (sum, line) =>
        sum + (line.levers.find((lever) => lever.id === id)?.monthlySaving ?? 0),
      0,
    ),
  }));
  return {
    lines: optimised,
    currentMonthlyCost,
    optimisedMonthlyCost,
    monthlySaving,
    annualSaving: monthlySaving * 12,
    levers,
    hasUnpricedLines: optimised.some(
      (line) => line.currentMonthlyCost === null,
    ),
    lowSavings: monthlySaving < 50,
  };
}

export interface ModelOption {
  model: ModelInfo;
  monthlyCost: number;
  isCurrent: boolean;
  meetsQualityFloor: boolean;
  /** One-line trade-off vs the current model. */
  tradeoff: string;
}

/**
 * Top-3 model comparison for a line (Day 3): the current model plus the
 * cheapest alternatives that meet the quality floor, sorted by monthly
 * cost. Deterministic, like everything else in this file.
 */
export function topModelOptions(line: WorkloadLine, limit = 3): ModelOption[] {
  const floor = TIER_RANK[minimumTier(line.taskType, line.quality)];
  const current = getModelById(line.modelId);
  const options: ModelOption[] = [];
  for (const model of MODEL_CATALOG) {
    const cost = modelMonthlyCost(model, line);
    if (cost === null) continue;
    const meets = TIER_RANK[model.tier] >= floor;
    if (!meets && model.id !== line.modelId) continue;
    options.push({
      model,
      monthlyCost: cost,
      isCurrent: model.id === line.modelId,
      meetsQualityFloor: meets,
      tradeoff: "",
    });
  }
  options.sort((a, b) => a.monthlyCost - b.monthlyCost);
  const currentCost = current ? modelMonthlyCost(current, line) : null;
  const picked = options.slice(0, limit);
  // Always show the current model, even if it is not in the cheapest 3.
  const currentOption = options.find((o) => o.isCurrent);
  if (currentOption && !picked.some((o) => o.isCurrent)) {
    picked[picked.length - 1] = currentOption;
    picked.sort((a, b) => a.monthlyCost - b.monthlyCost);
  }
  for (const option of picked) {
    if (option.isCurrent) {
      option.tradeoff = "Your current model — the baseline everything else is compared against.";
    } else if (!option.meetsQualityFloor) {
      option.tradeoff = `${option.model.tier}-tier: below your quality floor, shown only for price context.`;
    } else if (currentCost !== null && option.monthlyCost < currentCost) {
      const pct = Math.round((1 - option.monthlyCost / currentCost) * 100);
      option.tradeoff = `${option.model.tier}-tier, meets your quality floor, about ${pct}% cheaper than current before caching/batch.`;
    } else {
      option.tradeoff = `${option.model.tier}-tier, meets your quality floor but costs more than current at this volume.`;
    }
  }
  return picked;
}
