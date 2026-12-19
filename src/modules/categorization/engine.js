// Default categories. kind: "expense" | "income" | "other" (neutral money movement).
export const DEFAULT_CATEGORIES = [
  { key: "groceries", name: "Groceries", kind: "expense" },
  { key: "food_delivery", name: "Food Delivery", kind: "expense" },
  { key: "dining", name: "Dining & Cafes", kind: "expense" },
  { key: "transport", name: "Transport", kind: "expense" },
  { key: "fuel", name: "Fuel", kind: "expense" },
  { key: "shopping", name: "Shopping", kind: "expense" },
  { key: "bills_utilities", name: "Bills & Utilities", kind: "expense" },
  { key: "rent", name: "Rent", kind: "expense" },
  { key: "emi_loans", name: "EMI & Loans", kind: "expense" },
  { key: "entertainment", name: "Entertainment", kind: "expense" },
  { key: "subscriptions", name: "Subscriptions", kind: "expense" },
  { key: "health", name: "Health & Pharmacy", kind: "expense" },
  { key: "education", name: "Education", kind: "expense" },
  { key: "travel", name: "Travel", kind: "expense" },
  { key: "insurance", name: "Insurance", kind: "expense" },
  { key: "cash_withdrawal", name: "Cash Withdrawal", kind: "expense" },
  { key: "fees_charges", name: "Fees & Charges", kind: "expense" },
  { key: "salary", name: "Salary", kind: "income" },
  { key: "interest", name: "Interest", kind: "income" },
  { key: "refunds", name: "Refunds & Cashback", kind: "income" },
  { key: "other_income", name: "Other Income", kind: "income" },
  { key: "investments", name: "Investments", kind: "other" },
  { key: "transfers", name: "Transfers", kind: "other" },
  { key: "uncategorized", name: "Uncategorized", kind: "other" },
];

export const DEFAULT_KEYS = new Set(DEFAULT_CATEGORIES.map((c) => c.key));
const KIND = Object.fromEntries(DEFAULT_CATEGORIES.map((c) => [c.key, c.kind]));

/** "UPI-Swiggy@icici/Order" -> "UPI SWIGGY ICICI ORDER" */
export const normalizeText = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();

const m = (name, category, ...patterns) => ({ name, category, patterns });
const k = (category, direction, ...patterns) => ({ category, direction, patterns });

