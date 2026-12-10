import mongoose from "mongoose";
import { ApiError } from "./errors";

const schema = new mongoose.Schema(
  { _id: String, count: { type: Number, default: 0 }, expiresAt: Date },
  { versionKey: false }
);
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // auto-cleanup

const RateLimit = mongoose.models.RateLimit || mongoose.model("RateLimit", schema);

export async function rateLimit({ key, limit, windowSeconds }) {
  const windowMs = windowSeconds * 1000;
  const bucket = Math.floor(Date.now() / windowMs);
  const id = `${key}:${bucket}`;
  const expiresAt = new Date((bucket + 1) * windowMs + 60_000);

  let doc;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      doc = await RateLimit.findOneAndUpdate(
        { _id: id },
        { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
        { upsert: true, new: true }
      );
      break;
    } catch (err) {
      // Two simultaneous first requests can collide on the upsert; retry once.
      if (err.code !== 11000 || attempt === 1) throw err;
    }
  }

  if (doc.count > limit) {
    throw new ApiError(429, "Too many attempts. Wait a few minutes and try again.");
  }
}