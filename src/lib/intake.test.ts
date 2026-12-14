import { describe, expect, it } from "vitest";
import {
  INTAKE_TEST_INPUTS,
  parseIntakeResponse,
  validateIntakePayload,
} from "./intake";
import { topModelOptions } from "./optimizer";
import type { WorkloadLine } from "./cost";

/**
 * Day 3 intake tests. The LLM itself is not called: these fixtures are
 * the JSON payloads a correct model should return for the 3 ready test
 * inputs (clear / inferred / fallback), plus hostile payloads that must
 * be rejected so the UI falls back to the manual form.
 */

describe("plain-English intake validation", () => {
  it("accepts the clear-case payload with no inferred fields", () => {
    // Input: INTAKE_TEST_INPUTS.clear (GPT-4o support chat, 200k/mo, 800/300)
    expect(INTAKE_TEST_INPUTS.clear).toContain("200,000");
    const result = parseIntakeResponse(
      JSON.stringify({
        lines: [
          {
            provider: "openai",
            modelId: "openai/gpt-6.2-sol",
            requestsPerMonth: 200_000,
            avgInputTokens: 800,
            avgOutputTokens: 300,
            taskType: "chat",
            quality: "good-enough",
            repeatedPrefixShare: 0,
            batchableShare: 0,
            inferredFields: ["modelId", "quality", "repeatedPrefixShare", "batchableShare"],
          },
        ],
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lines[0].requestsPerMonth).toBe(200_000);
      expect(result.lines[0].avgInputTokens).toBe(800);
    }
  });

  it("keeps inferred marking for the guess-heavy case", () => {
    // Input: INTAKE_TEST_INPUTS.inferred (shop chatbot, 50k chats, short replies)
    const result = validateIntakePayload({
      lines: [
        {
          provider: "openai",
          modelId: "openai/gpt-6-luna",
          requestsPerMonth: 50_000,
          avgInputTokens: 800,
          avgOutputTokens: 150,
          taskType: "chat",
          quality: "good-enough",
          repeatedPrefixShare: 30,
          batchableShare: 0,
          inferredFields: [
            "provider",
            "modelId",
            "avgInputTokens",
            "avgOutputTokens",
            "quality",
            "repeatedPrefixShare",
            "batchableShare",
            "not-a-real-field",
          ],
        },
      ],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lines[0].inferredFields).toContain("avgOutputTokens");
      // Unknown inferred markers are dropped, never trusted blindly.
      expect(result.lines[0].inferredFields).not.toContain("not-a-real-field");
    }
  });

  it("rejects empty extraction so the UI falls back to the manual form", () => {
    // Input: INTAKE_TEST_INPUTS.fallback (no concrete workload described)
    const result = parseIntakeResponse('{"lines":[]}');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/manually/i);
  });

  it("rejects invalid JSON and markdown-wrapped junk", () => {
    expect(parseIntakeResponse("Sure! Here is your workload...").ok).toBe(false);
    expect(parseIntakeResponse("{not json").ok).toBe(false);
    // Accidental code fences around valid JSON are tolerated.
    const fenced = parseIntakeResponse(
      '```json\n{"lines":[{"provider":"groq","modelId":"groq/gpt-oss-20b","requestsPerMonth":1000,"avgInputTokens":500,"avgOutputTokens":200,"taskType":"classification-extraction","quality":"cheapest-that-works","repeatedPrefixShare":0,"batchableShare":100,"inferredFields":[]}]}\n```',
    );
    expect(fenced.ok).toBe(true);
  });

  it("rejects invented models, provider mismatch and absurd numbers", () => {
    const base = {
      provider: "openai",
      modelId: "openai/gpt-6.2-sol",
      requestsPerMonth: 1000,
      avgInputTokens: 500,
      avgOutputTokens: 200,
      taskType: "chat",
      quality: "good-enough",
      repeatedPrefixShare: 0,
      batchableShare: 0,
      inferredFields: [],
    };
    expect(
      validateIntakePayload({ lines: [{ ...base, modelId: "openai/gpt-99-ultra" }] }).ok,
    ).toBe(false);
    expect(
      validateIntakePayload({ lines: [{ ...base, provider: "anthropic" }] }).ok,
    ).toBe(false);
    expect(
      validateIntakePayload({ lines: [{ ...base, requestsPerMonth: -5 }] }).ok,
    ).toBe(false);
    expect(
      validateIntakePayload({ lines: [{ ...base, batchableShare: 250 }] }).ok,
    ).toBe(false);
    expect(
      validateIntakePayload({ lines: [{ ...base, taskType: "poetry" }] }).ok,
    ).toBe(false);
  });
});

describe("top-3 model comparison", () => {
  const line: WorkloadLine = {
    id: "t1",
    provider: "openai",
    modelId: "openai/gpt-6.3-astra",
    requestsPerMonth: 100_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 400,
    taskType: "classification-extraction",
    quality: "good-enough",
    repeatedPrefixShare: 40,
    batchableShare: 25,
  };

  it("returns 3 options sorted by cost, always including current", () => {
    const options = topModelOptions(line);
    expect(options).toHaveLength(3);
    expect(options.some((o) => o.isCurrent)).toBe(true);
    const costs = options.map((o) => o.monthlyCost);
    expect([...costs].sort((a, b) => a - b)).toEqual(costs);
    expect(options[0].monthlyCost).toBeLessThan(
      options.find((o) => o.isCurrent)?.monthlyCost ?? Infinity,
    );
    for (const option of options) {
      expect(option.tradeoff.length).toBeGreaterThan(10);
      expect(option.model.tier).toBeTruthy();
    }
  });
});
