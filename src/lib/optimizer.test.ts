import { describe, expect, it } from "vitest";
import type { WorkloadLine } from "./cost";
import {
  minimumTier,
  modelMonthlyCost,
  optimiseLine,
  optimiseWorkload,
  recommendModel,
  routingEasyShare,
} from "./optimizer";
import { getModelById } from "./models";

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "line-1",
    provider: "openai",
    modelId: "openai/gpt-6.3-astra", // $8 / $40 per 1M, flagship
    requestsPerMonth: 100_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 500,
    taskType: "classification-extraction",
    quality: "good-enough",
    repeatedPrefixShare: 40,
    batchableShare: 25,
    ...overrides,
  };
}

describe("quality floors", () => {
  it("must-stay-frontier always floors at flagship", () => {
    expect(minimumTier("classification-extraction", "must-stay-frontier")).toBe(
      "flagship",
    );
    expect(minimumTier("agentic", "cheapest-that-works")).toBe("mid");
    expect(minimumTier("chat", "good-enough")).toBe("mid");
  });

  it("routing is off for frontier-locked and agentic lines", () => {
    expect(routingEasyShare(makeLine({ quality: "must-stay-frontier" }))).toBe(0);
    expect(routingEasyShare(makeLine({ taskType: "agentic" }))).toBe(0);
    expect(routingEasyShare(makeLine())).toBe(0.6);
  });
});

describe("recommendModel", () => {
  it("picks a cheaper model that meets the floor for classification", () => {
    const line = makeLine();
    const recommended = recommendModel(line);
    expect(recommended).toBeDefined();
    const current = getModelById(line.modelId)!;
    expect(modelMonthlyCost(recommended!, line)!).toBeLessThan(
      modelMonthlyCost(current, line)!,
    );
  });

  it("never recommends below flagship when frontier is required", () => {
    const recommended = recommendModel(
      makeLine({ quality: "must-stay-frontier" }),
    );
    expect(recommended?.tier).toBe("flagship");
  });
});

describe("optimiseLine levers", () => {
  it("lever savings sum exactly to current minus optimised (no double-counting)", () => {
    const result = optimiseLine(makeLine());
    const leverTotal = result.levers.reduce(
      (sum, lever) => sum + lever.monthlySaving,
      0,
    );
    expect(leverTotal).toBeCloseTo(result.monthlySaving, 6);
    expect(result.monthlySaving).toBeCloseTo(
      result.currentMonthlyCost! - result.optimisedMonthlyCost!,
      6,
    );
    expect(result.optimisedMonthlyCost!).toBeGreaterThanOrEqual(0);
  });

  it("caching does not claim the batchable share (no stacking)", () => {
    // 100% batchable => caching lever must be zero even with a big prefix.
    const result = optimiseLine(
      makeLine({ batchableShare: 100, repeatedPrefixShare: 90 }),
    );
    const caching = result.levers.find((l) => l.id === "caching")!;
    expect(caching.monthlySaving).toBe(0);
  });

  it("batch saving uses the recommended model's published discount", () => {
    const result = optimiseLine(makeLine({ repeatedPrefixShare: 0 }));
    const batch = result.levers.find((l) => l.id === "batch")!;
    expect(batch.monthlySaving).toBeGreaterThan(0);
  });

  it("Meterline lever is exactly 20% of the pre-Meterline cost", () => {
    const result = optimiseLine(makeLine());
    const meterline = result.levers.find((l) => l.id === "meterline")!;
    // optimised = 0.8 x pre-meterline, saving = 0.2 x pre-meterline
    expect(meterline.monthlySaving).toBeCloseTo(
      result.optimisedMonthlyCost! / 4,
      6,
    );
  });

  it("already-cheapest line gets no downgrade saving but still optimises", () => {
    const cheapest = recommendModel(makeLine())!;
    const result = optimiseLine(
      makeLine({ provider: cheapest.provider, modelId: cheapest.id }),
    );
    expect(result.levers.find((l) => l.id === "downgrade")!.monthlySaving).toBe(0);
    expect(result.monthlySaving).toBeGreaterThan(0);
  });

  it("Groq GPT-OSS line is priced and optimisable after Day 2 verification", () => {
    const result = optimiseLine(
      makeLine({ provider: "groq", modelId: "groq/gpt-oss-120b" }),
    );
    expect(result.currentMonthlyCost).not.toBeNull();
    expect(result.optimisedMonthlyCost!).toBeLessThan(
      result.currentMonthlyCost!,
    );
  });

  it("DeepSeek cost includes the assumed peak blend", () => {
    const model = getModelById("deepseek/deepseek-v4-pro")!;
    const line = makeLine({
      provider: "deepseek",
      modelId: model.id,
      requestsPerMonth: 1_000_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 0,
    });
    // 1B input tokens at $0.66/1M off-peak, x1.2 peak blend = $792
    expect(modelMonthlyCost(model, line)).toBeCloseTo(792);
  });

  it("Haiku reprices 5x above 100k-token prompts", () => {
    const model = getModelById("anthropic/claude-haiku-5.5")!;
    const base = makeLine({
      provider: "anthropic",
      modelId: model.id,
      requestsPerMonth: 1_000,
      avgOutputTokens: 0,
    });
    const short = modelMonthlyCost(model, { ...base, avgInputTokens: 1_000 })!;
    const long = modelMonthlyCost(model, { ...base, avgInputTokens: 200_000 })!;
    // 200x tokens at 5x price = 1000x cost
    expect(long / short).toBeCloseTo(1000);
  });
});

describe("optimiseWorkload", () => {
  it("aggregates lines, annualises, and flags low savings honestly", () => {
    const tiny = optimiseWorkload([
      makeLine({ requestsPerMonth: 100, avgInputTokens: 100, avgOutputTokens: 50 }),
    ]);
    expect(tiny.lowSavings).toBe(true);
    expect(tiny.annualSaving).toBeCloseTo(tiny.monthlySaving * 12);

    const big = optimiseWorkload([makeLine(), makeLine({ id: "b" })]);
    expect(big.lowSavings).toBe(false);
    expect(big.levers).toHaveLength(5);
    const leverTotal = big.levers.reduce((s, l) => s + l.monthlySaving, 0);
    expect(leverTotal).toBeCloseTo(big.monthlySaving, 6);
  });
});
