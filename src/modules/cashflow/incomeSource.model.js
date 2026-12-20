import mongoose from "mongoose";
import { INCOME_TYPES } from "./constants";

const isInt = { validator: Number.isInteger, message: "must be an integer" };

const incomeSourceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    type: { type: String, enum: INCOME_TYPES.map((t) => t.id), required: true },
    expectedAmountPaise: {
      type: Number,
      required: true,
      validate: [isInt, { validator: (v) => v > 0, message: "must be positive" }],
    },
    expectedDay: { type: Number, min: 1, max: 31, validate: isInt },
    // When set, received income is measured from credits whose merchantKey matches.
    matchKey: { type: String, maxlength: 60 },
    matchName: { type: String, maxlength: 60 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);
incomeSourceSchema.index({ userId: 1, name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

export const IncomeSource =
  mongoose.models.IncomeSource || mongoose.model("IncomeSource", incomeSourceSchema);