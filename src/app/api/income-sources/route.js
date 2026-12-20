import { apiHandler, json, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { incomeSourceSchema } from "@/modules/cashflow/validators";
import { createIncomeSource } from "@/modules/cashflow/service";
import { audit } from "@/modules/audit/service";

export const POST = apiHandler(async (request) => {
  const { user } = await requireUser();
  await rateLimit({ key: `income-add:${user._id}`, limit: 40, windowSeconds: 3600 });

  const input = incomeSourceSchema.parse(await readJson(request));
  const source = await createIncomeSource(user._id, input);

  await audit("income_source.created", { userId: user._id, request, metadata: { sourceId: source.id } });
  return json({ source }, { status: 201 });
});