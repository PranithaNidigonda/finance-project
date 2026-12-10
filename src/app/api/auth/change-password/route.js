import { apiHandler, json, readJson } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { changePasswordSchema } from "@/modules/auth/validators";
import { changePassword } from "@/modules/auth/service";
import { audit } from "@/modules/audit/service";

export const POST = apiHandler(async (request) => {
  const { user, session } = await requireUser();
  await rateLimit({ key: `chpw:${user._id}`, limit: 5, windowSeconds: 15 * 60 });

  const { currentPassword, newPassword } = changePasswordSchema.parse(await readJson(request));

  const ok = await changePassword({
    userId: user._id,
    currentPassword,
    newPassword,
    keepSessionId: session._id,
  });

  if (!ok) {
    await audit("auth.password_change.failed", { userId: user._id, request });
    throw new ApiError(400, "Current password is incorrect.", {
      currentPassword: "Current password is incorrect.",
    });
  }

  await audit("auth.password_change", { userId: user._id, request });
  return json({ ok: true });
});