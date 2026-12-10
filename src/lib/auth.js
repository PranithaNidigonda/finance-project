
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import mongoose from "mongoose";
import { connectDB } from "./db";
import { ApiError } from "./errors";
import { SESSION_COOKIE, verifySessionToken } from "./jwt";
import { Session } from "@/modules/auth/session.model";
import { User } from "@/modules/auth/user.model";

/** Returns { user, session } or null. Checks signature AND the database. */
export async function getCurrentSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const claims = await verifySessionToken(token);
  if (!claims || !mongoose.isValidObjectId(claims.sid)) return null;

  await connectDB();
  const session = await Session.findById(claims.sid).lean();
  if (!session || session.expiresAt < new Date() || String(session.userId) !== claims.userId) {
    return null;
  }

  const user = await User.findById(session.userId).lean(); // passwordHash is excluded
  if (!user) return null;

  return { user, session };
}

export async function getCurrentUser() {
  return (await getCurrentSession())?.user ?? null;
}

/** For API route handlers. The returned user._id is the ONLY userId to trust. */
export async function requireUser() {
  const result = await getCurrentSession();
  if (!result) throw new ApiError(401, "Log in to continue.");
  return result;
}

/** For server-rendered pages. */
export async function requireUserPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
