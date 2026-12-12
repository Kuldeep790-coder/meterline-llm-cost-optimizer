# Retro

> **Day 1 partial — final answers written at the end of Day 6.** The
> brief asks for 150–400 words per question; drafting honestly now and
> revising later beats reconstructing from memory.

## AI tool use disclosure

This project is built with AI coding assistance (Muse), as the brief
allows and expects. Day 1: the assistant scaffolded the app, researched
official pricing pages, and drafted docs under Boyd's direction. Boyd
reviews, runs and must be able to explain all code; customer
conversations are Boyd's own and are not AI-generated.

## Decision I reversed

_Draft:_ I initially planned to fill Groq/Llama prices from secondary
sources so every line produced a number. Reversed: unverified prices
are `null` with a visible UI warning. A calculator whose numbers cannot
be traced is worse than one that admits a gap. (Expand at Day 6.)

## Hardest bug

_Draft:_ localStorage restore caused a React lint error
(setState-in-effect) and risked hydration mismatch. Fixed with
useSyncExternalStore: server snapshot renders defaults, client swaps in
saved lines after hydration. (Expand at Day 6.)

## Prompt evolution / failure case

_Not yet — LLM intake lands Day 3; record failures in PROMPTS.md._

## Where I distrusted the AI

_Draft:_ pricing. Secondary sources conflicted with official pages
(model names, rates, retirements), so every price was re-read on the
provider's own page and anything unverifiable was marked TODO.
(Expand at Day 6.)

## Self-rating (1–10, Day 1 provisional)

- Discipline: TBD at Day 6 (Day 1 shipped and logged on schedule).
- Code quality: TBD.
- Design sense: TBD.
- Problem-solving: TBD.
- Product judgment: TBD.
