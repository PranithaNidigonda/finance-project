export const emptyBuckets = () => ({
  income: 0,
  expenses: 0,
  refunds: 0,
  invested: 0,
  otherOut: 0, // debits that are neither spending nor investing (e.g. transfers to untracked accounts)
  otherIn: 0, // credits that are neither income nor refunds
  unclassifiedIn: 0, // credits nobody has categorized yet
});

/**
 * Decides how one group of transactions is counted.
 * tx: { direction, category }.  kinds: { categoryKey: "expense" | "income" | "other" }.
 * Internal transfers must be filtered out BEFORE this is called.
 */
export function bucketOf({ direction, category }, kinds) {
  const cat = category || "uncategorized";
  const key = cat in kinds ? cat : "uncategorized"; // a deleted custom category counts as uncategorized

  if (direction === "DEBIT") {
    if (key === "investments") return "invested";
    if (key === "uncategorized") return "expenses";
    return kinds[key] === "other" ? "otherOut" : "expenses";
  }

  // CREDIT
  if (key === "refunds") return "refunds";
  if (key === "uncategorized") return "unclassifiedIn";
  if (kinds[key] === "income") return "income";
  if (kinds[key] === "expense") return "refunds"; // money back from a spending category
  return "otherIn";
}

/** rows: [{ month, direction, category, totalPaise }] -> { "2026-12": buckets } */
export function summarizeRows(rows, kinds) {
  const byMonth = {};
  for (const r of rows) {
    const buckets = (byMonth[r.month] ??= emptyBuckets());
    buckets[bucketOf(r, kinds)] += r.totalPaise;
  }
  return byMonth;
}

/** Adds the derived figures. All amounts stay in integer paise. */
export function finalizeMonth(buckets = emptyBuckets()) {
  const netSpending = buckets.expenses - buckets.refunds;
  const netSaved = buckets.income - netSpending;
  return {
    ...buckets,
    netSpending,
    netSaved,
    savingsRatePct: buckets.income > 0 ? Math.round((netSaved * 100) / buckets.income) : null,
  };
}

/** Per-category totals for one bucket ("expenses" or "income"), largest first. */
export function breakdownByCategory(rows, kinds, wantedBucket) {
  const totals = new Map();
  for (const r of rows) {
    if (bucketOf(r, kinds) !== wantedBucket) continue;
    const key = r.category || "uncategorized";
    const cur = totals.get(key) ?? { totalPaise: 0, count: 0 };
    cur.totalPaise += r.totalPaise;
    cur.count += r.count;
    totals.set(key, cur);
  }
  const totalPaise = [...totals.values()].reduce((sum, c) => sum + c.totalPaise, 0);
  const items = [...totals.entries()]
    .map(([key, v]) => ({
      key,
      totalPaise: v.totalPaise,
      count: v.count,
      sharePct: totalPaise > 0 ? Math.round((v.totalPaise * 100) / totalPaise) : 0,
    }))
    .sort((a, b) => b.totalPaise - a.totalPaise);
  return { totalPaise, items };
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

/**
 * Finds senders who pay you regularly: seen in at least `minMonths` different months,
 * with at least 60% of monthly totals within 25% of the typical amount.
 * txns: [{ merchantKey, merchant, date: Date, amountPaise }] (credits only).
 */
export function detectRecurringIncome(txns, { minMonths = 3 } = {}) {
  const groups = new Map();
  for (const t of txns) {
    if (!t.merchantKey) continue;
    const g = groups.get(t.merchantKey) ?? {
      key: t.merchantKey,
      name: t.merchant,
      months: new Map(),
      days: [],
      last: null,
    };
    const month = t.date.toISOString().slice(0, 7);
    g.months.set(month, (g.months.get(month) ?? 0) + t.amountPaise);
    g.days.push(t.date.getUTCDate());
    if (!g.last || t.date > g.last) g.last = t.date;
    groups.set(t.merchantKey, g);
  }

  const found = [];
  for (const g of groups.values()) {
    if (g.months.size < minMonths) continue;
    const totals = [...g.months.values()];
    const typical = median(totals);
    const stable = totals.filter((v) => Math.abs(v - typical) <= typical * 0.25).length;
    if (stable / totals.length < 0.6) continue;
    found.push({
      key: g.key,
      name: g.name ?? g.key,
      typicalPaise: typical,
      typicalDay: median(g.days),
      months: g.months.size,
      lastDate: g.last.toISOString().slice(0, 10),
    });
  }
  return found.sort((a, b) => b.typicalPaise - a.typicalPaise);
}

/** Did an expected income arrive? Only meaningful for sources linked to a merchant. */
export function sourceStatus({ expectedPaise, expectedDay, receivedPaise, tracked, month, currentMonth, todayDay }) {
  if (!tracked) return "untracked";
  if (receivedPaise >= expectedPaise * 0.9) return "received";
  if (receivedPaise > 0) return "partial";
  if (month > currentMonth) return "upcoming";
  if (month === currentMonth && (!expectedDay || todayDay <= expectedDay)) return "upcoming";
  return "missing";
}