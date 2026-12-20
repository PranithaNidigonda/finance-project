import { Transaction } from "@/modules/transactions/transaction.model";
import { Category } from "./category.model";
import { CategoryRule } from "./rule.model";
import { categorize, DEFAULT_CATEGORIES, DEFAULT_KEYS } from "./engine";
import { ApiError } from "@/lib/errors";

const MAX_CUSTOM = 30;
const CUSTOM_KEY = /^c_([0-9a-f]{24})$/;
const BATCH = 500;

/* ------------------------------ rules in use ------------------------------ */

export async function loadUserRules(userId) {
  const rules = await CategoryRule.find({ userId }).select("merchantKey direction categoryKey").lean();
  return new Map(rules.map((r) => [`${r.merchantKey}|${r.direction}`, r.categoryKey]));
}

/** Fields to store on a transaction. Omits merchant fields when no merchant was found. */
export function categorizeFields(tx, rules) {
  const r = categorize(tx, rules);
  const out = { category: r.category, categorySource: r.categorySource };
  if (r.merchant) {
    out.merchant = r.merchant;
    out.merchantKey = r.merchantKey;
  }
  return out;
}

/* ------------------------------ categories ------------------------------ */

export async function listCategories(userId) {
  const custom = await Category.find({ userId }).sort({ name: 1 }).lean();
  return [
    ...DEFAULT_CATEGORIES.map((c) => ({ ...c, custom: false })),
    ...custom.map((c) => ({ key: `c_${c._id}`, name: c.name, kind: c.kind, custom: true })),
  ];
}

export async function assertCategoryKey(userId, key) {
  if (DEFAULT_KEYS.has(key)) return;
  const match = CUSTOM_KEY.exec(key);
  if (match && (await Category.exists({ _id: match[1], userId }))) return;
  throw new ApiError(400, "Choose a valid category.", { category: "Choose a valid category." });
}

export async function createCustomCategory(userId, { name, kind }) {
  const exists = new ApiError(409, "A category with this name already exists.", {
    name: "A category with this name already exists.",
  });
  if ((await Category.countDocuments({ userId })) >= MAX_CUSTOM) {
    throw new ApiError(409, `You can create up to ${MAX_CUSTOM} custom categories.`);
  }
  if (DEFAULT_CATEGORIES.some((c) => c.name.toLowerCase() === name.toLowerCase())) throw exists;
  try {
    return await Category.create({ userId, name, kind });
  } catch (err) {
    if (err.code === 11000) throw exists;
    throw err;
  }
}

export async function deleteCustomCategory(userId, key) {
  const match = CUSTOM_KEY.exec(key);
  const category = match ? await Category.findOne({ _id: match[1], userId }).lean() : null;
  if (!category) throw new ApiError(404, "Category not found.");

  await Transaction.updateMany(
    { userId, category: key },
    { $set: { category: "uncategorized", categorySource: "none" } }
  );
  await CategoryRule.deleteMany({ userId, categoryKey: key });
  await Category.deleteOne({ _id: category._id, userId });
}

/* ------------------------------ user rules ------------------------------ */

export async function listRules(userId) {
  const rules = await CategoryRule.find({ userId }).sort({ createdAt: -1 }).lean();
  return rules.map((r) => ({
    id: String(r._id),
    merchantName: r.merchantName ?? r.merchantKey,
    direction: r.direction,
    categoryKey: r.categoryKey,
  }));
}

export async function deleteRule(userId, ruleId) {
  const res = await CategoryRule.deleteOne({ _id: ruleId, userId });
  if (!res.deletedCount) throw new ApiError(404, "Rule not found.");
}

/* ------------------------------ changing categories ------------------------------ */

export async function setTransactionCategory({ userId, transactionId, categoryKey, applyToSimilar }) {
  const tx = await Transaction.findOne({ _id: transactionId, userId })
    .select("direction merchant merchantKey")
    .lean();
  if (!tx) throw new ApiError(404, "Transaction not found.");

  await assertCategoryKey(userId, categoryKey);
  if (applyToSimilar && !tx.merchantKey) {
    throw new ApiError(400, "This transaction has no merchant to match similar ones on.");
  }

  await Transaction.updateOne(
    { _id: tx._id, userId },
    { $set: { category: categoryKey, categorySource: "manual" } }
  );

  let similarUpdated = 0;
  if (applyToSimilar) {
    await CategoryRule.updateOne(
      { userId, merchantKey: tx.merchantKey, direction: tx.direction },
      { $set: { categoryKey, merchantName: tx.merchant } },
      { upsert: true }
    );
    const res = await Transaction.updateMany(
      {
        userId,
        merchantKey: tx.merchantKey,
        direction: tx.direction,
        _id: { $ne: tx._id },
        categorySource: { $ne: "manual" }, // never override an explicit choice
      },
      { $set: { category: categoryKey, categorySource: "user_rule" } }
    );
    similarUpdated = res.modifiedCount;
  }
  return { similarUpdated };
}

/** Re-runs the rules on everything except transactions you categorized by hand. */
export async function recategorizeAll(userId) {
  const rules = await loadUserRules(userId);
  const cursor = Transaction.find({ userId, categorySource: { $ne: "manual" } })
    .select("narration direction")
    .lean()
    .cursor();

  let ops = [];
  let scanned = 0;
  const flush = async () => {
    if (ops.length) await Transaction.bulkWrite(ops, { ordered: false });
    ops = [];
  };

  for await (const t of cursor) {
    scanned++;
    const { merchant, merchantKey, ...core } = categorizeFields(t, rules);
    const update = { $set: { ...core, ...(merchant ? { merchant, merchantKey } : {}) } };
    if (!merchant) update.$unset = { merchant: 1, merchantKey: 1 };
    ops.push({
      updateOne: { filter: { _id: t._id, userId, categorySource: { $ne: "manual" } }, update },
    });
    if (ops.length >= BATCH) await flush();
  }
  await flush();
  return { scanned };
}

export async function getCategorizationStats(userId) {
  const [total, uncategorized] = await Promise.all([
    Transaction.countDocuments({ userId }),
    Transaction.countDocuments({ userId, category: { $in: ["uncategorized", null] } }),
  ]);
  return { total, uncategorized };
}