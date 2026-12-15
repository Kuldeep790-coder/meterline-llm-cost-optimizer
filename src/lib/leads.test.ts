import { describe, expect, it } from "vitest";
import { RateLimiter, validateLeadPayload } from "./leads";

describe("lead validation", () => {
  it("accepts a valid lead and normalises email", () => {
    const result = validateLeadPayload({
      email: "  Founder@Example.COM ",
      company: "Acme AI",
      role: "CTO",
      spendBand: "1000-10000",
      intent: "book-call",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lead.email).toBe("founder@example.com");
      expect(result.lead.spendBand).toBe("1000-10000");
      expect(result.lead.intent).toBe("book-call");
    }
  });

  it("rejects invalid emails and unknown spend bands", () => {
    expect(validateLeadPayload({ email: "not-an-email" }).ok).toBe(false);
    expect(validateLeadPayload({ email: "a@b" }).ok).toBe(false);
    expect(
      validateLeadPayload({ email: "a@example.com", spendBand: "lots" }).ok,
    ).toBe(false);
    expect(
      validateLeadPayload({ email: "a@example.com", company: "x".repeat(121) })
        .ok,
    ).toBe(false);
  });

  it("rejects honeypot-filled bot submissions", () => {
    expect(
      validateLeadPayload({
        email: "bot@example.com",
        website: "https://spam.example",
      }).ok,
    ).toBe(false);
  });

  it("defaults unknown intent to save-report", () => {
    const result = validateLeadPayload({
      email: "a@example.com",
      intent: "delete-everything",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.lead.intent).toBe("save-report");
  });
});

describe("lead rate limiter", () => {
  it("allows up to the limit per IP per window, then blocks", () => {
    const limiter = new RateLimiter(5, 60_000);
    const now = 1_000_000;
    for (let i = 0; i < 5; i += 1) {
      expect(limiter.check("1.2.3.4", now + i)).toBe(false);
    }
    expect(limiter.check("1.2.3.4", now + 10)).toBe(true);
    // A different IP is unaffected; after the window the first IP recovers.
    expect(limiter.check("5.6.7.8", now + 10)).toBe(false);
    expect(limiter.check("1.2.3.4", now + 61_000)).toBe(false);
  });
});
