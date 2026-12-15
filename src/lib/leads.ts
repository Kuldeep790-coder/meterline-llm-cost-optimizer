/**
 * Lead capture validation + rate limiting (Day 4, feature 5).
 *
 * Pure functions so they are unit-testable without a server. The API
 * route (src/app/api/leads/route.ts) owns storage/email; this module
 * decides whether a submission is acceptable at all.
 */

export const SPEND_BANDS = [
  "under-100",
  "100-1000",
  "1000-10000",
  "over-10000",
  "prefer-not-to-say",
] as const;
export type SpendBand = (typeof SPEND_BANDS)[number];

export const SPEND_BAND_LABELS: Record<SpendBand, string> = {
  "under-100": "Under $100/month",
  "100-1000": "$100–$1,000/month",
  "1000-10000": "$1,000–$10,000/month",
  "over-10000": "Over $10,000/month",
  "prefer-not-to-say": "Prefer not to say",
};

export interface LeadInput {
  email: string;
  company?: string;
  role?: string;
  spendBand?: SpendBand;
  /** Which CTA the visitor used: save report, price-drop alert, or call. */
  intent: "save-report" | "price-drop-alert" | "book-call";
}

export type LeadValidation =
  | { ok: true; lead: LeadInput }
  | { ok: false; error: string };

// Pragmatic email check: one @, a dot in the domain, no spaces, bounded
// length. Full RFC validation is not useful here — the transactional
// email itself is the real verification.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function boundedOptional(
  value: unknown,
  maxLength: number,
): string | undefined | null {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length > maxLength) return null;
  return trimmed || undefined;
}

/**
 * Validate an untrusted lead payload. `website` is a honeypot field:
 * humans never see or fill it, bots that autofill every input do.
 * A filled honeypot is rejected with the same generic error shape.
 */
export function validateLeadPayload(payload: unknown): LeadValidation {
  if (typeof payload !== "object" || payload === null) {
    return { ok: false, error: "Invalid request." };
  }
  const raw = payload as Record<string, unknown>;
  if (typeof raw.website === "string" && raw.website.trim() !== "") {
    return { ok: false, error: "Invalid request." };
  }
  const email =
    typeof raw.email === "string" ? raw.email.trim().toLowerCase() : "";
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  const company = boundedOptional(raw.company, 120);
  const role = boundedOptional(raw.role, 80);
  if (company === null || role === null) {
    return { ok: false, error: "Company/role text is too long." };
  }
  let spendBand: SpendBand | undefined;
  if (raw.spendBand !== undefined && raw.spendBand !== "") {
    if (!SPEND_BANDS.includes(raw.spendBand as SpendBand)) {
      return { ok: false, error: "Unknown spend band." };
    }
    spendBand = raw.spendBand as SpendBand;
  }
  const intent =
    raw.intent === "price-drop-alert" || raw.intent === "book-call"
      ? raw.intent
      : "save-report";
  return { ok: true, lead: { email, company, role, spendBand, intent } };
}

/**
 * Sliding-window per-IP rate limiter. In-memory per server instance —
 * enough for a lead form at this scale; a shared store is the
 * documented upgrade path (same trade-off as the intake route).
 */
export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private limit: number,
    private windowMs: number,
  ) {}

  /** Returns true when the caller is over the limit. */
  check(key: string, now: number): boolean {
    const cutoff = now - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((t) => t > cutoff);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return true;
    }
    recent.push(now);
    this.hits.set(key, recent);
    return false;
  }
}
