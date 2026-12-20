import mongoose from "mongoose";
import { Transaction } from "@/modules/transactions/transaction.model";
import { serializeTransaction } from "@/modules/transactions/service";
import { BankAccount } from "@/modules/accounts/account.model";
import { getAccountsOverview } from "@/modules/accounts/service";
import { listCategories } from "@/modules/categorization/service";
import { IncomeSource } from "./incomeSource.model";
import { MAX_INCOME_SOURCES } from "./constants";
import {
  summarizeRows,
  finalizeMonth,
  breakdownByCategory,
  detectRecurringIncome,
  sourceStatus,
} from "./calc";
import {
  addMonths,
  currentMonthKey,
  monthEndExclusive,
  monthStart,
  shortMonthLabel,
  todayIST,
} from "@/lib/dates";
import { ApiError } from "@/lib/errors";

const SERIES_MONTHS = 6;
const oid = (v) => new mongoose.Types.ObjectId(String(v));

async function loadCategoryMaps(userId) {
  const cats = await listCategories(userId);
  return {
    kinds: Object.fromEntries(cats.map((c) => [c.key, c.kind])),
    names: Object.fromEntries(cats.map((c) => [c.key, c.name])),
  };
}

/** Totals per month, direction and category. Internal transfers are always excluded. */
async function loadMonthlyRows(userId, fromMonth, toMonth) {
  const rows = await Transaction.aggregate([
    {
      $match: {
        userId: oid(userId),
        isInternalTransfer: { $ne: true },
        date: { $gte: monthStart(fromMonth), $lt: monthEndExclusive(toMonth) },
      },
    },
    {
      $group: {
        _id: {
          month: { $dateToString: { format: "%Y-%m", date: "$date" } },
          direction: "$direction",
          category: { $ifNull: ["$category", "uncategorized"] },
        },
        totalPaise: { $sum: "$amountPaise" },
        count: { $sum: 1 },
      },
    },
  ]);
  return rows.map((r) => ({
    month: r._id.month,
    direction: r._id.direction,
    category: r._id.category,
    totalPaise: r.totalPaise,
    count: r.count,
  }));
}

function buildSeries(rows, kinds, endMonth, count) {
  const byMonth = summarizeRows(rows, kinds);
  return Array.from({ length: count }, (_, i) => {
    const month = addMonths(endMonth, i - (count - 1));
    return { month, label: shortMonthLabel(month), ...finalizeMonth(byMonth[month]) };
  });
}

/* ------------------------------ dashboard ------------------------------ */

