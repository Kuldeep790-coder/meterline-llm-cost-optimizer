import { describe, expect, it } from "vitest";
import type { WorkloadLine } from "./cost";
import { decodeReport, encodeReport, reportPath } from "./report";

const line: WorkloadLine = {
  id: "secret-internal-id",
  provider: "openai",
  modelId: "openai/gpt-6.3-astra",
  requestsPerMonth: 100_000,
  avgInputTokens: 1_500,
  avgOutputTokens: 400,
  taskType: "chat",
  quality: "good-enough",
  repeatedPrefixShare: 40,
  batchableShare: 25,
};

describe("shareable report encoding", () => {
  it("round-trips workload lines", () => {
    const decoded = decodeReport(encodeReport([line]));
    expect(decoded).toHaveLength(1);
    expect(decoded?.[0].modelId).toBe(line.modelId);
    expect(decoded?.[0].requestsPerMonth).toBe(100_000);
    expect(reportPath([line])).toMatch(/^\/r\/[A-Za-z0-9_-]+$/);
  });

  it("strips PII and internal ids from the public link", () => {
    const withPii = {
      ...line,
      email: "founder@secret-company.example",
      company: "Secret Company",
    } as WorkloadLine;
    const encoded = encodeReport([withPii]);
    const decodedText = Buffer.from(
      encoded.replace(/-/g, "+").replace(/_/g, "/"),
      "base64",
    ).toString("utf8");
    expect(decodedText).not.toContain("founder@secret-company.example");
    expect(decodedText).not.toContain("Secret Company");
    expect(decodedText).not.toContain("secret-internal-id");
  });

  it("rejects tampered or garbage report data", () => {
    expect(decodeReport("not-base64-json!!!")).toBeNull();
    expect(decodeReport("")).toBeNull();
    const tampered = Buffer.from(
      JSON.stringify({
        v: 1,
        lines: [{ ...line, modelId: "openai/invented-model" }],
      }),
    ).toString("base64url");
    expect(decodeReport(tampered)).toBeNull();
  });
});
