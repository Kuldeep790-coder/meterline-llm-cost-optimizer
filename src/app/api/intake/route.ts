/**
 * POST /api/intake — plain-English workload extraction (Day 3).
 *
 * Security / cost rules (assignment):
 * - API key read from server env only (LLM_API_KEY), never sent to client.
 * - Max input length, per-IP rate limit, hard daily spend cap.
 * - 10s timeout; every failure returns a clear error and the UI falls
 *   back to the manual form. The tool works fully with AI turned off
 *   (no key configured -> 503 with a friendly message).
 *
 * Daily spend cap: each call is reserved at a worst-case $0.02
 * (<=2,000 chars in, <=800 tokens out on a small model). With the
 * default LLM_DAILY_SPEND_CAP_USD=5 that allows at most 250 calls/day
 * across all visitors, so a visitor cannot run up more than $5/day.
 * Counters are in-memory per server instance — enough for this scale;
 * a shared store (Redis/Postgres) is the documented upgrade path.
 */

import { NextResponse } from "next/server";
import {
  buildIntakeUserPrompt,
  INTAKE_SYSTEM_PROMPT,
  MAX_INTAKE_CHARS,
  parseIntakeResponse,
} from "@/lib/intake";

const RATE_LIMIT_PER_HOUR = 10;
const RESERVED_COST_PER_CALL_USD = 0.02;
const TIMEOUT_MS = 10_000;

const ipHits = new Map<string, number[]>();
let spendDay = "";
let spendReservedUsd = 0;

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}

function rateLimited(ip: string, now: number): boolean {
  const hourAgo = now - 60 * 60 * 1000;
  const hits = (ipHits.get(ip) ?? []).filter((t) => t > hourAgo);
  if (hits.length >= RATE_LIMIT_PER_HOUR) {
    ipHits.set(ip, hits);
    return true;
  }
  hits.push(now);
  ipHits.set(ip, hits);
  return false;
}

function dailyCapReached(now: Date): boolean {
  const today = now.toISOString().slice(0, 10);
  if (spendDay !== today) {
    spendDay = today;
    spendReservedUsd = 0;
  }
  const cap = Number(process.env.LLM_DAILY_SPEND_CAP_USD ?? "5");
  const safeCap = Number.isFinite(cap) && cap > 0 ? Math.min(cap, 5) : 5;
  if (spendReservedUsd + RESERVED_COST_PER_CALL_USD > safeCap) return true;
  spendReservedUsd += RESERVED_COST_PER_CALL_USD;
  return false;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const text =
    typeof body === "object" && body !== null && "text" in body
      ? String((body as { text: unknown }).text ?? "")
      : "";
  const trimmed = text.trim();
  if (trimmed.length < 10) {
    return NextResponse.json(
      { error: "Please describe your workload in a sentence or two." },
      { status: 400 },
    );
  }
  if (trimmed.length > MAX_INTAKE_CHARS) {
    return NextResponse.json(
      { error: `Please keep the description under ${MAX_INTAKE_CHARS} characters.` },
      { status: 400 },
    );
  }

  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "AI intake is not configured on this deployment. Please fill the form manually below — everything else works without AI.",
      },
      { status: 503 },
    );
  }
  if (rateLimited(clientIp(request), Date.now())) {
    return NextResponse.json(
      { error: "Too many AI requests from your connection. Please use the manual form below, or try again in an hour." },
      { status: 429 },
    );
  }
  if (dailyCapReached(new Date())) {
    return NextResponse.json(
      { error: "Today's AI intake budget is used up. Please fill the form manually below." },
      { status: 429 },
    );
  }

  const baseUrl = (
    process.env.LLM_API_BASE_URL ?? "https://api.groq.com/openai/v1"
  ).replace(/\/$/, "");
  const model = process.env.LLM_MODEL ?? "openai/gpt-oss-20b";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 800,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: INTAKE_SYSTEM_PROMPT },
          { role: "user", content: buildIntakeUserPrompt(trimmed) },
        ],
      }),
    });
    if (!response.ok) {
      return NextResponse.json(
        { error: "AI intake is unavailable right now. Please fill the form manually below." },
        { status: 502 },
      );
    }
    const data: unknown = await response.json();
    const content =
      typeof data === "object" && data !== null && "choices" in data
        ? (data as { choices?: { message?: { content?: string } }[] })
            .choices?.[0]?.message?.content
        : undefined;
    if (!content) {
      return NextResponse.json(
        { error: "AI returned an empty response. Please fill the form manually below." },
        { status: 502 },
      );
    }
    const result = parseIntakeResponse(content);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 422 });
    }
    return NextResponse.json({ lines: result.lines });
  } catch {
    return NextResponse.json(
      { error: "AI intake timed out or failed. Please fill the form manually below." },
      { status: 502 },
    );
  } finally {
    clearTimeout(timer);
  }
}