// A merchant that is recognized gets a clean display name as well as a category.
const MERCHANTS = [
  m("Swiggy Instamart", "groceries", "SWIGGY INSTAMART", "INSTAMART"),
  m("Swiggy", "food_delivery", "SWIGGY"),
  m("Zomato", "food_delivery", "ZOMATO"),
  m("Domino's", "dining", "DOMINOS", "DOMINO S"),
  m("McDonald's", "dining", "MCDONALDS", "MCDONALD S", "MCDONALD"),
  m("KFC", "dining", "KFC"),
  m("Pizza Hut", "dining", "PIZZA HUT"),
  m("Starbucks", "dining", "STARBUCKS"),
  m("Chai Point", "dining", "CHAI POINT"),
  m("Cafe Coffee Day", "dining", "CAFE COFFEE DAY"),
  m("Blinkit", "groceries", "BLINKIT"),
  m("Zepto", "groceries", "ZEPTO"),
  m("BigBasket", "groceries", "BIGBASKET", "BIG BASKET"),
  m("DMart", "groceries", "DMART", "D MART", "AVENUE SUPERMARTS"),
  m("Reliance Smart", "groceries", "RELIANCE SMART", "RELIANCE FRESH"),
  m("Amazon", "shopping", "AMAZON PAY", "AMAZON", "AMZN"),
  m("Flipkart", "shopping", "FLIPKART"),
  m("Myntra", "shopping", "MYNTRA"),
  m("Ajio", "shopping", "AJIO"),
  m("Meesho", "shopping", "MEESHO"),
  m("Nykaa", "shopping", "NYKAA"),
  m("Croma", "shopping", "CROMA"),
  m("Uber", "transport", "UBER"),
  m("Ola", "transport", "OLA CABS", "OLACABS", "ANI TECHNOLOGIES"),
  m("Rapido", "transport", "RAPIDO"),
  m("Hyderabad Metro", "transport", "HYDERABAD METRO", "HMRL"),
  m("FASTag", "transport", "FASTAG"),
  m("Indian Oil", "fuel", "INDIAN OIL", "INDIANOIL", "IOCL"),
  m("HPCL", "fuel", "HPCL", "HINDUSTAN PETROLEUM"),
  m("BPCL", "fuel", "BPCL", "BHARAT PETROLEUM"),
  m("Shell", "fuel", "SHELL"),
  m("IRCTC", "travel", "IRCTC"),
  m("MakeMyTrip", "travel", "MAKEMYTRIP", "MMT"),
  m("Goibibo", "travel", "GOIBIBO"),
  m("redBus", "travel", "REDBUS"),
  m("IndiGo", "travel", "INDIGO"),
  m("Netflix", "subscriptions", "NETFLIX"),
  m("Spotify", "subscriptions", "SPOTIFY"),
  m("Amazon Prime", "subscriptions", "PRIME VIDEO", "AMAZON PRIME"),
  m("Hotstar", "subscriptions", "DISNEY HOTSTAR", "HOTSTAR"),
  m("YouTube", "subscriptions", "YOUTUBE"),
  m("BookMyShow", "entertainment", "BOOKMYSHOW", "BOOK MY SHOW"),
  m("PVR INOX", "entertainment", "PVR", "INOX"),
  m("Jio", "bills_utilities", "RELIANCE JIO", "JIO"),
  m("Airtel", "bills_utilities", "AIRTEL"),
  m("Vodafone Idea", "bills_utilities", "VODAFONE IDEA", "VODAFONE"),
  m("BSNL", "bills_utilities", "BSNL"),
  m("ACT Fibernet", "bills_utilities", "ACT FIBERNET", "ACT BROADBAND"),
  m("TSSPDCL", "bills_utilities", "TSSPDCL"),
  m("BESCOM", "bills_utilities", "BESCOM"),
  m("Apollo Pharmacy", "health", "APOLLO PHARMACY", "APOLLO"),
  m("PharmEasy", "health", "PHARMEASY"),
  m("Tata 1mg", "health", "TATA 1MG", "1MG"),
  m("Netmeds", "health", "NETMEDS"),
  m("MedPlus", "health", "MEDPLUS"),
  m("Udemy", "education", "UDEMY"),
  m("Coursera", "education", "COURSERA"),
  m("BYJU'S", "education", "BYJUS", "BYJU S", "BYJU"),
  m("LIC", "insurance", "LIC OF INDIA", "LIC"),
  m("HDFC Life", "insurance", "HDFC LIFE"),
  m("Star Health", "insurance", "STAR HEALTH"),
  m("Zerodha", "investments", "ZERODHA"),
  m("Groww", "investments", "GROWW"),
  m("Upstox", "investments", "UPSTOX"),
  m("Bajaj Finance", "emi_loans", "BAJAJ FINANCE", "BAJAJ FINSERV"),
];

// Generic words. direction (or null) restricts which side of a transaction they apply to.
const KEYWORDS = [
  k("salary", "CREDIT", "SALARY", "PAYROLL", "SAL CR", "WAGES"),
  k("interest", "CREDIT", "INT PD", "INTEREST", "INT CR"),
  k("refunds", "CREDIT", "REFUND", "REVERSAL", "CASHBACK"),
  k("rent", "DEBIT", "RENT", "LANDLORD"),
  k("emi_loans", "DEBIT", "EMI", "LOAN", "CREDIT CARD", "CC PAYMENT"),
  k("cash_withdrawal", "DEBIT", "ATM WDL", "ATM", "NWD", "CASH WDL", "CASH WITHDRAWAL"),
  k("fees_charges", "DEBIT", "SERVICE CHARGE", "ANNUAL FEE", "SMS CHARGES", "CHARGES", "PENALTY", "GST"),
  k("transfers", null, "SELF TRANSFER", "OWN ACCOUNT", "TRANSFER TO A C", "TRANSFER FROM A C"),
  k("bills_utilities", null, "ELECTRICITY", "BROADBAND", "RECHARGE", "BBPS"),
  k("health", null, "PHARMACY", "HOSPITAL", "CLINIC", "DIAGNOSTIC", "PATHOLOGY", "DENTAL"),
  k("education", null, "SCHOOL FEE", "COLLEGE", "TUITION", "UNIVERSITY"),
  k("insurance", null, "INSURANCE"),
  k("investments", null, "MUTUAL FUND", "SIP", "NPS", "PPF", "DEMAT"),
  k("dining", null, "RESTAURANT", "CAFE", "COFFEE", "BAKERY", "BIRYANI"),
  k("groceries", null, "SUPERMARKET", "KIRANA", "GROCERY", "GROCERIES"),
  k("fuel", null, "PETROL", "DIESEL", "FUEL"),
  k("entertainment", null, "CINEMA", "MOVIE"),
];

