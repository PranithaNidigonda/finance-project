import { Consent } from "./consent.model";
import { BankAccount } from "@/modules/accounts/account.model";
import { getAAProvider } from "@/integrations";
import { ApiError } from "@/lib/errors";
import { audit } from "@/modules/audit/service";

const REQUEST_VALID_HOURS = 24;

function addMonths(date, months) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}
const iso = (d) => (d ? new Date(d).toISOString() : null);

export function serializeConsent(doc) {
  const c = doc.toObject ? doc.toObject() : doc;
  const names = Object.fromEntries(getAAProvider().listBanks().map((b) => [b.id, b.name]));
  return {
    id: String(c._id),
    status: c.status,
    isDemo: c.isDemo,
    purpose: c.purpose,
    banks: c.bankIds.map((id) => ({ id, name: names[id] || id })),
    durationMonths: c.durationMonths,
    dataRangeMonths: c.dataRangeMonths,
    createdAt: iso(c.createdAt),
    requestExpiresAt: iso(c.requestExpiresAt),
    approvedAt: iso(c.approvedAt),
    expiresAt: iso(c.expiresAt),
    dataRangeFrom: iso(c.dataRangeFrom),
    dataRangeTo: iso(c.dataRangeTo),
    revokedAt: iso(c.revokedAt),
  };
}

/** Moves lapsed requests and consents to EXPIRED and disconnects their accounts. */
export async function expireStale(userId) {
  const now = new Date();
  await Consent.updateMany(
    { userId, status: "PENDING", requestExpiresAt: { $lt: now } },
    { $set: { status: "EXPIRED" } }
  );

  const lapsed = await Consent.find({ userId, status: "ACTIVE", expiresAt: { $lt: now } })
    .select("_id")
    .lean();
  if (lapsed.length) {
    const ids = lapsed.map((c) => c._id);
    await Consent.updateMany({ _id: { $in: ids } }, { $set: { status: "EXPIRED" } });
    await BankAccount.updateMany(
      { userId, consentId: { $in: ids }, status: "ACTIVE" },
      { $set: { status: "DISCONNECTED" } }
    );
    await audit("consent.expired", { userId, metadata: { count: ids.length } });
  }
}

/** Banks that already have an active account or a pending request. */
export async function getBlockedBankIds(userId, onlyAmong = null) {
  const bankFilter = onlyAmong ? { $in: onlyAmong } : { $exists: true };
  const linked = await BankAccount.find({ userId, status: "ACTIVE", bankId: bankFilter })
    .select("bankId")
    .lean();
  const pending = await Consent.find({
    userId,
    status: "PENDING",
    requestExpiresAt: { $gt: new Date() },
  })
    .select("bankIds")
    .lean();

  const blocked = new Set([...linked.map((a) => a.bankId), ...pending.flatMap((c) => c.bankIds)]);
  return onlyAmong ? onlyAmong.filter((id) => blocked.has(id)) : [...blocked];
}

export async function requestConsent(userId, input) {
  const provider = getAAProvider();
  await expireStale(userId);

  const clash = await getBlockedBankIds(userId, input.bankIds);
  if (clash.length) {
    const names = Object.fromEntries(provider.listBanks().map((b) => [b.id, b.name]));
    throw new ApiError(409, "Some banks are already linked or awaiting approval.", {
      bankIds: `Already linked or pending: ${clash.map((id) => names[id]).join(", ")}.`,
    });
  }

  return Consent.create({
    userId,
    provider: provider.id,
    isDemo: provider.isDemo,
    purpose: input.purpose,
    bankIds: input.bankIds,
    durationMonths: input.durationMonths,
    dataRangeMonths: input.dataRangeMonths,
    requestExpiresAt: new Date(Date.now() + REQUEST_VALID_HOURS * 3600_000),
  });
}

export async function approveConsent({ userId, consentId, holderName }) {
  const provider = getAAProvider();
  const now = new Date();

  const pending = await Consent.findOne({
    _id: consentId,
    userId,
    status: "PENDING",
    requestExpiresAt: { $gt: now },
  });
  if (!pending) throw new ApiError(409, "This request is no longer pending. Start a new one.");

  // The status filter makes this transition atomic: only one approval can win.
  const consent = await Consent.findOneAndUpdate(
    { _id: pending._id, userId, status: "PENDING" },
    {
      $set: {
        status: "ACTIVE",
        approvedAt: now,
        expiresAt: addMonths(now, pending.durationMonths),
        dataRangeFrom: addMonths(now, -pending.dataRangeMonths),
        dataRangeTo: now,
      },
    },
    { new: true }
  );
  if (!consent) throw new ApiError(409, "This request is no longer pending. Start a new one.");

  const names = Object.fromEntries(provider.listBanks().map((b) => [b.id, b.name]));
  const created = [];
  try {
    for (const bankId of consent.bankIds) {
      const fetched = await provider.fetchAccounts({ bankId });
      for (const acc of fetched) {
        created.push(
          await BankAccount.create({
            userId,
            consentId: consent._id,
            bankId,
            bankName: names[bankId] || bankId,
            accountType: acc.accountType,
            last4: acc.last4,
            holderName,
            balancePaise: acc.balancePaise,
            source: provider.isDemo ? "demo" : "aa",
            providerAccountRef: acc.providerAccountRef,
            lastSyncedAt: now,
          })
        );
      }
    }
  } catch (err) {
    // Roll back so a failure never leaves a half-approved consent.
    await BankAccount.deleteMany({ _id: { $in: created.map((a) => a._id) } });
    await Consent.updateOne(
      { _id: consent._id },
      {
        $set: { status: "PENDING" },
        $unset: { approvedAt: 1, expiresAt: 1, dataRangeFrom: 1, dataRangeTo: 1 },
      }
    );
    if (err.code === 11000) throw new ApiError(409, "One of these banks is already linked.");
    throw err;
  }

  return { consent, accounts: created };
}

export async function rejectConsent(userId, consentId) {
  const consent = await Consent.findOneAndUpdate(
    { _id: consentId, userId, status: "PENDING" },
    { $set: { status: "REJECTED" } },
    { new: true }
  );
  if (!consent) throw new ApiError(409, "This request is no longer pending.");
  return consent;
}

export async function revokeConsent(userId, consentId) {
  const consent = await Consent.findOneAndUpdate(
    { _id: consentId, userId, status: "ACTIVE" },
    { $set: { status: "REVOKED", revokedAt: new Date() } },
    { new: true }
  );
  if (!consent) throw new ApiError(409, "This consent isn't active.");

  await BankAccount.updateMany(
    { userId, consentId: consent._id, status: "ACTIVE" },
    { $set: { status: "DISCONNECTED" } }
  );
  return consent;
}

export async function listConsents(userId) {
  await expireStale(userId);
  const docs = await Consent.find({ userId }).sort({ createdAt: -1 }).limit(50).lean();
  return docs.map(serializeConsent);
}