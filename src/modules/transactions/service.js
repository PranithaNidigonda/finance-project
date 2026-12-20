import mongoose from "mongoose";
import { loadUserRules, categorizeFields } from "@/modules/categorization/service";
import { Transaction } from "./transaction.model";
import { BankAccount } from "@/modules/accounts/account.model";
import { ImportJob } from "@/modules/ingestion/importJob.model";
import { assignDedupeHashes } from "./dedupe";
import { findTransferPairs } from "./transfers";
import { ApiError } from "@/lib/errors";

const DAY_MS = 86_400_000;
const oid = (v) => new mongoose.Types.ObjectId(String(v));
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function serializeTransaction(t, labels = {}) {
  return {
    id: String(t._id),
    accountId: t.accountId ? String(t.accountId) : null,
    accountLabel: t.accountId ? labels[String(t.accountId)] ?? "Removed account" : "Cash",
    date: t.date.toISOString().slice(0, 10),
    amountPaise: t.amountPaise,
    direction: t.direction,
    narration: t.narration,
    channel: t.channel,
    reference: t.reference ?? null,
    balanceAfterPaise: t.balanceAfterPaise ?? null,
    source: t.source,
    isInternalTransfer: Boolean(t.isInternalTransfer),
    category: t.category ?? "uncategorized",
    categorySource: t.categorySource ?? "none",
    merchant: t.merchant ?? null,
  };
}

export async function getAccountOptions(userId) {
  const accounts = await BankAccount.find({ userId }).sort({ createdAt: 1 }).lean();
  return accounts.map((a) => ({
    id: String(a._id),
    label: `${a.bankName} ••${a.last4}`,
    source: a.source,
    status: a.status,
  }));
}

/**
 * Saves transactions for one account, skipping any already stored.
 * `transactions` need: date (Date), direction, amountPaise, narration, channel, reference?, balanceAfterPaise?
 */
export async function insertNewTransactions({ userId, accountId, source, importJobId = null, transactions }) {
  if (transactions.length === 0) {
    return { total: 0, inserted: 0, duplicates: 0, minDate: null, maxDate: null };
  }

  const hashed = assignDedupeHashes(transactions);
  const hashes = hashed.map((t) => t.dedupeHash);

  const existing = new Set(
    (
      await Transaction.find({ userId, accountId, dedupeHash: { $in: hashes } })
        .select("dedupeHash")
        .lean()
    ).map((d) => d.dedupeHash)
  );
  const rules = await loadUserRules(userId);
  const fresh = hashed
    .filter((t) => !existing.has(t.dedupeHash))
    .map((t) => ({ ...t, ...categorizeFields(t, rules) }));

  let inserted = 0;
  if (fresh.length) {
    try {
      const docs = await Transaction.insertMany(
        fresh.map((t) => ({ ...t, userId, accountId, source, importJobId })),
        { ordered: false }
      );
      inserted = docs.length;
    } catch (err) {
      // Two simultaneous imports can collide on the unique index. Anything else is a real error.
      const dupOnly =
        err?.code === 11000 ||
        (Array.isArray(err?.writeErrors) &&
          err.writeErrors.length > 0 &&
          err.writeErrors.every((e) => (e.code ?? e.err?.code) === 11000));
      if (!dupOnly) throw err;
      inserted = await Transaction.countDocuments({
        userId,
        accountId,
        dedupeHash: { $in: fresh.map((t) => t.dedupeHash) },
      });
    }
  }

  const times = transactions.map((t) => t.date.getTime());
  return {
    total: transactions.length,
    inserted,
    duplicates: transactions.length - inserted,
    minDate: new Date(Math.min(...times)),
    maxDate: new Date(Math.max(...times)),
  };
}

