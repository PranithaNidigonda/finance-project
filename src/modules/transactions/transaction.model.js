import mongoose from "mongoose";

const isInt = { validator: Number.isInteger, message: "must be an integer (paise)" };

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    accountId: { type: mongoose.Schema.Types.ObjectId, ref: "BankAccount", required: true },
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
      enum: ["UPI", "IMPS", "NEFT", "RTGS", "ATM", "CARD", "CHEQUE", "AUTOPAY", "OTHER"],
      default: "OTHER",
    },
    reference: { type: String, maxlength: 60 },
    balanceAfterPaise: { type: Number, validate: isInt },
    source: { type: String, enum: ["csv", "demo"], required: true },
    importJobId: { type: mongoose.Schema.Types.ObjectId, ref: "ImportJob", default: null },
    dedupeHash: { type: String, required: true },
    isInternalTransfer: { type: Boolean, default: false },
    linkedTransactionId: { type: mongoose.Schema.Types.ObjectId, ref: "Transaction" },
    transferLocked: { type: Boolean, default: false }, // set when the user unlinks, so we never re-link
  },
  { timestamps: true }
);

transactionSchema.index({ userId: 1, date: -1, _id: -1 });
transactionSchema.index({ userId: 1, accountId: 1, dedupeHash: 1 }, { unique: true });
transactionSchema.index({ importJobId: 1 });

export const Transaction =
  mongoose.models.Transaction || mongoose.model("Transaction", transactionSchema);