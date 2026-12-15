# TokenTrim by Meterline

**Live URL:** TODO — deploy pending (Day 5 target). Local preview below.

TokenTrim is a free LLM cost optimizer for teams who picked one expensive
model and never revisited it. Enter your current workload — model, volume,
token sizes, task type, quality bar — and see what you spend today, which
cheaper models still meet your quality requirement, and what prompt
caching, batch pricing, routing and Meterline committed capacity would
save. No login; email is asked only after you see results.

> **Build status (Day 4 of 6, 2026-12-15):** landing page, multi-line
> workload form with localStorage persistence, verified model catalog
> across six providers, a deterministic savings engine (downgrade,
> caching, batch, routing, Meterline 20%, no double-counting),
> plain-English AI intake with schema validation, inferred-field
> marking and manual-form fallback, top-3 model comparison per line,
> lead capture after results (Supabase storage + Brevo/Resend email
> when configured, honest not-configured fallback otherwise), and
> shareable public report URLs with dynamic OG images. Deploy is the
> Day 5 target. See BUILD_LOG.md.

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

The calculator needs no keys and runs fully in the browser. Optional
plain-English intake reads server-side `LLM_API_KEY` (plus
`LLM_API_BASE_URL`, `LLM_MODEL`, `LLM_DAILY_SPEND_CAP_USD`) — see
`.env.example`. Without a key, intake shows a clear message and the
manual form works as normal. Never commit real secrets; `.env.local`
is gitignored.

## Lead capture accounts (owner setup, Day 4)

Lead storage/email need free accounts that only the project owner can
create. Never share passwords or OTPs with anyone; paste keys only
into `.env.local` (local) or the Vercel env settings (production).

### 1. Supabase (lead storage)
1. Create a free project at supabase.com.
2. Open SQL Editor and run:

```sql
create table public.leads (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  email text not null,
  company text,
  role text,
  spend_band text,
  intent text not null default 'save-report',
  report_data text not null,
  monthly_saving_usd numeric
);
alter table public.leads enable row level security;
-- No public policies: only the server-side service-role key can read/write.
```

3. In Project Settings -> API, copy the Project URL into
   `SUPABASE_URL` and the `service_role` key into
   `SUPABASE_SERVICE_ROLE_KEY`. The service-role key is a secret:
   server env only, never `NEXT_PUBLIC_`, never committed.

### 2. Email (Brevo preferred, Resend fallback)
- Brevo: create a free account at brevo.com, verify a sender email,
  create an API key, set `BREVO_API_KEY` + `BREVO_SENDER_EMAIL`.
  New accounts may need Brevo approval before sending.
- Resend: create a free account at resend.com, set `RESEND_API_KEY`.
  Without a verified domain Resend can only email the account owner,
  so it is a fallback/test path, not production lead email.

### Honest fallback
If none of these are configured, `POST /api/leads` returns
`stored: false, emailed: false` with a clear message and the working
shareable report link. It never claims a lead was saved or emailed
when it was not.

## Deploy

Planned: Vercel (Next.js native). Steps will be documented here once the
first deployment exists — no fake URL in the meantime.

## Pricing honesty

Every price in the catalog traces to an official provider pricing page
(see PRICING_SOURCES.md for URLs and checked dates). Day 1 Groq Llama
entries turned out to be retired; Day 2 replaced them with the current
Groq open-weight models verified on official GroqDocs pages.
