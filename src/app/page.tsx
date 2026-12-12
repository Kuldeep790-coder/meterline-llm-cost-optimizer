import WorkloadCalculator from "@/components/WorkloadCalculator";

export default function Home() {
  return (
    <>
      <a
        href="#calculator"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded-lg focus:bg-teal-800 focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to calculator
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <p className="text-lg font-bold tracking-tight">
            TokenTrim{" "}
            <span className="font-medium text-slate-500">by Meterline</span>
          </p>
          <p className="hidden text-sm text-slate-500 sm:block">
            Free · No login · Results before email
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <section aria-labelledby="hero-heading" className="max-w-3xl">
          <h1
            id="hero-heading"
            className="text-4xl font-bold leading-tight tracking-tight text-slate-950 sm:text-5xl"
          >
            You are probably overpaying for LLM tokens.
          </h1>
          <p className="mt-4 text-lg text-slate-600">
            Most teams pick one expensive model and never revisit it. TokenTrim
            shows your current monthly spend, the cheaper models that still
            meet your quality bar, and the pricing levers — caching, batch,
            routing — you are missing.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2 text-sm font-medium text-teal-900">
            {[
              "6 providers, flagship to small",
              "Deterministic maths, sourced prices",
              "Honest when you are already efficient",
            ].map((item) => (
              <li
                key={item}
                className="rounded-full bg-teal-100 px-3 py-1"
              >
                {item}
              </li>
            ))}
          </ul>
        </section>

        <div id="calculator" className="mt-12 scroll-mt-6">
          <WorkloadCalculator />
        </div>

        <section
          aria-labelledby="how-heading"
          className="mt-16 grid gap-6 sm:grid-cols-3"
        >
          <h2 id="how-heading" className="sr-only">
            How TokenTrim works
          </h2>
          {[
            {
              title: "1. Describe the workload",
              body: "Model, volume, token sizes, task type and quality bar — per workload line. Plain-English intake arrives later this week.",
            },
            {
              title: "2. See current vs optimised",
              body: "A per-line breakdown with the top three model options, trade-offs, and a chart of where each saving comes from.",
            },
            {
              title: "3. Save or share the report",
              body: "Email yourself the report or share a public link. If savings are large, Meterline committed capacity can cut list price further.",
            },
          ].map((step) => (
            <article
              key={step.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h3 className="font-semibold text-slate-900">{step.title}</h3>
              <p className="mt-2 text-sm text-slate-600">{step.body}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6 text-sm text-slate-500 sm:px-6">
          <p>
            TokenTrim by Meterline. Prices are list prices from official
            provider pricing pages, checked 2026-12-12; see PRICING_SOURCES.md
            in the repository. Estimates only — your bill depends on real
            token counts.
          </p>
        </div>
      </footer>
    </>
  );
}
