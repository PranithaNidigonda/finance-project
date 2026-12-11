import { apiHandler, json, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { parseObjectId } from "@/lib/ids";
import { rateLimit } from "@/lib/rateLimit";
import { removeAccount, updateManualAccount, serializeAccount } from "@/modules/accounts/service";
import { manualAccountSchema } from "@/modules/accounts/validators";
import { audit } from "@/modules/audit/service";

export const PATCH = apiHandler(async (request, { params }) => {
  const { user } = await requireUser();
  await rateLimit({ key: `account-edit:${user._id}`, limit: 60, windowSeconds: 3600 });
  const { id } = await params;

  const input = manualAccountSchema.parse(await readJson(request));
  const account = await updateManualAccount(user._id, parseObjectId(id), input);

  await audit("account.updated", { userId: user._id, request, metadata: { accountId: id } });
  return json({ account: serializeAccount(account.toObject()) });
});

export const DELETE = apiHandler(async (request, { params }) => {
  const { user } = await requireUser();
  const { id } = await params;

  await removeAccount(user._id, parseObjectId(id));
  await audit("account.removed", { userId: user._id, request, metadata: { accountId: id } });
  return json({ ok: true });
});