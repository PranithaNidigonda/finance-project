import { cookies } from "next/headers";
import mongoose from "mongoose";
import { apiHandler, json } from "@/lib/api";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/jwt";
import { clearSessionCookie } from "@/lib/session";
import { Session } from "@/modules/auth/session.model";
import { audit } from "@/modules/audit/service";

export const POST = apiHandler(async (request) => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const claims = token ? await verifySessionToken(token) : null;

  if (claims && mongoose.isValidObjectId(claims.sid)) {
    await Session.deleteOne({ _id: claims.sid }); // real logout: server-side deletion
    await audit("auth.logout", { userId: claims.userId, request });
  }

  await clearSessionCookie();
  return json({ ok: true });
});