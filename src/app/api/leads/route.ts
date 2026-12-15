/**
 * POST /api/leads — lead capture (Day 4, feature 5).
 *
 * Flow: validate -> rate-limit -> store in Supabase (if configured)
 * -> send report-link email via Brevo or Resend (if configured).
 *
 * Honesty rules:
 * - Secrets are server env only (SUPABASE_SERVICE_ROLE_KEY,
 *   BREVO_API_KEY / RESEND_API_KEY), never sent to the client.
 * - If storage/email are not configured, the response says so plainly
 *   (stored: false / emailed: false) and still returns the shareable
 *   report link. We never claim a lead was saved or emailed when it
 *   was not.
 * - The report link contains workload data only — email/company are
 *   stored in the database row, never encoded into the public URL.
 *
 * Abuse protection: 5 submissions/IP/hour, 8 KB max payload, honeypot
 * field, strict validation in src/lib/leads.ts.
 */

import { NextResponse } from "next/server";
import { RateLimiter, validateLeadPayload, type LeadInput } from "@/lib/leads";
import { decodeReport, MAX_REPORT_CHARS } from "@/lib/report";

const MAX_PAYLOAD_BYTES = 8_192;
const limiter = new RateLimiter(5, 60 * 60 * 1000);

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}

async function storeLead(
  lead: LeadInput,
  reportData: string,
  monthlySaving: number | null,
): Promise<boolean> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return false;
  const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/leads`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: key,
      Authorization: `Bearer ${key}`,
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      email: lead.email,
      company: lead.company ?? null,
      role: lead.role ?? null,
      spend_band: lead.spendBand ?? null,
      intent: lead.intent,
      report_data: reportData,
      monthly_saving_usd: monthlySaving,
    }),
  });
  return response.ok;
}

async function sendReportEmail(
  lead: LeadInput,
  reportUrl: string,
): Promise<boolean> {
  const subject = "Your TokenTrim LLM cost report";
  const text =
    `Hi,\n\nHere is your TokenTrim savings report:\n${reportUrl}\n\n` +
    "The link shows models, volumes and savings only — your email and " +
    "company are not in the public report.\n\n— TokenTrim by Meterline";

  // Brevo first: its free tier can email other people from a verified
  // sender. Resend without a verified domain can only email the account
  // owner, so it is the fallback (see README account steps).
  const brevoKey = process.env.BREVO_API_KEY;
  const brevoSender = process.env.BREVO_SENDER_EMAIL;
  if (brevoKey && brevoSender) {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": brevoKey,
      },
      body: JSON.stringify({
        sender: { email: brevoSender, name: "TokenTrim by Meterline" },
        to: [{ email: lead.email }],
        subject,
        textContent: text,
      }),
    });
    return response.ok;
  }

  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    const from = process.env.RESEND_FROM_EMAIL ?? "onboarding@resend.dev";
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendKey}`,
      },
      body: JSON.stringify({ from, to: [lead.email], subject, text }),
    });
    return response.ok;
  }

  return false;
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (rawBody.length > MAX_PAYLOAD_BYTES) {
    return NextResponse.json({ error: "Request too large." }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const validation = validateLeadPayload(body);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }
  const { lead } = validation;

  const record = body as Record<string, unknown>;
  const reportData =
    typeof record.reportData === "string" ? record.reportData : "";
  if (
    reportData.length > MAX_REPORT_CHARS ||
    decodeReport(reportData) === null
  ) {
    return NextResponse.json(
      { error: "Report data is missing or invalid. Please recalculate and try again." },
      { status: 400 },
    );
  }
  const monthlySaving =
    typeof record.monthlySaving === "number" &&
    Number.isFinite(record.monthlySaving)
      ? Math.round(record.monthlySaving * 100) / 100
      : null;

  if (limiter.check(clientIp(request), Date.now())) {
    return NextResponse.json(
      { error: "Too many submissions from your connection. Please try again in an hour." },
      { status: 429 },
    );
  }

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin
  ).replace(/\/$/, "");
  const reportUrl = `${appUrl}/r/${reportData}`;

  let stored = false;
  let emailed = false;
  try {
    stored = await storeLead(lead, reportData, monthlySaving);
  } catch {
    stored = false;
  }
  try {
    emailed = await sendReportEmail(lead, reportUrl);
  } catch {
    emailed = false;
  }

  const configured =
    Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) ||
    Boolean(process.env.BREVO_API_KEY || process.env.RESEND_API_KEY);

  return NextResponse.json({
    ok: true,
    stored,
    emailed,
    reportUrl,
    message: !configured
      ? "Lead storage/email are not configured on this deployment yet, so nothing was saved or emailed — but your shareable report link below works."
      : stored && emailed
        ? "Saved. We emailed your report link."
        : stored
          ? "Saved. Email could not be sent, so please keep your report link below."
          : emailed
            ? "We emailed your report link. Storage is not configured, so please keep the link safe."
            : "Storage and email are configured but failed just now. Please keep your report link below.",
  });
}
