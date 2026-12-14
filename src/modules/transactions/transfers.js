const DAY_MS = 86_400_000;

function push(map, key, value) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

/**
 * Pairs a DEBIT in one account with a CREDIT of the same amount in a different account
 * within `maxDays`. Only unambiguous matches are returned (exactly one candidate each way).
 * Input items need: _id, accountId, date (Date), amountPaise, direction.
 * Returns [[debitId, creditId], ...] as strings.
 */
export function findTransferPairs(txns, maxDays = 1) {
  const creditsByAmount = new Map();
  for (const t of txns) if (t.direction === "CREDIT") push(creditsByAmount, t.amountPaise, t);

  const candidatesForDebit = new Map();
  const candidatesForCredit = new Map();

  for (const d of txns) {
    if (d.direction !== "DEBIT") continue;
    for (const c of creditsByAmount.get(d.amountPaise) ?? []) {
      if (String(c.accountId) === String(d.accountId)) continue;
      if (Math.abs(c.date.getTime() - d.date.getTime()) > maxDays * DAY_MS) continue;
      push(candidatesForDebit, String(d._id), String(c._id));
      push(candidatesForCredit, String(c._id), String(d._id));
    }
  }

  const pairs = [];
  for (const [debitId, creditIds] of candidatesForDebit) {
    if (creditIds.length === 1 && candidatesForCredit.get(creditIds[0]).length === 1) {
      pairs.push([debitId, creditIds[0]]);
    }
  }
  return pairs;
}