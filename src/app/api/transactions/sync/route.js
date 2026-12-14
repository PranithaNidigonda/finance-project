import { apiHandler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { syncDemoTransactions } from "@/modules/ingestion/service";
import { audit } from "@/modules/audit/service";

export const POST = apiHandler(async (request) => {
  const { user } = await requireUser();
  await rateLimit({ key: `sync:${user._id}`, limit: 10, windowSeconds: 3600 });

  const result = await syncDemoTransactions(user._id);
  await audit("transactions.sync", { userId: user._id, request, metadata: { ...result, mode: "demo" } });
  return json(result);
});
