
import { cookies } from "next/headers";
import { Session } from "@/modules/auth/session.model";
import { signSessionToken, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "./jwt";
import { getClientIp, getUserAgent } from "./request";

const cookieOptions = {
  httpOnly: true, // JavaScript in the page can't read it (blocks XSS theft)
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

/** Always creates a NEW session (prevents session fixation). */
export async function createSession(userId, request) {
  const session = await Session.create({
    userId,
    expiresAt: new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000),
    ip: getClientIp(request),
    userAgent: getUserAgent(request),
  });

  const token = await signSessionToken({
    sid: String(session._id),
    userId: String(userId),
  });

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_MAX_AGE_SECONDS });
  return session;
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}
