import mongoose from "mongoose";

const ruleSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    merchantKey: { type: String, required: true, maxlength: 60 },
    merchantName: { type: String, maxlength: 60 },
    direction: { type: String, enum: ["DEBIT", "CREDIT"], required: true },
    categoryKey: { type: String, required: true, maxlength: 60 },
  },
  { timestamps: true }
);
ruleSchema.index({ userId: 1, merchantKey: 1, direction: 1 }, { unique: true });

export const CategoryRule = mongoose.models.CategoryRule || mongoose.model("CategoryRule", ruleSchema);