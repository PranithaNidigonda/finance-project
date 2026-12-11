import mongoose from "mongoose";

const accountSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // Manual accounts have no consent, so this is required only for demo and aa.
    consentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Consent",
      index: true,
      required: function () {
        return this.source !== "manual";
      },
    },
    bankId: { type: String, required: true }, // "manual" for manual accounts
    bankName: { type: String, required: true, trim: true, maxlength: 80 },
    accountType: { type: String, enum: ["SAVINGS", "CURRENT"], default: "SAVINGS" },
    last4: { type: String, required: true, match: /^\d{4}$/ }, // never store the full number
    holderName: { type: String, required: true, trim: true, maxlength: 80 },
    balancePaise: {
      type: Number,
      required: true,
      validate: { validator: Number.isInteger, message: "balancePaise must be an integer" },
    },
    source: { type: String, enum: ["demo", "aa", "manual"], required: true },
    status: { type: String, enum: ["ACTIVE", "DISCONNECTED"], default: "ACTIVE" },
    providerAccountRef: String,
    lastSyncedAt: Date, // for manual accounts: when the balance was last entered
  },
  { timestamps: true }
);

// One active DEMO account per bank per user. Manual accounts are exempt because
// people often hold several accounts at the same bank. Phase 14 will add a rule for "aa".
accountSchema.index(
  { userId: 1, bankId: 1 },
  { unique: true, partialFilterExpression: { status: "ACTIVE", source: "demo" } }
);

export const BankAccount =
  mongoose.models.BankAccount || mongoose.model("BankAccount", accountSchema);