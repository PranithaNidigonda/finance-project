import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-fin_session" : "fin_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set in .env.local (at least 32 characters).");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken({ sid, userId }) {
  return new SignJWT({ sid })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getKey());
}

/** Returns { sid, userId } or null. Never throws for bad tokens. */
export async function verifySessionToken(token) {
  const key = getKey(); // outside try: a missing secret should fail loudly
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (!payload.sid || !payload.sub) return null;
    return { sid: payload.sid, userId: payload.sub };
  } catch {
    return null;
  }
}