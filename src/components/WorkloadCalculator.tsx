"use client";

/**
 * Day 1 workload form + preliminary current-spend summary.
 *
 * State lives in React and is mirrored to localStorage so a page reload
 * does not lose the visitor's inputs (assignment requirement). No data
 * leaves the browser on Day 1; lead capture arrives later in the week.
 */

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  calculateCostSummary,
  clampPercent,
  formatCompactNumber,
  formatUsd,
  sanitizeNonNegative,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from "@/lib/cost";
import { optimiseWorkload, topModelOptions } from "@/lib/optimizer";
import LeadCapture from "./LeadCapture";
import type { IntakeField, IntakeLine } from "@/lib/intake";
import {
  getModelsForProvider,
  PROVIDERS,
  type ProviderId,
} from "@/lib/models";

const STORAGE_KEY = "tokentrim-workload-v1";

const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: "chat", label: "Chat" },
  { value: "classification-extraction", label: "Classification / extraction" },
  { value: "summarisation", label: "Summarisation" },
  { value: "code-generation", label: "Code generation" },
  { value: "rag-qa", label: "RAG / Q&A" },
  { value: "agentic", label: "Agentic / multi-step" },
];

const QUALITY_OPTIONS: { value: QualityRequirement; label: string }[] = [
  { value: "must-stay-frontier", label: "Must stay frontier" },
  { value: "good-enough", label: "Good enough is fine" },
  { value: "cheapest-that-works", label: "Cheapest that works" },
];

function newLine(): WorkloadLine {
  return {
    id: crypto.randomUUID(),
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
}

const DEFAULT_LINES: WorkloadLine[] = [{ ...newLine(), id: "default-line" }];

function parseSavedLines(raw: string | null): WorkloadLine[] | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      // Day 2 migration: Day 1 saved lines may reference retired Groq
      // Llama models; map them to the current Groq replacements.
      const migrated: Record<string, string> = {
        "llama-groq/llama-3.3-70b-versatile": "groq/gpt-oss-120b",
        "llama-groq/llama-4-scout": "groq/qwen3.8-27b",
        "llama-groq/llama-3.1-8b-instant": "groq/gpt-oss-20b",
      };
      return (parsed as WorkloadLine[]).map((line) =>
        migrated[line.modelId]
          ? { ...line, provider: "groq" as ProviderId, modelId: migrated[line.modelId] }
          : line,
      );
    }
  } catch {
    // Corrupted storage should never break the calculator; use defaults.
  }
  return null;
}

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/40";
const labelClass = "block text-sm font-medium text-slate-800";

