
import { apiHandler, json, readJson } from "@/lib/api";
import { getClientIp } from "@/lib/request";
import { rateLimit } from "@/lib/rateLimit";
import { createSession } from "@/lib/session";
import { registerSchema } from "@/modules/auth/validators";
import { registerUser, publicUser } from "@/modules/auth/service";
import { audit } from "@/modules/audit/service";

export const POST = apiHandler(async (request) => {
  await rateLimit({ key: `register:${getClientIp(request)}`, limit: 10, windowSeconds: 3600 });

  const data = registerSchema.parse(await readJson(request));
  const user = await registerUser(data);

  await createSession(user._id, request);
  await audit("auth.register", { userId: user._id, request });

  return json({ user: publicUser(user) }, { status: 201 });
});
