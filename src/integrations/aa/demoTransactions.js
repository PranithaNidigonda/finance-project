// Generates synthetic, repeatable transactions for DEMO accounts only.
// The same account and day always produce the same rows, so syncing twice never duplicates.

const DAY_MS = 86_400_000;

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MERCHANTS = [
  { label: "SWIGGY", vpa: "swiggy@icici", min: 150, max: 900 },
  { label: "ZOMATO", vpa: "zomato@hdfcbank", min: 150, max: 900 },
  { label: "AMAZON PAY", vpa: "amazonpay@apl", min: 200, max: 4000 },
  { label: "BIGBASKET", vpa: "bigbasket@axisbank", min: 400, max: 2500 },
  { label: "UBER INDIA", vpa: "uber@axisbank", min: 80, max: 600 },
  { label: "D MART", vpa: "dmart@icici", min: 300, max: 3000 },
  { label: "APOLLO PHARMACY", vpa: "apollo@hdfcbank", min: 100, max: 1500 },
  { label: "INDIAN OIL FUEL", vpa: "iocl@sbi", min: 500, max: 3000 },
  { label: "JIO PREPAID", vpa: "jio@icici", min: 239, max: 749 },
  { label: "NETFLIX", vpa: "netflix@axisbank", min: 199, max: 649 },
];
const FRIENDS = ["RAHUL S", "PRIYA M", "AMIT K", "SNEHA R"];

const ref12 = (rng) => String(Math.floor(rng() * 1e12)).padStart(12, "0");

/**
 * accounts: [{ id, last4 }] in a stable order. Returns { [accountId]: [{ date, direction, amountPaise, narration }] }.
 * With 2+ accounts, some days include a transfer from one account to the next.
 */
export function generateDemoTransactions({ accounts, fromMs, toMs }) {
  const out = Object.fromEntries(accounts.map((a) => [a.id, []]));

  for (let t = fromMs; t <= toMs; t += DAY_MS) {
    const date = new Date(t);
    const dayKey = date.toISOString().slice(0, 10);
    const dayOfMonth = date.getUTCDate();

    accounts.forEach((acc, i) => {
      const push = (direction, rupees, narration) =>
        out[acc.id].push({ date, direction, amountPaise: rupees * 100, narration });
      const rng = mulberry32(hashSeed(`${acc.id}:${dayKey}`));

      if (i === 0 && dayOfMonth === 1) {
        push("CREDIT", 60000 + Math.floor(rng() * 40) * 1000, "NEFT CR-ACME TECHNOLOGIES PVT LTD-SALARY");
      }
      if (i === 0 && dayOfMonth === 5) {
        push("DEBIT", 12000 + Math.floor(rng() * 6) * 1000, "UPI-RENT LANDLORD-landlord@oksbi-Rent");
      }

      const count = Math.floor(rng() * 3); // 0 to 2 purchases a day
      for (let k = 0; k < count; k++) {
        const m = MERCHANTS[Math.floor(rng() * MERCHANTS.length)];
        const rupees = m.min + Math.floor(rng() * (m.max - m.min + 1));
        push("DEBIT", rupees, `UPI-${m.label}-${m.vpa}-${ref12(rng)}-Payment`);
      }

      if (rng() < 0.08) {
        const friend = FRIENDS[Math.floor(rng() * FRIENDS.length)];
        push("CREDIT", 500 + Math.floor(rng() * 26) * 100, `UPI-${friend}-friend@okicici-${ref12(rng)}-Dinner split`);
      }
      if (rng() < 0.04) {
        push("DEBIT", 2000 + Math.floor(rng() * 9) * 1000, "ATM WDL-HYDERABAD KUKATPALLY");
      }

      if (accounts.length > 1) {
        const x = mulberry32(hashSeed(`${acc.id}:${dayKey}:xfer`));
        if (x() < 0.05) {
          const next = accounts[(i + 1) % accounts.length];
          const rupees = 5000 + Math.floor(x() * 16) * 1000;
          push("DEBIT", rupees, `IMPS-TRANSFER-TO A/C XX${next.last4}`);
          out[next.id].push({
            date,
            direction: "CREDIT",
            amountPaise: rupees * 100,
            narration: `IMPS-TRANSFER-FROM A/C XX${acc.last4}`,
          });
        }
      }
    });
  }
  return out;
}