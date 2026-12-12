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
      return parsed as WorkloadLine[];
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

  function updateLine(id: string, patch: Partial<WorkloadLine>) {
    setLines((current) =>
      current.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    );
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
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <section aria-labelledby="workload-heading">
        <h2 id="workload-heading" className="text-2xl font-bold text-slate-900">
          Describe your workload
        </h2>
        <p className="mt-1 text-slate-600">
          Add one line per model you use today. Your inputs are saved in this
          browser only, so a reload will not lose them.
        </p>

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
                        Price not verified yet for this model — excluded from
                        the total until Day 2 verification.
                      </span>
                    )}
                  </p>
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
          Your current spend (Day 1 preview)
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
          This Day 1 preview shows current spend only. The full report —
          cheaper models, prompt caching, batch pricing, routing and
          Meterline committed capacity — lands over the next days of the
          build.
        </p>
      </aside>
    </div>
  );
}
