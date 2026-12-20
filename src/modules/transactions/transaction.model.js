import mongoose from "mongoose";

const isInt = { validator: Number.isInteger, message: "must be an integer (paise)" };

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // Cash entries aren't tied to a bank account.
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BankAccount",
      required: function () {
        return this.source !== "cash";
      },
    },
    date: { type: Date, required: true }, // calendar date at UTC midnight
    amountPaise: {
      type: Number,
      required: true,
      validate: [isInt, { validator: (v) => v > 0, message: "must be positive" }],
    },
    direction: { type: String, enum: ["DEBIT", "CREDIT"], required: true },
    narration: { type: String, required: true, maxlength: 300 },
    channel: {
      type: String,
      enum: ["UPI", "IMPS", "NEFT", "RTGS", "ATM", "CARD", "CHEQUE", "AUTOPAY", "CASH", "OTHER"],
      default: "OTHER",
    },
    reference: { type: String, maxlength: 60 },
    balanceAfterPaise: { type: Number, validate: isInt },
    source: { type: String, enum: ["csv", "demo", "cash"], required: true },
    importJobId: { type: mongoose.Schema.Types.ObjectId, ref: "ImportJob", default: null },
    dedupeHash: { type: String, required: true },
    isInternalTransfer: { type: Boolean, default: false },
    linkedTransactionId: { type: mongoose.Schema.Types.ObjectId, ref: "Transaction" },
    transferLocked: { type: Boolean, default: false },

    // Phase 4
    category: { type: String, default: "uncategorized", maxlength: 60 },
    categorySource: { type: String, enum: ["none", "rule", "user_rule", "manual"], default: "none" },
    merchant: { type: String, maxlength: 60 }, // display name, e.g. "Swiggy"
    merchantKey: { type: String, maxlength: 60 }, // normalized, e.g. "SWIGGY"
  },
  { timestamps: true }
);

transactionSchema.index({ userId: 1, date: -1, _id: -1 });
transactionSchema.index({ userId: 1, accountId: 1, dedupeHash: 1 }, { unique: true });
transactionSchema.index({ importJobId: 1 });
transactionSchema.index({ userId: 1, category: 1, date: -1 });
transactionSchema.index({ userId: 1, merchantKey: 1 });

export const Transaction =
  mongoose.models.Transaction || mongoose.model("Transaction", transactionSchema);