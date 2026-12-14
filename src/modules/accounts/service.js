import { BankAccount } from "./account.model";
import { Consent } from "@/modules/consents/consent.model";
import { expireStale } from "@/modules/consents/service";
import { sumPaise } from "@/lib/money";
import { ApiError } from "@/lib/errors";
import { purgeAccountData } from "@/modules/transactions/service";

const iso = (d) => (d ? new Date(d).toISOString() : null);

export function serializeAccount(a) {
  return {
    id: String(a._id),
    consentId: a.consentId ? String(a.consentId) : null,
    bankId: a.bankId,
    bankName: a.bankName,
    accountType: a.accountType,
    last4: a.last4,
    holderName: a.holderName,
    balancePaise: a.balancePaise,
    source: a.source,
    status: a.status,
    lastSyncedAt: iso(a.lastSyncedAt),
  };
}

export async function getAccountsOverview(userId) {
  await expireStale(userId);

  const docs = await BankAccount.find({ userId }).sort({ status: 1, createdAt: -1 }).lean();
  const accounts = docs.map(serializeAccount);
  const active = accounts.filter((a) => a.status === "ACTIVE");

  const [activeConsents, pendingConsents] = await Promise.all([
    Consent.countDocuments({ userId, status: "ACTIVE" }),
    Consent.countDocuments({ userId, status: "PENDING", requestExpiresAt: { $gt: new Date() } }),
  ]);

  return {
    accounts,
    summary: {
      totalBalancePaise: sumPaise(active.map((a) => a.balancePaise)),
      activeAccounts: active.length,
      activeConsents,
      pendingConsents,
      hasDemo: active.some((a) => a.source === "demo"),
      hasManual: active.some((a) => a.source === "manual"),
    },
  };
}

/** Same bank (any capitalisation) + same last 4 digits = probably a duplicate. */
async function assertNotDuplicate(userId, { bankName, last4 }, ignoreId = null) {
  const filter = { userId, source: "manual", status: "ACTIVE", bankName, last4 };
  if (ignoreId) filter._id = { $ne: ignoreId };

  const dupe = await BankAccount.findOne(filter)
    .collation({ locale: "en", strength: 2 }) // case-insensitive match
    .select("_id")
    .lean();

  if (dupe) {
    throw new ApiError(409, "You already added this account.", {
      last4: "An account at this bank with these last 4 digits already exists.",
    });
  }
}

export async function createManualAccount(userId, input) {
  await assertNotDuplicate(userId, input);
  return BankAccount.create({
    userId,
    source: "manual",
    bankId: "manual",
    bankName: input.bankName,
    accountType: input.accountType,
    last4: input.last4,
    holderName: input.holderName,
    balancePaise: input.balance,
    lastSyncedAt: new Date(),
  });
}

export async function updateManualAccount(userId, accountId, input) {
  const account = await BankAccount.findOne({ _id: accountId, userId });
  if (!account) throw new ApiError(404, "Account not found.");
  if (account.source !== "manual") {
    throw new ApiError(409, "Connected accounts update automatically and can't be edited.");
  }
  await assertNotDuplicate(userId, input, account._id);

  account.bankName = input.bankName;
  account.accountType = input.accountType;
  account.last4 = input.last4;
  account.holderName = input.holderName;
  account.balancePaise = input.balance;
  account.lastSyncedAt = new Date();
  await account.save();
  return account;
}

/** Manual accounts can be removed any time. Connected ones only after the consent is revoked. */
export async function removeAccount(userId, accountId) {
  const account = await BankAccount.findOne({ _id: accountId, userId });
  if (!account) throw new ApiError(404, "Account not found.");
  if (account.status === "ACTIVE" && account.source !== "manual") {
    throw new ApiError(409, "Revoke the consent for this account before removing it.");
  }
  await purgeAccountData(userId, account._id);
  await account.deleteOne();
}