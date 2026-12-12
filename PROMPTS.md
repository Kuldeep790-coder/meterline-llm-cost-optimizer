# Prompts

> **Day 1 status: not built yet.** Plain-English intake is the Day 3
> feature. This file records the planned design so the prompt work is
> tracked from the start; full prompt text, schema, rationale and failed
> attempts will be added as they happen. Nothing here is claimed as
> shipped.

## Planned design

- **Input:** free-text workload description, max length enforced
  server-side, per-IP rate limit, hard daily spend cap.
- **Output:** structured JSON matching the `WorkloadLine` shape in
  `src/lib/cost.ts` (provider, model, requests/month, average
  input/output tokens, task type, quality requirement, repeated-prefix
  share, batchable share), validated against a schema in code before
  use. Invalid output → manual-form fallback with a clear message.
- **Review step:** extracted fields shown for editing before any cost
  calculation; inferred values marked as inferred.
- **Boundary:** the LLM only extracts structure. All cost maths and
  recommendations stay deterministic code.
- **Off switch:** tool must work fully with AI disabled.

## Prompt versions

_None yet — first version lands Day 3 with failure cases recorded here._
