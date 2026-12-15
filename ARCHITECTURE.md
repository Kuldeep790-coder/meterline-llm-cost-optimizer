# Architecture

## Stack choice

**Next.js (App Router) + TypeScript + Tailwind CSS.**

- One codebase for the landing page, calculator, API routes (LLM intake,
  lead capture) and dynamic Open Graph images — all required by the brief.
- Server components keep the landing page light (Lighthouse mobile
  performance target ≥ 85); only the calculator is a client component.
- TypeScript because the cost engine is money maths: typed inputs/outputs
  catch unit mistakes (per-token vs per-1M) at compile time.
- Tailwind for fast, consistent styling without a prebuilt dashboard
  template (explicitly disallowed).

## System diagram (Day 4 state)

```mermaid
flowchart LR
  Visitor --> Landing["Landing page (server component)"]
  Landing --> Form["Workload form (client component)"]
  Form <--> LS[("localStorage")]
  Form --> Engine["Deterministic cost engine (src/lib/cost.ts)"]
  Catalog["Model catalog (src/lib/models.ts)"] --> Engine
  Engine --> Summary["Current-spend summary"]
  Form -->|"plain-English intake"| LLM["LLM via server route (schema-validated, Day 3)"]
  Summary --> LeadForm["Lead capture after results (Day 4)"]
  LeadForm --> Leads[("Supabase leads table (env-configured)")]
  LeadForm --> Email["Brevo/Resend report email (env-configured)"]
  Summary --> Share["Public /r/[data] report + dynamic OG image (Day 4)"]
```

## Data flow

1. Visitor adds workload lines (provider/model, requests/month, average
   input/output tokens, task type, quality requirement, repeated-prefix
   share, batchable share).
2. Form state persists to `localStorage` and is restored on reload.
3. The cost engine multiplies requests × average tokens, prices input and
   output separately per 1M tokens from the catalog, and sums lines.
4. Optimisation levers (`src/lib/optimizer.ts`, Day 2) apply in a fixed order (downgrade →
   caching → batch → routing → Meterline committed capacity) so savings
   are never double-counted.
5. Plain-English descriptions (Day 3) go through `POST /api/intake` to
   an LLM that returns structured lines; `src/lib/intake.ts` validates
   them against a strict schema, the user reviews inferred fields, and
   only then do they enter the form. The LLM never computes costs.
6. Top-3 model comparison per line is deterministic (`topModelOptions`
   in `src/lib/optimizer.ts`): current model plus cheapest alternatives
   meeting the quality floor.
7. Lead capture (Day 4) appears only after results. `POST /api/leads`
   validates strictly, rate-limits 5/IP/hour, checks a honeypot, then
   stores in Supabase and emails via Brevo/Resend when env vars are
   configured; otherwise it honestly reports not-configured and still
   returns the shareable link.
8. Shareable reports encode workload lines only as base64url JSON in
   `/r/[data]`; email/company never enter the URL, decoding
   re-validates against the catalog schema, and a dynamic OG image
   shows the savings figure.

## LLM cost/latency bounds (shipped Day 3)

- Server-side only (`LLM_API_KEY` env); key never reaches the client.
- Max 2,000 input chars, 10 calls/IP/hour, hard daily spend cap:
  $0.02 reserved per call against `LLM_DAILY_SPEND_CAP_USD` (default
  and maximum 5), so <=250 calls/day and never >$5/day on the key.
- 10s timeout, temperature 0, 800 max output tokens, JSON-object mode.
- Every failure (including no key configured) returns a clear error
  and the manual form remains fully usable. Counters are in-memory per
  instance; shared store is the scale upgrade path.

## Scaling to 10,000 reports/day (planned)

- Calculator is static + client-side: CDN-cached, effectively free.
- Report storage is one small row per report; Postgres handles 10k
  writes/day trivially. OG images generated on demand and CDN-cached.
- The only variable cost is LLM intake; the daily cap bounds it, and
  caching identical descriptions is a later optimisation.

## Decisions (trade-offs)

1. **Catalog in code, not a database.** Prices change monthly, not
   hourly; a typed file with source URLs is reviewable in git history.
   Trade-off: price updates need a deploy.
2. **Unverified prices shown as null, not guessed.** On Day 1 Groq
   prices could not be verified, so those lines were excluded from
   totals with a visible warning. Day 2 verified the current Groq
   lineup on official GroqDocs pages (the Day 1 Llama entries were
   retired) and filled them in. Trade-off kept: an incomplete total
   beats a fabricated number.
3. **localStorage before accounts.** Brief says no login; persistence
   across reloads is satisfied without storing visitor data server-side.
4. **Deterministic engine, LLM only for intake.** Money maths must be
   auditable and testable; an LLM would be neither.
5. **One client component.** Keeps the rest of the page static for
   performance/accessibility scores. Trade-off: form logic is one larger
   file, split later if it grows.