export default function WorkloadCalculator() {
  // Read localStorage as an external store: the server snapshot is null
  // (so SSR renders defaults), then React swaps in the saved lines after
  // hydration without a setState-in-effect cascade.
  const savedRaw = useSyncExternalStore(
    () => () => {},
    () => window.localStorage.getItem(STORAGE_KEY),
    () => null,
  );
  const [editedLines, setEditedLines] = useState<WorkloadLine[] | null>(null);
  const lines = editedLines ?? parseSavedLines(savedRaw) ?? DEFAULT_LINES;

  function setLines(updater: (current: WorkloadLine[]) => WorkloadLine[]) {
    setEditedLines((previous) => updater(previous ?? lines));
  }

  // Mirror edits back to localStorage so a reload restores them.
  useEffect(() => {
    if (editedLines === null) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(editedLines));
    } catch {
      // Storage full/blocked: the calculator still works for this session.
    }
  }, [editedLines]);

  const summary = useMemo(() => calculateCostSummary(lines), [lines]);
  const optimisation = useMemo(() => optimiseWorkload(lines), [lines]);
  // Day 3 plain-English intake: extracted lines wait in `pendingIntake`
  // for review/editing BEFORE they replace the form (and before any cost
  // is calculated from them). Inferred fields stay marked after applying.
  const [intakeText, setIntakeText] = useState("");
  const [intakeStatus, setIntakeStatus] = useState<string | null>(null);
  const [intakeBusy, setIntakeBusy] = useState(false);
  const [pendingIntake, setPendingIntake] = useState<IntakeLine[] | null>(null);
  const [inferredByLine, setInferredByLine] = useState<
    Record<string, IntakeField[]>
  >({});

  async function runIntake() {
    setIntakeBusy(true);
    setIntakeStatus(null);
    setPendingIntake(null);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: intakeText }),
      });
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          typeof data === "object" && data !== null && "error" in data
            ? String((data as { error: unknown }).error)
            : "AI intake failed. Please fill the form manually below.";
        setIntakeStatus(message);
        return;
      }
      const extracted = (data as { lines: IntakeLine[] }).lines;
      setPendingIntake(extracted);
      setIntakeStatus(
        "AI extracted the workload below. Review it — fields marked inferred were guessed — then apply it to the form.",
      );
    } catch {
      setIntakeStatus(
        "AI intake could not be reached. Please fill the form manually below — everything else works without AI.",
      );
    } finally {
      setIntakeBusy(false);
    }
  }

  function applyIntake() {
    if (!pendingIntake) return;
    const applied = pendingIntake.map((line) => {
      const { inferredFields, ...rest } = line;
      void inferredFields;
      return { ...rest, id: crypto.randomUUID() };
    });
    const marks: Record<string, IntakeField[]> = {};
    applied.forEach((line, i) => {
      marks[line.id] = pendingIntake[i].inferredFields;
    });
    setInferredByLine(marks);
    setEditedLines(applied);
    setPendingIntake(null);
    setIntakeStatus(
      "Applied to the form below. Inferred fields are marked — please check them before trusting the savings.",
    );
  }

  const maxLeverSaving = Math.max(
    1,
    ...optimisation.levers.map((lever) => lever.monthlySaving),
  );

  function updateLine(id: string, patch: Partial<WorkloadLine>) {
    setLines((current) =>
      current.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    );
    // Editing a field means the user has reviewed it: drop its inferred mark.
    setInferredByLine((current) => {
      const marks = current[id];
      if (!marks) return current;
      const edited = Object.keys(patch) as IntakeField[];
      return { ...current, [id]: marks.filter((f) => !edited.includes(f)) };
    });
  }

  function inferredBadge(lineId: string, field: IntakeField) {
    return inferredByLine[lineId]?.includes(field) ? (
      <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
        inferred — please check
      </span>
    ) : null;
  }

  function changeProvider(id: string, provider: ProviderId) {
    const firstModel = getModelsForProvider(provider)[0];
    updateLine(id, { provider, modelId: firstModel?.id ?? "" });
  }

  function removeLine(id: string) {
    setLines((current) =>
      current.length > 1 ? current.filter((line) => line.id !== id) : current,
    );
  }

  return (
    <>
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <section aria-labelledby="workload-heading">
        <h2 id="workload-heading" className="text-2xl font-bold text-slate-900">
          Describe your workload
        </h2>
        <p className="mt-1 text-slate-600">
          Add one line per model you use today. Your inputs are saved in this
          browser only, so a reload will not lose them.
        </p>

        <div className="mt-6 rounded-2xl border border-teal-800/20 bg-teal-50 p-5">
          <label className={labelClass} htmlFor="intake-text">
            Or describe it in plain English (AI intake)
          </label>
          <textarea
            id="intake-text"
            className={`${inputClass} mt-2`}
            rows={3}
            maxLength={2000}
            placeholder="e.g. We run a support bot on a GPT-4-class model, about 40k chats a month with a long system prompt, and a nightly job that tags 200k tickets."
            value={intakeText}
            onChange={(event) => setIntakeText(event.target.value)}
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={runIntake}
              disabled={intakeBusy || intakeText.trim().length < 10}
              className="rounded-lg bg-teal-800 px-4 py-2 font-medium text-white hover:bg-teal-900 focus:outline-none focus:ring-2 focus:ring-teal-700/50 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {intakeBusy ? "Reading your description…" : "Fill the form with AI"}
            </button>
            <p className="text-sm text-slate-600">
              AI only extracts the numbers — all cost maths is deterministic
              code. If AI is unavailable, the manual form below still works.
            </p>
          </div>
          {intakeStatus && (
            <p className="mt-3 text-sm font-medium text-slate-800" aria-live="polite">
              {intakeStatus}
            </p>
          )}
          {pendingIntake && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="font-semibold text-slate-900">
                Review extracted workload before applying
              </h3>
              <ul className="mt-2 space-y-2 text-sm text-slate-700">
                {pendingIntake.map((line, i) => (
                  <li key={i}>
                    <strong className="text-slate-900">
                      {line.modelId}
                    </strong>{" "}
                    · {line.taskType.replace(/-/g, " ")} ·{" "}
                    {formatCompactNumber(line.requestsPerMonth)} requests/mo ·{" "}
                    {formatCompactNumber(line.avgInputTokens)} in /{" "}
                    {formatCompactNumber(line.avgOutputTokens)} out tokens ·{" "}
                    {line.repeatedPrefixShare}% repeated prefix ·{" "}
                    {line.batchableShare}% batchable
                    {line.inferredFields.length > 0 && (
                      <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                        inferred: {line.inferredFields.join(", ")}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex gap-3">
                <button
                  type="button"
                  onClick={applyIntake}
                  className="rounded-lg bg-teal-800 px-4 py-2 font-medium text-white hover:bg-teal-900 focus:outline-none focus:ring-2 focus:ring-teal-700/50 focus:ring-offset-2"
                >
                  Apply to form
                </button>
                <button
                  type="button"
                  onClick={() => setPendingIntake(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-700/40"
                >
                  Discard, I will fill manually
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 space-y-6">
          {lines.map((line, index) => {
            const models = getModelsForProvider(line.provider);
            const lineCost = summary.lines[index];
            return (
              <fieldset
                key={line.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <legend className="px-1 text-base font-semibold text-slate-900">
                  Workload line {index + 1}
                </legend>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor={`${line.id}-provider`}>
                      Current provider
                    </label>
                    <select
                      id={`${line.id}-provider`}
                      className={inputClass}
                      value={line.provider}
                      onChange={(event) =>
                        changeProvider(line.id, event.target.value as ProviderId)
                      }
                    >
                      {PROVIDERS.map((provider) => (
                        <option key={provider.id} value={provider.id}>
                          {provider.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={labelClass} htmlFor={`${line.id}-model`}>
                      Current model
                    {inferredBadge(line.id, "modelId")}
                    </label>
                    <select
                      id={`${line.id}-model`}
                      className={inputClass}
                      value={line.modelId}
                      onChange={(event) =>
                        updateLine(line.id, { modelId: event.target.value })
                      }
                    >
                      {models.map((model) => (
                        <option key={model.id} value={model.id}>
                          {model.name} ({model.tier})
                          {model.pricingStatus === "todo"
                            ? " — price TODO"
                            : ` — $${model.inputPricePer1M}/$${model.outputPricePer1M} per 1M`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={labelClass} htmlFor={`${line.id}-requests`}>
                      Requests per month
                    {inferredBadge(line.id, "requestsPerMonth")}
                    </label>
                    <input
                      id={`${line.id}-requests`}
                      className={inputClass}
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={line.requestsPerMonth}
                      onChange={(event) =>
                        updateLine(line.id, {
                          requestsPerMonth: sanitizeNonNegative(
                            event.target.valueAsNumber,
                          ),
                        })
                      }
                    />
                  </div>

                  <div>
                    <label className={labelClass} htmlFor={`${line.id}-task`}>
                      Task type
                    </label>
                    <select
                      id={`${line.id}-task`}
                      className={inputClass}
                      value={line.taskType}
                      onChange={(event) =>
                        updateLine(line.id, {
                          taskType: event.target.value as TaskType,
                        })
                      }
                    >
                      {TASK_TYPES.map((task) => (
                        <option key={task.value} value={task.value}>
                          {task.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={labelClass} htmlFor={`${line.id}-input-tokens`}>
                      Average input tokens per request
                    {inferredBadge(line.id, "avgInputTokens")}
                    </label>
                    <input
                      id={`${line.id}-input-tokens`}
                      className={inputClass}
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={line.avgInputTokens}
                      onChange={(event) =>
                        updateLine(line.id, {
                          avgInputTokens: sanitizeNonNegative(
                            event.target.valueAsNumber,
                          ),
                        })
                      }
                    />
                  </div>

                  <div>
                    <label className={labelClass} htmlFor={`${line.id}-output-tokens`}>
                      Average output tokens per request
                    {inferredBadge(line.id, "avgOutputTokens")}
                    </label>
                    <input
                      id={`${line.id}-output-tokens`}
                      className={inputClass}
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={line.avgOutputTokens}
                      onChange={(event) =>
                        updateLine(line.id, {
                          avgOutputTokens: sanitizeNonNegative(
                            event.target.valueAsNumber,
                          ),
                        })
                      }
                    />
                  </div>

                  <div>
                    <label className={labelClass} htmlFor={`${line.id}-quality`}>
                      Quality requirement
                    </label>
                    <select
                      id={`${line.id}-quality`}
                      className={inputClass}
                      value={line.quality}
                      onChange={(event) =>
                        updateLine(line.id, {
                          quality: event.target.value as QualityRequirement,
                        })
                      }
                    >
                      {QUALITY_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={labelClass} htmlFor={`${line.id}-prefix`}>
                      Repeated-prefix share of input (%)
                    </label>
                    <input
                      id={`${line.id}-prefix`}
                      className={inputClass}
                      type="number"
                      min={0}
                      max={100}
                      inputMode="numeric"
                      value={line.repeatedPrefixShare}
                      onChange={(event) =>
                        updateLine(line.id, {
                          repeatedPrefixShare: clampPercent(
                            event.target.valueAsNumber,
                          ),
                        })
                      }
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      System prompt / shared context repeated on every request.
                      Used for prompt-caching savings.
                    </p>
                  </div>

                  <div>
                    <label className={labelClass} htmlFor={`${line.id}-batch`}>
                      Share that can wait up to 24h (%)
                    </label>
                    <input
                      id={`${line.id}-batch`}
                      className={inputClass}
                      type="number"
                      min={0}
                      max={100}
                      inputMode="numeric"
                      value={line.batchableShare}
                      onChange={(event) =>
                        updateLine(line.id, {
                          batchableShare: clampPercent(
                            event.target.valueAsNumber,
                          ),
                        })
                      }
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      Used for batch-pricing savings.
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-slate-700" aria-live="polite">
                    {lineCost && lineCost.monthlyCost !== null ? (
                      <>
                        Current cost:{" "}
                        <strong className="text-slate-900">
                          {formatUsd(lineCost.monthlyCost)}/month
                        </strong>{" "}
                        ({formatCompactNumber(lineCost.monthlyInputTokens)} input
                        + {formatCompactNumber(lineCost.monthlyOutputTokens)}{" "}
                        output tokens)
                      </>
                    ) : (
                      <span className="font-medium text-amber-800">
                        Price not verified yet for this model — excluded from the total.
                      </span>
                    )}
                  </p>
                  {optimisation.lines[index] &&
                    optimisation.lines[index].optimisedMonthlyCost !== null && (
                      <p className="w-full text-sm text-slate-700">
                        Recommended:{" "}
                        <strong className="text-slate-900">
                          {optimisation.lines[index].recommendedModel?.name}
                        </strong>{" "}
                        → {formatUsd(optimisation.lines[index].optimisedMonthlyCost ?? 0)}
                        /month (save{" "}
                        {formatUsd(optimisation.lines[index].monthlySaving)}/month).{" "}
                        {optimisation.lines[index].reason}
                      </p>
                    )}
                  <div className="w-full">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Top 3 model options for this line
                    </h3>
                    <ul className="mt-2 space-y-2">
                      {topModelOptions(line).map((option) => (
                        <li
                          key={option.model.id}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700"
                        >
                          <span className="font-semibold text-slate-900">
                            {option.model.name}
                          </span>{" "}
                          ({option.model.providerLabel}, {option.model.tier} tier)
                          {option.isCurrent && (
                            <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-800">
                              current
                            </span>
                          )}{" "}
                          — <strong>{formatUsd(option.monthlyCost)}/month</strong>{" "}
                          at ${option.model.inputPricePer1M}/$
                          {option.model.outputPricePer1M} per 1M tokens.{" "}
                          {option.tradeoff}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLine(line.id)}
                    disabled={lines.length <= 1}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-700/40 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Remove line
                  </button>
                </div>
              </fieldset>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setLines((current) => [...current, newLine()])}
          className="mt-6 rounded-lg bg-teal-800 px-4 py-2 font-medium text-white hover:bg-teal-900 focus:outline-none focus:ring-2 focus:ring-teal-700/50 focus:ring-offset-2"
        >
          + Add another workload line
        </button>
      </section>

      <aside
        aria-labelledby="summary-heading"
        className="h-fit rounded-2xl border border-teal-900/10 bg-teal-950 p-6 text-white shadow-sm lg:sticky lg:top-6"
      >
        <h2 id="summary-heading" className="text-lg font-semibold">
          Your spend &amp; savings
        </h2>
        <div aria-live="polite">
          <p className="mt-4 text-4xl font-bold">
            {formatUsd(summary.totalMonthlyCost)}
            <span className="text-base font-normal text-teal-200"> / month</span>
          </p>
          <p className="mt-1 text-teal-100">
            {formatUsd(summary.totalAnnualCost)} per year at today&apos;s usage
          </p>
        </div>
        <div className="mt-4 rounded-xl bg-white/10 p-4" aria-live="polite">
          <p className="text-sm text-teal-200">Optimised spend</p>
          <p className="text-3xl font-bold">
            {formatUsd(optimisation.optimisedMonthlyCost)}
            <span className="text-base font-normal text-teal-200"> / month</span>
          </p>
          <p className="mt-1 font-medium text-emerald-300">
            Save {formatUsd(optimisation.monthlySaving)}/month ·{" "}
            {formatUsd(optimisation.annualSaving)}/year
          </p>
          {optimisation.lowSavings ? (
            <p className="mt-2 text-sm text-teal-100">
              Honestly, under $50/month of savings is not worth a migration.
              Your setup is already fairly efficient — join the price-drop
              alert list below instead.
            </p>
          ) : optimisation.monthlySaving > 1000 ? (
            <p className="mt-2 text-sm text-teal-100">
              Savings over $1,000/month: Meterline committed capacity is the
              fastest way to capture them — leave your email below to book
              a call.
            </p>
          ) : null}
        </div>
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-teal-100">
            Where the savings come from
          </h3>
          <ul className="mt-3 space-y-3">
            {optimisation.levers.map((lever) => (
              <li key={lever.id}>
                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-teal-200">{lever.label}</span>
                  <span className="font-medium">
                    {formatUsd(lever.monthlySaving)}/mo
                  </span>
                </div>
                <div
                  className="mt-1 h-2 rounded-full bg-white/15"
                  role="img"
                  aria-label={`${lever.label} saves ${formatUsd(lever.monthlySaving)} per month`}
                >
                  <div
                    className="h-2 rounded-full bg-emerald-400"
                    style={{
                      width: `${Math.round((lever.monthlySaving / maxLeverSaving) * 100)}%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-teal-200">
            Levers apply in order — downgrade, caching, batch, routing, then
            Meterline 20% — so no saving is counted twice.
          </p>
        </div>
        <dl className="mt-6 space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-teal-200">Requests / month</dt>
            <dd className="font-medium">
              {formatCompactNumber(summary.totalRequestsPerMonth)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-teal-200">Tokens / month</dt>
            <dd className="font-medium">
              {formatCompactNumber(summary.totalMonthlyTokens)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-teal-200">Workload lines</dt>
            <dd className="font-medium">{lines.length}</dd>
          </div>
        </dl>
        {summary.hasUnpricedLines && (
          <p className="mt-4 rounded-lg bg-amber-400/20 p-3 text-sm text-amber-100">
            One or more lines use a model whose price is still being verified,
            so the total above is incomplete.
          </p>
        )}
        <p className="mt-6 border-t border-white/15 pt-4 text-sm text-teal-100">
          Day 4: email capture and shareable report links are live below —
          email is asked only after you have seen your savings.
        </p>
      </aside>
    </div>
    <LeadCapture lines={lines} monthlySaving={optimisation.monthlySaving} />
    </>
  );
}
