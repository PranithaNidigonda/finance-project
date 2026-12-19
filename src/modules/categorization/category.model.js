import mongoose from "mongoose";

const categorySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    kind: { type: String, enum: ["expense", "income", "other"], required: true },
  },
  { timestamps: true }
);
// Names are unique per user, ignoring capitalisation.
categorySchema.index({ userId: 1, name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

export const Category = mongoose.models.Category || mongoose.model("Category", categorySchema);