// Longest pattern wins, so "SWIGGY INSTAMART" beats "SWIGGY". Merchants win ties (they come first).
const RULES = [
  ...MERCHANTS.flatMap((x) =>
    x.patterns.map((p) => ({ pattern: normalizeText(p), category: x.category, merchant: x.name }))
  ),
  ...KEYWORDS.flatMap((x) =>
    x.patterns.map((p) => ({ pattern: normalizeText(p), category: x.category, direction: x.direction ?? undefined }))
  ),
].sort((a, b) => b.pattern.length - a.pattern.length);

function matchRule(padded, direction) {
  for (const r of RULES) {
    if (r.direction && r.direction !== direction) continue;
    if (padded.includes(` ${r.pattern} `)) return r; // whole-word match
  }
  return null;
}

// Words that mean "this segment is bank jargon, not a merchant name".
const STOP = new Set([
  "UPI", "IMPS", "NEFT", "RTGS", "ACH", "ECS", "NACH", "POS", "ECOM", "ATM", "CR", "DR",
  "TRANSFER", "PAYMENT", "TO", "FROM", "SELF", "WDL", "CASH", "REF", "TXN", "CHQ", "CHEQUE",
  "DEP", "DEPOSIT", "INT", "PD", "SMS", "CHRG", "CHARGES", "GST",
]);
const SEGMENT = /^[A-Za-z][A-Za-z .&'()]{2,39}$/;

const titleCase = (s) => s.toLowerCase().replace(/(^|[\s(])[a-z]/g, (c) => c.toUpperCase());

/** Best-effort merchant name from a narration. Returns null when nothing clean is found. */
function extractMerchantName(narration) {
  if (/\b(ATM|NWD)\b/i.test(narration)) return null;
  const isUpi = /^\s*UPI\b/i.test(narration);
  const parts = narration.split(isUpi ? /[-\/]/ : /-/);

  for (const raw of parts) {
    const part = raw.trim().replace(/\s+/g, " ");
    if (!SEGMENT.test(part)) continue; // skips VPAs (@), reference numbers, anything with digits
    if (normalizeText(part).split(" ").some((t) => STOP.has(t))) continue;
    return titleCase(part).slice(0, 40);
  }
  return null;
}

const kindOf = (key) => KIND[key] ?? "other";

/**
 * tx: { narration, direction }.  userRules: Map("MERCHANTKEY|DIRECTION" -> categoryKey).
 * Returns { category, categorySource, merchant, merchantKey }.
 */
export function categorize({ narration, direction }, userRules) {
  const hit = matchRule(` ${normalizeText(narration)} `, direction);
  const merchant = hit?.merchant ?? extractMerchantName(narration);
  const merchantKey = merchant ? normalizeText(merchant) : null;

  if (merchantKey && userRules) {
    const chosen = userRules.get(`${merchantKey}|${direction}`);
    if (chosen) return { category: chosen, categorySource: "user_rule", merchant, merchantKey };
  }

  if (hit) {
    let category = hit.category;
    // Money coming back from a spending merchant is a refund, not spending.
    if (direction === "CREDIT" && kindOf(category) === "expense") category = "refunds";
    return { category, categorySource: "rule", merchant, merchantKey };
  }

  return { category: "uncategorized", categorySource: "none", merchant, merchantKey };
}