/**
 * Deterministic cost engine (Day 1 scope: current spend only).
 *
 * The assignment requires cost maths to be plain code, never an LLM.
 * Day 2 extends this file with the optimisation levers (downgrade,
 * caching, batch, routing, Meterline committed capacity) applied in a
 * fixed order so savings are never double-counted.
 *
 * Formula per workload line:
 *   monthly input tokens  = requests/month x avg input tokens/request
 *   monthly output tokens = requests/month x avg output tokens/request
 *   cost = inputTokens / 1e6 x inputPrice + outputTokens / 1e6 x outputPrice
 */

import { getModelById, type ModelInfo, type ProviderId } from "./models";

export type TaskType =
  | "chat"
  | "classification-extraction"
  | "summarisation"
  | "code-generation"
  | "rag-qa"
  | "agentic";

export type QualityRequirement =
  | "must-stay-frontier"
  | "good-enough"
  | "cheapest-that-works";

export interface WorkloadLine {
  id: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  quality: QualityRequirement;
  /** 0-100: share of input tokens that are a repeated prefix (caching). */
  repeatedPrefixShare: number;
  /** 0-100: share of requests that can wait up to 24h (batch pricing). */
  batchableShare: number;
}

export interface LineCost {
  lineId: string;
  model: ModelInfo | undefined;
  monthlyInputTokens: number;
  monthlyOutputTokens: number;
  /** USD/month. null when the model's price is not verified yet. */
  monthlyCost: number | null;
}

export interface CostSummary {
  lines: LineCost[];
  /** Sum of lines whose price is known. */
  totalMonthlyCost: number;
  totalAnnualCost: number;
  totalRequestsPerMonth: number;
  totalMonthlyTokens: number;
  /** True if at least one line uses a model with TODO pricing. */
  hasUnpricedLines: boolean;
}

/** Coerce user input into a safe non-negative number. */
export function sanitizeNonNegative(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

/** Clamp a percentage into the 0-100 range. */
export function clampPercent(value: unknown): number {
  return Math.min(100, sanitizeNonNegative(value));
}

export function calculateLineCost(line: WorkloadLine): LineCost {
  const model = getModelById(line.modelId);
  const requests = sanitizeNonNegative(line.requestsPerMonth);
  const monthlyInputTokens = requests * sanitizeNonNegative(line.avgInputTokens);
  const monthlyOutputTokens =
    requests * sanitizeNonNegative(line.avgOutputTokens);

  let monthlyCost: number | null = null;
  if (
    model &&
    model.inputPricePer1M !== null &&
    model.outputPricePer1M !== null
  ) {
    monthlyCost =
      (monthlyInputTokens / 1_000_000) * model.inputPricePer1M +
      (monthlyOutputTokens / 1_000_000) * model.outputPricePer1M;
  }

  return { lineId: line.id, model, monthlyInputTokens, monthlyOutputTokens, monthlyCost };
}

export function calculateCostSummary(lines: WorkloadLine[]): CostSummary {
  const lineCosts = lines.map(calculateLineCost);
  const totalMonthlyCost = lineCosts.reduce(
    (sum, line) => sum + (line.monthlyCost ?? 0),
    0,
  );

  return {
    lines: lineCosts,
    totalMonthlyCost,
    totalAnnualCost: totalMonthlyCost * 12,
    totalRequestsPerMonth: lines.reduce(
      (sum, line) => sum + sanitizeNonNegative(line.requestsPerMonth),
      0,
    ),
    totalMonthlyTokens: lineCosts.reduce(
      (sum, line) => sum + line.monthlyInputTokens + line.monthlyOutputTokens,
      0,
    ),
    hasUnpricedLines: lineCosts.some((line) => line.monthlyCost === null),
  };
}

export function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 100 ? 0 : 2,
  }).format(value);
}

export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}
