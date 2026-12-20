import { apiHandler, json, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { parseObjectId } from "@/lib/ids";
import { rateLimit } from "@/lib/rateLimit";
import { incomeSourceSchema } from "@/modules/cashflow/validators";
import { updateIncomeSource, deleteIncomeSource } from "@/modules/cashflow/service";
import { audit } from "@/modules/audit/service";

export const PATCH = apiHandler(async (request, { params }) => {
  const { user } = await requireUser();
  await rateLimit({ key: `income-edit:${user._id}`, limit: 80, windowSeconds: 3600 });
  const { id } = await params;

  const input = incomeSourceSchema.parse(await readJson(request));
  const source = await updateIncomeSource(user._id, parseObjectId(id), input);

  await audit("income_source.updated", { userId: user._id, request, metadata: { sourceId: id } });
  return json({ source });
});

export const DELETE = apiHandler(async (request, { params }) => {
  const { user } = await requireUser();
  const { id } = await params;

  await deleteIncomeSource(user._id, parseObjectId(id));
  await audit("income_source.deleted", { userId: user._id, request, metadata: { sourceId: id } });
  return json({ ok: true });
});