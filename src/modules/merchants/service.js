import mongoose from "mongoose";
import { Transaction } from "@/modules/transactions/transaction.model";
import { listCategories } from "@/modules/categorization/service";

const pct = (part, whole) => (whole > 0 ? Math.round((part * 100) / whole) : 0);

/** Money out only, excluding transfers between your own accounts. */
export async function getSpendingAnalysis(userId, { from = null } = {}) {
  const match = {
    userId: new mongoose.Types.ObjectId(String(userId)),
    direction: "DEBIT",
    isInternalTransfer: { $ne: true },
  };
  if (from) match.date = { $gte: from };

  const [merchantRows, categoryRows, unidentifiedRows, cats] = await Promise.all([
    Transaction.aggregate([
      { $match: match },
      { $sort: { date: -1 } },
      {
        $group: {
          _id: { $ifNull: ["$merchantKey", "__none__"] },
          name: { $first: "$merchant" },
          category: { $first: "$category" },
          totalPaise: { $sum: "$amountPaise" },
          count: { $sum: 1 },
        },
      },
      { $sort: { totalPaise: -1 } },
      { $limit: 50 },
    ]),
    Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $ifNull: ["$category", "uncategorized"] },
          totalPaise: { $sum: "$amountPaise" },
          count: { $sum: 1 },
        },
      },
      { $sort: { totalPaise: -1 } },
    ]),
    Transaction.aggregate([
      { $match: { ...match, merchantKey: null } },
      { $group: { _id: null, totalPaise: { $sum: "$amountPaise" } } },
    ]),
    listCategories(userId),
  ]);

  const names = Object.fromEntries(cats.map((c) => [c.key, c.name]));
  const nameOf = (key) => names[key ?? "uncategorized"] ?? "Uncategorized";

  const totalPaise = categoryRows.reduce((sum, r) => sum + r.totalPaise, 0);
  const unidentifiedPaise = unidentifiedRows[0]?.totalPaise ?? 0;

  return {
    totalPaise,
    unidentifiedPaise,
    unidentifiedPct: pct(unidentifiedPaise, totalPaise),
    categories: categoryRows.map((r) => ({
      key: r._id,
      name: nameOf(r._id),
      totalPaise: r.totalPaise,
      count: r.count,
      sharePct: pct(r.totalPaise, totalPaise),
    })),
    merchants: merchantRows.map((r) => ({
      key: r._id,
      name: r._id === "__none__" ? "Unidentified merchants" : r.name ?? r._id,
      categoryName: r._id === "__none__" ? "Various" : nameOf(r.category),
      totalPaise: r.totalPaise,
      count: r.count,
      sharePct: pct(r.totalPaise, totalPaise),
    })),
  };
}