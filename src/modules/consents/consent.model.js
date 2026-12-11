import mongoose from "mongoose";

export const CONSENT_STATUSES = ["PENDING", "ACTIVE", "REJECTED", "REVOKED", "EXPIRED"];

const consentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    provider: { type: String, required: true },
    isDemo: { type: Boolean, required: true },
    status: { type: String, enum: CONSENT_STATUSES, default: "PENDING" },
    purpose: { type: String, required: true },
    fiTypes: { type: [String], default: ["DEPOSIT"] },
    bankIds: { type: [String], required: true },
    durationMonths: { type: Number, required: true },
    dataRangeMonths: { type: Number, required: true },
    requestExpiresAt: { type: Date, required: true }, // pending requests lapse after 24h
    approvedAt: Date,
    expiresAt: Date, // end of consent validity, set on approval
    dataRangeFrom: Date,
    dataRangeTo: Date,
    revokedAt: Date,
  },
  { timestamps: true }
);

consentSchema.index({ userId: 1, createdAt: -1 });
consentSchema.index({ userId: 1, status: 1 });

export const Consent = mongoose.models.Consent || mongoose.model("Consent", consentSchema);