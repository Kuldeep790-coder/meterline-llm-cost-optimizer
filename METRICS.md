# Metrics (Day 1 draft)

## North Star

**Qualified savings identified per week** — total monthly savings shown
in completed reports where identified savings exceed $1,000/month. This
is a lead-generation tool, not a daily-use product, so DAU would reward
the wrong behaviour. Qualified savings maps directly to Meterline's
pipeline value.

## Input metrics

1. **Report completion rate** — started vs completed workload entry
   (intake friction; plain-English intake should lift this).
2. **Email capture rate after results** — trust in the numbers.
3. **Share rate** — public report links created/shared per completed
   report (organic distribution).

## First instrumentation

Privacy-light event analytics (e.g. Plausible/PostHog) on: report
started, line added, report completed, email captured, share clicked,
call CTA clicked — with savings band as a property, never email/company
in analytics. Server-side counts for LLM intake calls and spend vs cap.

## Number that would change direction

If fewer than 5% of completed reports identify >$1,000/month savings
after 500 reports, the audience is too small-spend: pivot targeting to
larger accounts (outbound + partnerships) or reposition as a
price-alert/benchmarking tool. If completion rate stays under 30%
despite plain-English intake, the form itself is the problem and gets
rebuilt before any new features.
