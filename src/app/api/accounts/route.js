import { apiHandler, json, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import {
  getAccountsOverview,
  createManualAccount,
  serializeAccount,
} from "@/modules/accounts/service";
import { manualAccountSchema } from "@/modules/accounts/validators";
import { audit } from "@/modules/audit/service";

export const GET = apiHandler(async () => {
  const { user } = await requireUser();
  return json(await getAccountsOverview(user._id));
});

export const POST = apiHandler(async (request) => {
  const { user } = await requireUser();
  await rateLimit({ key: `account-add:${user._id}`, limit: 30, windowSeconds: 3600 });

  const input = manualAccountSchema.parse(await readJson(request));
  const account = await createManualAccount(user._id, input);

  await audit("account.added", {
    userId: user._id,
    request,
    metadata: { accountId: String(account._id), source: "manual" },
  });
  return json({ account: serializeAccount(account.toObject()) }, { status: 201 });
});