export async function getDashboardData(userId, month) {
  const { kinds, names } = await loadCategoryMaps(userId);
  const nameOf = (key) => names[key ?? "uncategorized"] ?? "Uncategorized";
  const fromMonth = addMonths(month, -(SERIES_MONTHS - 1));
  const monthFrom = monthStart(month);
  const monthTo = monthEndExclusive(month);

  // Debit categories that are not spending (transfers, custom "other"). Investments are "other" too.
  const notSpending = Object.entries(kinds)
    .filter(([key, kind]) => kind === "other" && key !== "uncategorized")
    .map(([key]) => key);

  const [rows, accountsOverview, accountDocs, recentDocs, merchantRows, uncategorizedCount, totalTxns, hasDemo] =
    await Promise.all([
      loadMonthlyRows(userId, fromMonth, month),
      getAccountsOverview(userId),
      BankAccount.find({ userId }).select("bankName last4").lean(),
      Transaction.find({ userId }).sort({ date: -1, _id: -1 }).limit(6).lean(),
      Transaction.aggregate([
        {
          $match: {
            userId: oid(userId),
            direction: "DEBIT",
            isInternalTransfer: { $ne: true },
            date: { $gte: monthFrom, $lt: monthTo },
            merchantKey: { $type: "string" },
            category: { $nin: notSpending },
          },
        },
        {
          $group: {
            _id: "$merchantKey",
            name: { $first: "$merchant" },
            totalPaise: { $sum: "$amountPaise" },
            count: { $sum: 1 },
          },
        },
        { $sort: { totalPaise: -1 } },
        { $limit: 5 },
      ]),
      Transaction.countDocuments({
        userId,
        isInternalTransfer: { $ne: true },
        date: { $gte: monthFrom, $lt: monthTo },
        category: { $in: ["uncategorized", null] },
      }),
      Transaction.countDocuments({ userId }),
      Transaction.exists({ userId, source: "demo" }),
    ]);

  const series = buildSeries(rows, kinds, month, SERIES_MONTHS);
  const spending = breakdownByCategory(
    rows.filter((r) => r.month === month),
    kinds,
    "expenses"
  );
  const labels = Object.fromEntries(accountDocs.map((a) => [String(a._id), `${a.bankName} ••${a.last4}`]));

  return {
    month,
    hasTransactions: totalTxns > 0,
    includesDemo: Boolean(hasDemo),
    series,
    current: series[SERIES_MONTHS - 1],
    previous: series[SERIES_MONTHS - 2],
    spending: { totalPaise: spending.totalPaise, items: spending.items.map((i) => ({ ...i, name: nameOf(i.key) })) },
    topMerchants: merchantRows.map((r) => ({
      key: r._id,
      name: r.name ?? r._id,
      totalPaise: r.totalPaise,
      count: r.count,
    })),
    uncategorizedCount,
    accounts: accountsOverview.accounts.filter((a) => a.status === "ACTIVE"),
    accountSummary: accountsOverview.summary,
    recent: recentDocs.map((t) => ({
      ...serializeTransaction(t, labels),
      categoryName: nameOf(t.category),
    })),
  };
}

/* ------------------------------ income page ------------------------------ */

export async function getIncomePageData(userId, month) {
  const { kinds, names } = await loadCategoryMaps(userId);
  const today = todayIST();
  const currentMonth = currentMonthKey();
  const fromMonth = addMonths(month, -(SERIES_MONTHS - 1));
  const monthFrom = monthStart(month);
  const monthTo = monthEndExclusive(month);

  // Credits that could be regular income: income categories (not refunds) or uncategorized.
  const incomeLike = Object.entries(kinds)
    .filter(([key, kind]) => (kind === "income" && key !== "refunds") || key === "uncategorized")
    .map(([key]) => key);

  const [rows, sourceDocs, creditDocs] = await Promise.all([
    loadMonthlyRows(userId, fromMonth, month),
    IncomeSource.find({ userId }).sort({ active: -1, createdAt: 1 }).lean(),
    Transaction.find({
      userId,
      direction: "CREDIT",
      isInternalTransfer: { $ne: true },
      date: { $gte: monthStart(addMonths(currentMonth, -11)), $lt: monthEndExclusive(currentMonth) },
      merchantKey: { $type: "string" },
      category: { $in: [...incomeLike, null] },
    })
      .select("merchantKey merchant date amountPaise")
      .limit(5000)
      .lean(),
  ]);

  const keys = sourceDocs.map((s) => s.matchKey).filter(Boolean);
  const receivedRows = keys.length
    ? await Transaction.aggregate([
        {
          $match: {
            userId: oid(userId),
            direction: "CREDIT",
            isInternalTransfer: { $ne: true },
            merchantKey: { $in: keys },
            date: { $gte: monthFrom, $lt: monthTo },
          },
        },
        { $group: { _id: "$merchantKey", totalPaise: { $sum: "$amountPaise" } } },
      ])
    : [];
  const received = Object.fromEntries(receivedRows.map((r) => [r._id, r.totalPaise]));

  const sources = sourceDocs.map((s) => {
    const tracked = Boolean(s.matchKey);
    const receivedPaise = tracked ? received[s.matchKey] ?? 0 : null;
    return {
      id: String(s._id),
      name: s.name,
      type: s.type,
      expectedPaise: s.expectedAmountPaise,
      expectedDay: s.expectedDay ?? null,
      matchKey: s.matchKey ?? null,
      matchName: s.matchName ?? null,
      active: s.active,
      receivedPaise,
      status: s.active
        ? sourceStatus({
            expectedPaise: s.expectedAmountPaise,
            expectedDay: s.expectedDay,
            receivedPaise: receivedPaise ?? 0,
            tracked,
            month,
            currentMonth,
            todayDay: today.day,
          })
        : "inactive",
    };
  });

  const known = new Set(keys);
  const detected = detectRecurringIncome(
    creditDocs.map((t) => ({
      merchantKey: t.merchantKey,
      merchant: t.merchant,
      date: t.date,
      amountPaise: t.amountPaise,
    }))
  ).filter((d) => !known.has(d.key));

  const merchantMap = new Map();
  for (const t of creditDocs) if (!merchantMap.has(t.merchantKey)) merchantMap.set(t.merchantKey, t.merchant ?? t.merchantKey);
  const merchantOptions = [...merchantMap]
    .map(([key, name]) => ({ key, name }))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 40);

  const series = buildSeries(rows, kinds, month, SERIES_MONTHS);
  const incomeBreakdown = breakdownByCategory(
    rows.filter((r) => r.month === month),
    kinds,
    "income"
  );

  return {
    month,
    series,
    current: series[SERIES_MONTHS - 1],
    incomeBreakdown: {
      totalPaise: incomeBreakdown.totalPaise,
      items: incomeBreakdown.items.map((i) => ({ ...i, name: names[i.key] ?? "Uncategorized" })),
    },
    expectedTotalPaise: sources.filter((s) => s.active).reduce((sum, s) => sum + s.expectedPaise, 0),
    activeSourceCount: sources.filter((s) => s.active).length,
    sources,
    detected,
    merchantOptions,
  };
}

