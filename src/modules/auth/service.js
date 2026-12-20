import { Algorithm, hash, verify } from "@node-rs/argon2";
import { User } from "./user.model";
import { Session } from "./session.model";
import { ApiError } from "@/lib/errors";

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

// argon2id with OWASP-recommended minimum parameters.
const HASH_OPTIONS = {
  algorithm: Algorithm.Argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
};

// Used to keep response time similar when the email doesn't exist.
let dummyHashPromise;
function getDummyHash() {
  dummyHashPromise ||= hash("timing-equalizer-password", HASH_OPTIONS);
  return dummyHashPromise;
}

export function publicUser(user) {
  return { id: String(user._id), name: user.name, email: user.email };
}

export async function registerUser({ name, email, password }) {
  const taken = new ApiError(
    409,
    "We couldn't create an account with these details. If you already registered, log in instead."
  );

  if (await User.exists({ email })) throw taken;

  const passwordHash = await hash(password, HASH_OPTIONS);
  try {
    return await User.create({ name, email, passwordHash });
  } catch (err) {
    if (err.code === 11000) throw taken; // lost a race with another signup
    throw err;
  }
}

/**
 * Returns { ok: true, user } or { ok: false, reason, user? }.
 * reason: "unknown" | "locked" | "locked_now" | "bad_password"
 */
export async function authenticate({ email, password }) {
  const user = await User.findOne({ email }).select("+passwordHash");

  if (!user) {
    await verify(await getDummyHash(), password).catch(() => {});
    return { ok: false, reason: "unknown" };
  }

  if (user.lockUntil && user.lockUntil > new Date()) {
    return { ok: false, reason: "locked", user };
  }

  const valid = await verify(user.passwordHash, password).catch(() => false);

  if (!valid) {
    const updated = await User.findByIdAndUpdate(
      user._id,
      { $inc: { failedLoginCount: 1 } },
      { new: true }
    );
    if (updated.failedLoginCount >= MAX_FAILED_LOGINS) {
      await User.updateOne(
        { _id: user._id },
        { $set: { failedLoginCount: 0, lockUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } }
      );
      return { ok: false, reason: "locked_now", user };
    }
    return { ok: false, reason: "bad_password", user };
  }

  await User.updateOne(
    { _id: user._id },
    { $set: { failedLoginCount: 0, lastLoginAt: new Date() }, $unset: { lockUntil: 1 } }
  );
  return { ok: true, user };
}

/** Returns false if the current password is wrong. Logs out all OTHER sessions on success. */
export async function changePassword({ userId, currentPassword, newPassword, keepSessionId }) {
  const user = await User.findById(userId).select("+passwordHash");
  if (!user) throw new ApiError(404, "Account not found.");

  const valid = await verify(user.passwordHash, currentPassword).catch(() => false);
  if (!valid) return false;

  const passwordHash = await hash(newPassword, HASH_OPTIONS);
  await User.updateOne({ _id: userId }, { $set: { passwordHash, passwordChangedAt: new Date() } });
  await Session.deleteMany({ userId, _id: { $ne: keepSessionId } });
  return true;
}