"use client";

/**
 * Lead capture (Day 4) — shown only AFTER results, per the brief:
 * email is asked for once the visitor has seen their savings.
 *
 * Variants by savings size:
 * - > $1,000/month: Meterline call CTA is prominent (book-call intent).
 * - < $50/month: honest price-drop alert signup instead of a pitch.
 * - otherwise: save-the-report email capture.
 *
 * The shareable report link is always shown (workload data only, no
 * email/company), even if backend/email are not configured — the API
 * response says plainly whether anything was stored or emailed.
 */

import { useMemo, useState } from "react";
import type { WorkloadLine } from "@/lib/cost";
import { formatUsd } from "@/lib/cost";
import { SPEND_BANDS, SPEND_BAND_LABELS } from "@/lib/leads";
import { encodeReport } from "@/lib/report";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/40";
const labelClass = "block text-sm font-medium text-slate-800";

export default function LeadCapture({
  lines,
  monthlySaving,
}: {
  lines: WorkloadLine[];
  monthlySaving: number;
}) {
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [website, setWebsite] = useState(""); // honeypot, humans never fill
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const reportData = useMemo(() => encodeReport(lines), [lines]);
  const reportPath = `/r/${reportData}`;
  const highSavings = monthlySaving > 1000;
  const lowSavings = monthlySaving < 50;
  const intent = highSavings
    ? "book-call"
    : lowSavings
      ? "price-drop-alert"
      : "save-report";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          company: company || undefined,
          role: role || undefined,
          spendBand: spendBand || undefined,
          intent,
          website,
          reportData,
          monthlySaving,
        }),
      });
      const data: unknown = await response.json().catch(() => null);
      const message =
        typeof data === "object" && data !== null
          ? String(
              (data as { message?: unknown; error?: unknown }).message ??
                (data as { error?: unknown }).error ??
                "Something went wrong. Your report link below still works.",
            )
          : "Something went wrong. Your report link below still works.";
      setStatus(message);
    } catch {
      setStatus(
        "Could not reach the server. Your shareable report link below still works.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}${reportPath}`,
      );
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      aria-labelledby="lead-heading"
      className="mt-10 rounded-2xl border border-teal-800/20 bg-teal-50 p-6"
    >
      <h2 id="lead-heading" className="text-2xl font-bold text-slate-900">
        {highSavings
          ? `You could save ${formatUsd(monthlySaving)}/month — talk to Meterline`
          : lowSavings
            ? "Get told when prices drop for your stack"
            : "Save this report by email"}
      </h2>
      <p className="mt-1 text-slate-600">
        {highSavings
          ? "Savings over $1,000/month are exactly what Meterline committed capacity captures. Leave your email and we will send the report and arrange a call."
          : lowSavings
            ? "Your setup is already efficient, so we will not pitch you a migration. Leave your email and we will tell you when prices drop for your models."
            : "We will email you a link to this report. No login, no spam — the public link shows models and savings only, never your email or company."}
      </p>

      <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="lead-email">
            Work email (required)
          </label>
          <input
            id="lead-email"
            className={inputClass}
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="lead-company">
            Company (optional)
          </label>
          <input
            id="lead-company"
            className={inputClass}
            type="text"
            maxLength={120}
            autoComplete="organization"
            value={company}
            onChange={(event) => setCompany(event.target.value)}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="lead-role">
            Role (optional)
          </label>
          <input
            id="lead-role"
            className={inputClass}
            type="text"
            maxLength={80}
            autoComplete="organization-title"
            placeholder="e.g. Engineering lead"
            value={role}
            onChange={(event) => setRole(event.target.value)}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="lead-spend">
            Monthly LLM spend (optional)
          </label>
          <select
            id="lead-spend"
            className={inputClass}
            value={spendBand}
            onChange={(event) => setSpendBand(event.target.value)}
          >
            <option value="">Select a band</option>
            {SPEND_BANDS.map((band) => (
              <option key={band} value={band}>
                {SPEND_BAND_LABELS[band]}
              </option>
            ))}
          </select>
        </div>
        {/* Honeypot: hidden from humans, bots that autofill get rejected. */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="lead-website">Website</label>
          <input
            id="lead-website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-teal-800 px-5 py-2.5 font-medium text-white hover:bg-teal-900 focus:outline-none focus:ring-2 focus:ring-teal-700/50 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy
              ? "Sending…"
              : highSavings
                ? "Email my report + book a Meterline call"
                : lowSavings
                  ? "Tell me when prices drop"
                  : "Email me this report"}
          </button>
          {status && (
            <p className="mt-3 text-sm font-medium text-slate-800" aria-live="polite">
              {status}
            </p>
          )}
        </div>
      </form>

      <div className="mt-6 border-t border-teal-800/10 pt-4">
        <p className="text-sm font-medium text-slate-800">
          Shareable report link (public — models, volumes and savings only)
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <a
            href={reportPath}
            className="break-all text-sm text-teal-800 underline hover:text-teal-900"
          >
            {reportPath.slice(0, 64)}…
          </a>
          <button
            type="button"
            onClick={copyLink}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-700/40"
          >
            {copied ? "Copied!" : "Copy link"}
          </button>
        </div>
      </div>
    </section>
  );
}
