import crypto from "crypto";

export function normalizeNarration(s) {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Adds a stable fingerprint to each transaction.
 * Identical rows in the same batch get an occurrence number (1, 2, 3...), so two real
 * same-day purchases are both kept, while re-importing the same data matches exactly.
 */
export function assignDedupeHashes(transactions) {
  const seen = new Map();
  return transactions.map((t) => {
    const base = [
      t.date.toISOString().slice(0, 10),
      t.direction,
      t.amountPaise,
      normalizeNarration(t.narration),
    ].join("|");
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    const dedupeHash = crypto.createHash("sha256").update(`${base}|${n}`).digest("hex").slice(0, 40);
    return { ...t, dedupeHash };
  });
}