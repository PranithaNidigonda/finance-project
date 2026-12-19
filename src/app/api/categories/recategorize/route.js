import { apiHandler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { recategorizeAll } from "@/modules/categorization/service";
import { audit } from "@/modules/audit/service";

export const POST = apiHandler(async (request) => {
  const { user } = await requireUser();
  await rateLimit({ key: `recategorize:${user._id}`, limit: 10, windowSeconds: 3600 });

  const result = await recategorizeAll(user._id);
  await audit("transactions.recategorized", { userId: user._id, request, metadata: result });
  return json(result);
});