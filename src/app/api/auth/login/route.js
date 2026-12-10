import { apiHandler, json, readJson } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { getClientIp } from "@/lib/request";
import { rateLimit } from "@/lib/rateLimit";
import { createSession } from "@/lib/session";
import { loginSchema } from "@/modules/auth/validators";
import { authenticate, publicUser } from "@/modules/auth/service";
import { audit } from "@/modules/audit/service";

// One message for every failure, so attackers can't tell which emails exist.
const INVALID = "Invalid email or password, or the account is temporarily locked.";

const AUDIT_ACTION = {
  unknown: "auth.login.failed",
  bad_password: "auth.login.failed",
  locked: "auth.login.blocked_locked",
  locked_now: "auth.account.locked",
};

export const POST = apiHandler(async (request) => {
  await rateLimit({ key: `login:${getClientIp(request)}`, limit: 10, windowSeconds: 15 * 60 });

  const { email, password } = loginSchema.parse(await readJson(request));
  const result = await authenticate({ email, password });

  if (!result.ok) {
    await audit(AUDIT_ACTION[result.reason], {
      userId: result.user?._id ?? null,
      request,
      metadata: { reason: result.reason },
    });
    throw new ApiError(401, INVALID);
  }

  await createSession(result.user._id, request);
  await audit("auth.login.success", { userId: result.user._id, request });

  return json({ user: publicUser(result.user) });
});