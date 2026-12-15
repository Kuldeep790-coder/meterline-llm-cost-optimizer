/**
 * Shareable report encoding (Day 4 groundwork for feature 6).
 *
 * The public report URL carries ONLY the workload lines (models,
 * volumes, shares) as base64url JSON. Email, company, role and spend
 * band are lead data and are never put in the URL — encodeReport picks
 * workload fields explicitly, so extra properties on the input object
 * cannot leak into the link. Decoding re-validates with the same strict
 * schema as LLM intake, so a tampered link cannot inject fake models
 * or absurd numbers into the public page.
 */

import type { WorkloadLine } from "./cost";
import { validateIntakePayload } from "./intake";

export const MAX_REPORT_CHARS = 4_000;

interface ReportPayload {
  v: 1;
  lines: Omit<WorkloadLine, "id">[];
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(data: string): string {
  const base64 = data.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Encode workload lines into a URL-safe string. PII fields are dropped. */
export function encodeReport(lines: WorkloadLine[]): string {
  const payload: ReportPayload = {
    v: 1,
    lines: lines.slice(0, 5).map((line) => ({
      provider: line.provider,
      modelId: line.modelId,
      requestsPerMonth: Math.round(line.requestsPerMonth),
      avgInputTokens: Math.round(line.avgInputTokens),
      avgOutputTokens: Math.round(line.avgOutputTokens),
      taskType: line.taskType,
      quality: line.quality,
      repeatedPrefixShare: Math.round(line.repeatedPrefixShare),
      batchableShare: Math.round(line.batchableShare),
    })),
  };
  return toBase64Url(JSON.stringify(payload));
}

export function reportPath(lines: WorkloadLine[]): string {
  return `/r/${encodeReport(lines)}`;
}

/** Decode + strictly validate a report link. Returns null if invalid. */
export function decodeReport(data: string): WorkloadLine[] | null {
  if (!data || data.length > MAX_REPORT_CHARS) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(fromBase64Url(data));
  } catch {
    return null;
  }
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    (parsed as { v?: unknown }).v !== 1
  ) {
    return null;
  }
  const result = validateIntakePayload({
    lines: (parsed as { lines?: unknown }).lines,
  });
  if (!result.ok) return null;
  return result.lines.map((line, index) => {
    const { inferredFields, ...rest } = line;
    void inferredFields;
    return { ...rest, id: `report-line-${index + 1}` };
  });
}
