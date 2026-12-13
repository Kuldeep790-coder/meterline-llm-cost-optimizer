# TokenTrim by Meterline

**Live URL:** TODO — deploy pending (Day 5 target). Local preview below.

TokenTrim is a free LLM cost optimizer for teams who picked one expensive
model and never revisited it. Enter your current workload — model, volume,
token sizes, task type, quality bar — and see what you spend today, which
cheaper models still meet your quality requirement, and what prompt
caching, batch pricing, routing and Meterline committed capacity would
save. No login; email is asked only after you see results.

> **Build status (Day 2 of 6, 2026-12-13):** landing page, multi-line
> workload form with localStorage persistence, verified model catalog
> across six providers (Groq open-weight lineup verified Day 2), and a
> deterministic savings engine — downgrade, prompt caching, batch
> pricing, routing and Meterline 20% committed capacity, applied in a
> fixed order with no double-counting. Plain-English intake, lead
> capture and shareable reports land over Days 3–5. See BUILD_LOG.md.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
```

## Scripts

| Command             | What it does                          |
| ------------------- | ------------------------------------- |
| `npm run dev`       | Local dev server                      |
| `npm run build`     | Production build                      |
| `npm run lint`      | ESLint (Next.js + TypeScript rules)   |
| `npm run typecheck` | `tsc --noEmit`                        |
| `npm test`          | Vitest unit tests                     |

## Environment variables

The calculator needs no keys — the calculator runs fully in the browser. Later
features read server-side variables documented in `.env.example`
(LLM intake key, database URL, email provider key). Never commit real
secrets; `.env.local` is gitignored.

## Deploy

Planned: Vercel (Next.js native). Steps will be documented here once the
first deployment exists — no fake URL in the meantime.

## Pricing honesty

Every price in the catalog traces to an official provider pricing page
(see PRICING_SOURCES.md for URLs and checked dates). Day 1 Groq Llama
entries turned out to be retired; Day 2 replaced them with the current
Groq open-weight models verified on official GroqDocs pages.
