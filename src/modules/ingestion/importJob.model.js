import mongoose from "mongoose";

const importJobSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    accountId: { type: mongoose.Schema.Types.ObjectId, ref: "BankAccount", required: true },
    fileName: { type: String, maxlength: 120 },
    status: { type: String, enum: ["PROCESSING", "COMPLETED"], default: "PROCESSING" },
    rows: { type: Number, default: 0 },
    imported: { type: Number, default: 0 },
    duplicates: { type: Number, default: 0 },
    invalidCount: { type: Number, default: 0 },
    invalidSamples: { type: [String], default: [] },
    transfersLinked: { type: Number, default: 0 },
    dateFrom: Date,
    dateTo: Date,
  },
  { timestamps: true }
);
importJobSchema.index({ userId: 1, createdAt: -1 });

export const ImportJob = mongoose.models.ImportJob || mongoose.model("ImportJob", importJobSchema);