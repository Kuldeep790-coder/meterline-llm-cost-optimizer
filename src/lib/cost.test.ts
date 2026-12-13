import { describe, expect, it } from "vitest";
import {
  calculateCostSummary,
  calculateLineCost,
  clampPercent,
  sanitizeNonNegative,
  type WorkloadLine,
} from "./cost";
import { MODEL_CATALOG, PROVIDERS } from "./models";

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "line-1",
    provider: "openai",
    modelId: "openai/gpt-6.3-astra", // $8 input / $40 output per 1M
    requestsPerMonth: 100_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 500,
    taskType: "chat",
    quality: "good-enough",
    repeatedPrefixShare: 40,
    batchableShare: 20,
    ...overrides,
  };
}

describe("calculateLineCost", () => {
  it("computes monthly cost from requests and average tokens", () => {
    // 100k requests x 1,000 input = 100M input tokens -> 100 x $8 = $800
    // 100k requests x 500 output  = 50M output tokens -> 50 x $40 = $2,000
    const result = calculateLineCost(makeLine());
    expect(result.monthlyInputTokens).toBe(100_000_000);
    expect(result.monthlyOutputTokens).toBe(50_000_000);
    expect(result.monthlyCost).toBeCloseTo(2_800);
  });

  it("returns zero cost for zero requests", () => {
    const result = calculateLineCost(makeLine({ requestsPerMonth: 0 }));
    expect(result.monthlyCost).toBe(0);
    expect(result.monthlyInputTokens).toBe(0);
  });

  it("treats negative and NaN inputs as zero instead of crashing", () => {
    const result = calculateLineCost(
      makeLine({ requestsPerMonth: -5, avgInputTokens: Number.NaN }),
    );
    expect(result.monthlyCost).toBe(0);
  });

  it("returns null cost for an unknown/unpriced model", () => {
    const result = calculateLineCost(
      makeLine({ provider: "groq", modelId: "groq/does-not-exist" }),
    );
    expect(result.monthlyCost).toBeNull();
  });

  it("prices Groq GPT-OSS models verified on Day 2", () => {
    const result = calculateLineCost(
      makeLine({ provider: "groq", modelId: "groq/gpt-oss-120b" }),
    );
    // 100M input x $0.33 + 50M output x $0.71 = $33 + $35.50
    expect(result.monthlyCost).toBeCloseTo(68.5);
  });
});

describe("calculateCostSummary", () => {
  it("sums multiple lines and annualises the total", () => {
    const summary = calculateCostSummary([
      makeLine({ id: "a" }), // $2,800/month
      makeLine({
        id: "b",
        provider: "anthropic",
        modelId: "anthropic/claude-haiku-5.5", // $0.10 / $0.50 per 1M
        requestsPerMonth: 1_000_000,
        avgInputTokens: 500,
        avgOutputTokens: 100,
      }), // 500M in -> $50, 100M out -> $50, total $100/month
    ]);
    expect(summary.totalMonthlyCost).toBeCloseTo(2_900);
    expect(summary.totalAnnualCost).toBeCloseTo(34_800);
    expect(summary.totalRequestsPerMonth).toBe(1_100_000);
    expect(summary.hasUnpricedLines).toBe(false);
  });

  it("flags unpriced lines and excludes them from the total", () => {
    const summary = calculateCostSummary([
      makeLine({ id: "a" }),
      makeLine({
        id: "b",
        provider: "groq",
        modelId: "groq/does-not-exist",
      }),
    ]);
    expect(summary.hasUnpricedLines).toBe(true);
    expect(summary.totalMonthlyCost).toBeCloseTo(2_800);
  });

  it("handles an empty workload", () => {
    const summary = calculateCostSummary([]);
    expect(summary.totalMonthlyCost).toBe(0);
    expect(summary.totalAnnualCost).toBe(0);
  });
});

describe("input sanitising", () => {
  it("clamps percentages to 0-100", () => {
    expect(clampPercent(150)).toBe(100);
    expect(clampPercent(-10)).toBe(0);
    expect(clampPercent(42)).toBe(42);
  });

  it("sanitises non-finite values to zero", () => {
    expect(sanitizeNonNegative(Number.POSITIVE_INFINITY)).toBe(0);
    expect(sanitizeNonNegative("not a number")).toBe(0);
    expect(sanitizeNonNegative(12)).toBe(12);
  });
});

describe("model catalog", () => {
  it("covers six providers, each with flagship, mid and small models", () => {
    expect(PROVIDERS).toHaveLength(6);
    for (const provider of PROVIDERS) {
      const tiers = MODEL_CATALOG.filter(
        (model) => model.provider === provider.id,
      ).map((model) => model.tier);
      expect(tiers).toContain("flagship");
      expect(tiers).toContain("mid");
      expect(tiers).toContain("small");
    }
  });

  it("never shows a price without a source URL and checked date", () => {
    for (const model of MODEL_CATALOG) {
      expect(model.pricingSourceUrl).toMatch(/^https:\/\//);
      expect(["2026-12-12", "2026-12-13"]).toContain(model.pricingCheckedDate);
      if (model.pricingStatus === "todo") {
        expect(model.inputPricePer1M).toBeNull();
        expect(model.outputPricePer1M).toBeNull();
      }
    }
  });
});
