import { apiHandler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { listQuerySchema } from "@/modules/transactions/validators";
import { listTransactions } from "@/modules/transactions/service";

export const GET = apiHandler(async (request) => {
  const { user } = await requireUser();
  const raw = Object.fromEntries(
    [...new URL(request.url).searchParams].filter(([, value]) => value !== "")
  );
  const query = listQuerySchema.parse(raw);
  return json(await listTransactions(user._id, query));
});