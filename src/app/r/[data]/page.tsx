/**
 * Public shareable report page (Day 4 groundwork for feature 6).
 *
 * The URL encodes workload lines only. Email/company are never in the
 * link, so this page can be shared safely. Savings are recomputed with
 * the deterministic engine on every view, so the numbers always match
 * the current catalog.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { calculateCostSummary, formatCompactNumber, formatUsd } from "@/lib/cost";
import { optimiseWorkload } from "@/lib/optimizer";
import { decodeReport } from "@/lib/report";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ data: string }>;
}): Promise<Metadata> {
  const { data } = await params;
  const lines = decodeReport(data);
  const saving = lines ? optimiseWorkload(lines).monthlySaving : 0;
  const title = lines
    ? `TokenTrim report — save ${formatUsd(saving)}/month on LLM APIs`
    : "TokenTrim report";
  return {
    title,
    description:
      "LLM cost report: current spend, cheaper models, caching, batch and routing savings.",
    openGraph: { title, type: "website" },
    twitter: { card: "summary_large_image", title },
  };
}

export default async function ReportPage({
  params,
}: {
  params: Promise<{ data: string }>;
}) {
  const { data } = await params;
  const lines = decodeReport(data);

  if (!lines) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-bold text-slate-900">
          This report link is invalid
        </h1>
        <p className="mt-3 text-slate-600">
          The link may have been truncated when copied. Run your own numbers
          instead — it takes a minute.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-lg bg-teal-800 px-4 py-2 font-medium text-white hover:bg-teal-900"
        >
          Open TokenTrim
        </Link>
      </main>
    );
  }

  const summary = calculateCostSummary(lines);
  const optimisation = optimiseWorkload(lines);

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">
        TokenTrim by Meterline — shared report
      </p>
      <h1 className="mt-2 text-4xl font-bold text-slate-900">
        Save {formatUsd(optimisation.monthlySaving)}/month on LLM APIs
      </h1>
      <p className="mt-2 text-slate-600">
        {formatUsd(optimisation.annualSaving)} per year. This public report
        shows models, volumes and savings only — no email or company details.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-slate-100 p-5">
          <p className="text-sm text-slate-600">Current spend</p>
          <p className="text-2xl font-bold text-slate-900">
            {formatUsd(summary.totalMonthlyCost)}/mo
          </p>
        </div>
        <div className="rounded-2xl bg-teal-950 p-5 text-white">
          <p className="text-sm text-teal-200">Optimised spend</p>
          <p className="text-2xl font-bold">
            {formatUsd(optimisation.optimisedMonthlyCost)}/mo
          </p>
        </div>
        <div className="rounded-2xl bg-emerald-100 p-5">
          <p className="text-sm text-emerald-900">Monthly saving</p>
          <p className="text-2xl font-bold text-emerald-900">
            {formatUsd(optimisation.monthlySaving)}/mo
          </p>
        </div>
      </div>

      <h2 className="mt-10 text-2xl font-bold text-slate-900">Workload</h2>
      <ul className="mt-4 space-y-3">
        {lines.map((line, index) => (
          <li
            key={line.id}
            className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700"
          >
            <strong className="text-slate-900">
              {summary.lines[index]?.model?.name ?? line.modelId}
            </strong>{" "}
            · {line.taskType.replace(/-/g, " ")} ·{" "}
            {formatCompactNumber(line.requestsPerMonth)} requests/mo ·{" "}
            {formatCompactNumber(line.avgInputTokens)} in /{" "}
            {formatCompactNumber(line.avgOutputTokens)} out tokens ·{" "}
            {line.repeatedPrefixShare}% repeated prefix · {line.batchableShare}%
            batchable
            {optimisation.lines[index]?.recommendedModel && (
              <>
                <br />
                Recommended:{" "}
                <strong className="text-slate-900">
                  {optimisation.lines[index].recommendedModel.name}
                </strong>{" "}
                — {optimisation.lines[index].reason}
              </>
            )}
          </li>
        ))}
      </ul>

      <h2 className="mt-10 text-2xl font-bold text-slate-900">
        Where the savings come from
      </h2>
      <ul className="mt-4 space-y-2 text-slate-700">
        {optimisation.levers.map((lever) => (
          <li key={lever.id} className="flex justify-between gap-4">
            <span>{lever.label}</span>
            <strong className="text-slate-900">
              {formatUsd(lever.monthlySaving)}/mo
            </strong>
          </li>
        ))}
      </ul>

      <Link
        href="/"
        className="mt-10 inline-block rounded-lg bg-teal-800 px-5 py-2.5 font-medium text-white hover:bg-teal-900"
      >
        Run your own numbers free
      </Link>
    </main>
  );
}
