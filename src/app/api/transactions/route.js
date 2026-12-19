import { apiHandler, json, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { listQuerySchema, cashEntrySchema } from "@/modules/transactions/validators";
import { listTransactions } from "@/modules/transactions/service";
import { createCashTransaction } from "@/modules/transactions/cash";
import { audit } from "@/modules/audit/service";

export const GET = apiHandler(async (request) => {
  const { user } = await requireUser();
  const raw = Object.fromEntries(
    [...new URL(request.url).searchParams].filter(([, value]) => value !== "")
  );
  return json(await listTransactions(user._id, listQuerySchema.parse(raw)));
});

export const POST = apiHandler(async (request) => {
  const { user } = await requireUser();
  await rateLimit({ key: `cash-add:${user._id}`, limit: 120, windowSeconds: 3600 });

  const input = cashEntrySchema.parse(await readJson(request));
  const transaction = await createCashTransaction(user._id, input);

  await audit("transaction.cash_added", {
    userId: user._id,
    request,
    metadata: { transactionId: transaction.id, direction: input.direction },
  });
  return json({ transaction }, { status: 201 });
});