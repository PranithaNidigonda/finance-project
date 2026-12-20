import { describe, it, expect } from "vitest";
import { addMonths, parseMonthKey, resolveMonth, monthStart, monthEndExclusive } from "./dates";

describe("dates", () => {
  it("adds months across year boundaries", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-12", -5)).toBe("2026-07");
  });

  it("rejects invalid month keys", () => {
    expect(parseMonthKey("2026-13")).toBeNull();
    expect(parseMonthKey("26-01")).toBeNull();
    expect(parseMonthKey(undefined)).toBeNull();
  });

  it("falls back to the current month for invalid or future input", () => {
    const now = new Date("2026-12-20T10:00:00Z");
    expect(resolveMonth("2026-10", now)).toBe("2026-10");
    expect(resolveMonth("2027-03", now)).toBe("2026-12");
    expect(resolveMonth("nonsense", now)).toBe("2026-12");
  });

  it("builds UTC month boundaries", () => {
    expect(monthStart("2026-12").toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(monthEndExclusive("2026-12").toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
});