/* ------------------------------ income sources ------------------------------ */

function serializeSource(s) {
  return {
    id: String(s._id),
    name: s.name,
    type: s.type,
    expectedPaise: s.expectedAmountPaise,
    expectedDay: s.expectedDay ?? null,
    matchKey: s.matchKey ?? null,
    active: s.active,
  };
}

const duplicateName = () =>
  new ApiError(409, "You already have an income source with this name.", {
    name: "You already have an income source with this name.",
  });

export async function createIncomeSource(userId, input) {
  if ((await IncomeSource.countDocuments({ userId })) >= MAX_INCOME_SOURCES) {
    throw new ApiError(409, `You can add up to ${MAX_INCOME_SOURCES} income sources.`);
  }
  try {
    const doc = await IncomeSource.create({
      userId,
      name: input.name,
      type: input.type,
      expectedAmountPaise: input.expectedAmount,
      expectedDay: input.expectedDay ?? undefined,
      matchKey: input.matchKey ?? undefined,
      matchName: input.matchKey ? input.matchName || input.matchKey : undefined,
      active: input.active,
    });
    return serializeSource(doc.toObject());
  } catch (err) {
    if (err.code === 11000) throw duplicateName();
    throw err;
  }
}

export async function updateIncomeSource(userId, sourceId, input) {
  const doc = await IncomeSource.findOne({ _id: sourceId, userId });
  if (!doc) throw new ApiError(404, "Income source not found.");

  doc.name = input.name;
  doc.type = input.type;
  doc.expectedAmountPaise = input.expectedAmount;
  doc.expectedDay = input.expectedDay ?? undefined; // undefined removes the field
  doc.matchKey = input.matchKey ?? undefined;
  doc.matchName = input.matchKey ? input.matchName || input.matchKey : undefined;
  doc.active = input.active;

  try {
    await doc.save();
  } catch (err) {
    if (err.code === 11000) throw duplicateName();
    throw err;
  }
  return serializeSource(doc.toObject());
}

export async function deleteIncomeSource(userId, sourceId) {
  const res = await IncomeSource.deleteOne({ _id: sourceId, userId });
  if (!res.deletedCount) throw new ApiError(404, "Income source not found.");
}