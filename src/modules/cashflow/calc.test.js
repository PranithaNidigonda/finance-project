import { describe, it, expect } from "vitest";
import {
  bucketOf,
  summarizeRows,
  finalizeMonth,
  detectRecurringIncome,
  sourceStatus,
} from "./calc";

const kinds = {
  salary: "income",
  refunds: "income",
  interest: "income",
  groceries: "expense",
  food_delivery: "expense",
  investments: "other",
  transfers: "other",
  uncategorized: "other",
  c_pets: "expense",
};

describe("bucketOf", () => {
  it("classifies credits", () => {
    expect(bucketOf({ direction: "CREDIT", category: "salary" }, kinds)).toBe("income");
    expect(bucketOf({ direction: "CREDIT", category: "refunds" }, kinds)).toBe("refunds");
    expect(bucketOf({ direction: "CREDIT", category: "c_pets" }, kinds)).toBe("refunds");
    expect(bucketOf({ direction: "CREDIT", category: "uncategorized" }, kinds)).toBe("unclassifiedIn");
    expect(bucketOf({ direction: "CREDIT", category: "transfers" }, kinds)).toBe("otherIn");
  });

  it("classifies debits", () => {
    expect(bucketOf({ direction: "DEBIT", category: "groceries" }, kinds)).toBe("expenses");
    expect(bucketOf({ direction: "DEBIT", category: "uncategorized" }, kinds)).toBe("expenses");
    expect(bucketOf({ direction: "DEBIT", category: "investments" }, kinds)).toBe("invested");
    expect(bucketOf({ direction: "DEBIT", category: "transfers" }, kinds)).toBe("otherOut");
  });

  it("treats an unknown category as uncategorized", () => {
    expect(bucketOf({ direction: "DEBIT", category: "deleted_custom" }, kinds)).toBe("expenses");
    expect(bucketOf({ direction: "CREDIT", category: "deleted_custom" }, kinds)).toBe("unclassifiedIn");
  });
});

describe("monthly summary", () => {
  const rows = [
    { month: "2026-12", direction: "CREDIT", category: "salary", totalPaise: 8_500_000, count: 1 },
    { month: "2026-12", direction: "DEBIT", category: "groceries", totalPaise: 1_500_000, count: 4 },
    { month: "2026-12", direction: "DEBIT", category: "food_delivery", totalPaise: 500_000, count: 3 },
    { month: "2026-12", direction: "CREDIT", category: "refunds", totalPaise: 100_000, count: 1 },
    { month: "2026-12", direction: "DEBIT", category: "investments", totalPaise: 1_000_000, count: 1 },
    { month: "2026-11", direction: "CREDIT", category: "salary", totalPaise: 8_000_000, count: 1 },
  ];

  it("totals income, spending, refunds and savings", () => {
    const dec = finalizeMonth(summarizeRows(rows, kinds)["2026-12"]);
    expect(dec.income).toBe(8_500_000);
    expect(dec.expenses).toBe(2_000_000);
    expect(dec.refunds).toBe(100_000);
    expect(dec.invested).toBe(1_000_000);
    expect(dec.netSpending).toBe(1_900_000);
    expect(dec.netSaved).toBe(6_600_000);
    expect(dec.savingsRatePct).toBe(78);
  });

  it("returns a null savings rate when there is no income", () => {
    expect(finalizeMonth().savingsRatePct).toBeNull();
  });
});

describe("detectRecurringIncome", () => {
  const d = (s) => new Date(`${s}T00:00:00Z`);
  const acme = (date, amountPaise) => ({ merchantKey: "ACME", merchant: "Acme", date: d(date), amountPaise });

  it("finds a stable monthly payer", () => {
    const found = detectRecurringIncome([
      acme("2026-09-01", 8_000_000),
      acme("2026-10-01", 8_000_000),
      acme("2026-11-01", 8_200_000),
      acme("2026-12-01", 9_500_000),
    ]);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ key: "ACME", typicalPaise: 8_100_000, typicalDay: 1, months: 4 });
  });

  it("ignores one-off senders and wildly varying amounts", () => {
    const found = detectRecurringIncome([
      { merchantKey: "RAHUL S", merchant: "Rahul S", date: d("2026-12-05"), amountPaise: 250_000 },
      { merchantKey: "ODD", merchant: "Odd", date: d("2026-10-01"), amountPaise: 10_000 },
      { merchantKey: "ODD", merchant: "Odd", date: d("2026-11-01"), amountPaise: 500_000 },
      { merchantKey: "ODD", merchant: "Odd", date: d("2026-12-01"), amountPaise: 10_000_000 },
    ]);
    expect(found).toHaveLength(0);
  });
});

describe("sourceStatus", () => {
  const base = { expectedPaise: 8_000_000, expectedDay: 1, tracked: true, month: "2026-12", currentMonth: "2026-12", todayDay: 20 };

  it("handles untracked, received and partial", () => {
    expect(sourceStatus({ ...base, tracked: false, receivedPaise: 0 })).toBe("untracked");
    expect(sourceStatus({ ...base, receivedPaise: 8_000_000 })).toBe("received");
    expect(sourceStatus({ ...base, receivedPaise: 7_200_000 })).toBe("received");
    expect(sourceStatus({ ...base, receivedPaise: 4_000_000 })).toBe("partial");
  });

  it("distinguishes missing from upcoming", () => {
    expect(sourceStatus({ ...base, receivedPaise: 0 })).toBe("missing");
    expect(sourceStatus({ ...base, expectedDay: 25, receivedPaise: 0 })).toBe("upcoming");
    expect(sourceStatus({ ...base, month: "2027-01", receivedPaise: 0 })).toBe("upcoming");
    expect(sourceStatus({ ...base, month: "2026-10", receivedPaise: 0 })).toBe("missing");
  });
});