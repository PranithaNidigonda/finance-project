import crypto from "crypto";
import { Transaction } from "./transaction.model";
import { serializeTransaction } from "./service";
import { ApiError } from "@/lib/errors";
import { assertCategoryKey, loadUserRules, categorizeFields } from "@/modules/categorization/service";

export async function createCashTransaction(userId, input) {
  const narration = input.description.replace(/\s+/g, " ");
  const tx = { narration, direction: input.direction };

  let fields;
  if (input.category) {
    await assertCategoryKey(userId, input.category);
    fields = { ...categorizeFields(tx, new Map()), category: input.category, categorySource: "manual" };
  } else {
    fields = categorizeFields(tx, await loadUserRules(userId));
  }

  const doc = await Transaction.create({
    userId,
    source: "cash",
    channel: "CASH",
    date: new Date(`${input.date}T00:00:00.000Z`),
    amountPaise: input.amount, // already converted to integer paise by the validator
    direction: input.direction,
    narration,
    dedupeHash: `cash-${crypto.randomUUID()}`,
    ...fields,
  });
  return serializeTransaction(doc.toObject());
}

export async function deleteCashTransaction(userId, transactionId) {
  const tx = await Transaction.findOne({ _id: transactionId, userId }).select("source").lean();
  if (!tx) throw new ApiError(404, "Transaction not found.");
  if (tx.source !== "cash") {
    throw new ApiError(409, "Only cash entries can be deleted here. Undo imported data from the import page.");
  }
  await Transaction.deleteOne({ _id: tx._id, userId });
}