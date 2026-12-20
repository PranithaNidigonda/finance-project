const TZ = "Asia/Kolkata";

/** Today's calendar date in India: { year, month (1-12), day }. */
export function todayIST(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

export const monthKey = (year, month) => `${year}-${String(month).padStart(2, "0")}`;

export function currentMonthKey(now = new Date()) {
  const t = todayIST(now);
  return monthKey(t.year, t.month);
}

/** "2026-12" -> { year: 2026, month: 12 }, or null if invalid. */
export function parseMonthKey(key) {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(typeof key === "string" ? key : "");
  return m ? { year: Number(m[1]), month: Number(m[2]) } : null;
}

export function addMonths(key, delta) {
  const { year, month } = parseMonthKey(key);
  const index = year * 12 + (month - 1) + delta;
  return monthKey(Math.floor(index / 12), (index % 12) + 1);
}

/** First moment of the month, as UTC midnight (transaction dates are stored that way). */
export function monthStart(key) {
  const { year, month } = parseMonthKey(key);
  return new Date(Date.UTC(year, month - 1, 1));
}

/** First moment of the NEXT month, for use as an exclusive upper bound. */
export const monthEndExclusive = (key) => monthStart(addMonths(key, 1));

/** Accepts a ?month= value. Falls back to the current month if invalid or in the future. */
export function resolveMonth(param, now = new Date()) {
  const current = currentMonthKey(now);
  return parseMonthKey(param) && param >= "2000-01" && param <= current ? param : current;
}

export function monthLabel(key) {
  const { year, month } = parseMonthKey(key);
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 1))
  );
}

export function shortMonthLabel(key) {
  const { year, month } = parseMonthKey(key);
  return new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 1))
  );
}