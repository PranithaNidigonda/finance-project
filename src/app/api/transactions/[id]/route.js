import { apiHandler, json, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { parseObjectId } from "@/lib/ids";
import { rateLimit } from "@/lib/rateLimit";
import { categoryChangeSchema } from "@/modules/transactions/validators";
import { setTransactionCategory } from "@/modules/categorization/service";
import { deleteCashTransaction } from "@/modules/transactions/cash";
import { audit } from "@/modules/audit/service";

export const PATCH = apiHandler(async (request, { params }) => {
  const { user } = await requireUser();
  await rateLimit({ key: `categorize:${user._id}`, limit: 300, windowSeconds: 3600 });
  const { id } = await params;

  const input = categoryChangeSchema.parse(await readJson(request));
  const result = await setTransactionCategory({
    userId: user._id,
    transactionId: parseObjectId(id),
    categoryKey: input.category,
    applyToSimilar: input.applyToSimilar,
  });

  await audit("transaction.categorized", {
    userId: user._id,
    request,
    metadata: {
      transactionId: id,
      category: input.category,
      applyToSimilar: input.applyToSimilar,
      similarUpdated: result.similarUpdated,
    },
  });
  return json(result);
});

export const DELETE = apiHandler(async (request, { params }) => {
  const { user } = await requireUser();
  const { id } = await params;

  await deleteCashTransaction(user._id, parseObjectId(id));
  await audit("transaction.cash_deleted", { userId: user._id, request, metadata: { transactionId: id } });
  return json({ ok: true });
});