/** Links unambiguous debit/credit pairs across the user's accounts. Returns the pair count. */
export async function detectInternalTransfers(userId, minDate, maxDate) {
  const txns = await Transaction.find({
    userId,
    source: { $ne: "cash" },
    isInternalTransfer: { $ne: true },
    transferLocked: { $ne: true },
    date: { $gte: new Date(minDate.getTime() - 2 * DAY_MS), $lte: new Date(maxDate.getTime() + 2 * DAY_MS) },
  })
    .select("accountId date amountPaise direction")
    .lean();

  const pairs = findTransferPairs(txns);
  if (pairs.length === 0) return 0;

  const ops = pairs.flatMap(([debitId, creditId]) => [
    {
      updateOne: {
        filter: { _id: debitId, userId, isInternalTransfer: { $ne: true } },
        update: { $set: { isInternalTransfer: true, linkedTransactionId: creditId } },
      },
    },
    {
      updateOne: {
        filter: { _id: creditId, userId, isInternalTransfer: { $ne: true } },
        update: { $set: { isInternalTransfer: true, linkedTransactionId: debitId } },
      },
    },
  ]);
  await Transaction.bulkWrite(ops, { ordered: false });
  return pairs.length;
}

export async function unlinkTransfer(userId, transactionId) {
  const tx = await Transaction.findOne({ _id: transactionId, userId, isInternalTransfer: true })
    .select("linkedTransactionId")
    .lean();
  if (!tx) throw new ApiError(404, "Transfer not found.");

  const ids = [tx._id, tx.linkedTransactionId].filter(Boolean);
  await Transaction.updateMany(
    { userId, _id: { $in: ids } },
    { $set: { isInternalTransfer: false, transferLocked: true }, $unset: { linkedTransactionId: 1 } }
  );
}

/** When transactions are deleted, free their transfer partners in other accounts/imports. */
export async function releasePartners(userId, ids) {
  if (!ids.length) return;
  await Transaction.updateMany(
    { userId, linkedTransactionId: { $in: ids }, _id: { $nin: ids } },
    { $set: { isInternalTransfer: false }, $unset: { linkedTransactionId: 1 } }
  );
}

/** Called when an account is removed. */
export async function purgeAccountData(userId, accountId) {
  const ids = await Transaction.distinct("_id", { userId, accountId });
  await releasePartners(userId, ids);
  await Transaction.deleteMany({ userId, accountId });
  await ImportJob.deleteMany({ userId, accountId });
}

export async function listTransactions(userId, q) {
  const uid = oid(userId);
  const filter = { userId: uid };

  if (q.accountId) filter.accountId = oid(q.accountId);
  if (q.direction) filter.direction = q.direction;
  if (q.source) filter.source = q.source;
    if (q.category === "uncategorized") filter.category = { $in: ["uncategorized", null] };
  else if (q.category) filter.category = q.category;
  if (q.transfers === "exclude") filter.isInternalTransfer = { $ne: true };
  if (q.transfers === "only") filter.isInternalTransfer = true;
  if (q.q) filter.narration = { $regex: escapeRegex(q.q), $options: "i" };

  if (q.from || q.to) {
    filter.date = {};
    if (q.from) filter.date.$gte = new Date(`${q.from}T00:00:00.000Z`);
    if (q.to) filter.date.$lte = new Date(`${q.to}T00:00:00.000Z`);
  }
  if (q.minAmount != null || q.maxAmount != null) {
    filter.amountPaise = {};
    if (q.minAmount != null) filter.amountPaise.$gte = Math.round(q.minAmount * 100);
    if (q.maxAmount != null) filter.amountPaise.$lte = Math.round(q.maxAmount * 100);
  }

  const [items, total, accounts] = await Promise.all([
    Transaction.find(filter)
      .sort({ date: -1, _id: -1 })
      .skip((q.page - 1) * q.pageSize)
      .limit(q.pageSize)
      .lean(),
    Transaction.countDocuments(filter),
    BankAccount.find({ userId: uid }).select("bankName last4").lean(),
  ]);

  const labels = Object.fromEntries(accounts.map((a) => [String(a._id), `${a.bankName} ••${a.last4}`]));

  // Totals always exclude internal transfers (money moved between your own accounts).
  let totals = null;
  if (q.transfers !== "only") {
    const rows = await Transaction.aggregate([
      { $match: { ...filter, isInternalTransfer: { $ne: true } } },
      { $group: { _id: "$direction", total: { $sum: "$amountPaise" } } },
    ]);
    const by = Object.fromEntries(rows.map((r) => [r._id, r.total]));
    totals = { creditPaise: by.CREDIT ?? 0, debitPaise: by.DEBIT ?? 0 };
  }

  return {
    items: items.map((t) => serializeTransaction(t, labels)),
    total,
    page: q.page,
    pageSize: q.pageSize,
    totals,
  };
}