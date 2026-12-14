import { apiHandler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { parseObjectId } from "@/lib/ids";
import { unlinkTransfer } from "@/modules/transactions/service";
import { audit } from "@/modules/audit/service";

export const POST = apiHandler(async (request, { params }) => {
  const { user } = await requireUser();
  const { id } = await params;

  await unlinkTransfer(user._id, parseObjectId(id));
  await audit("transfer.unlinked", { userId: user._id, request, metadata: { transactionId: id } });
  return json({ ok: true });
});