import { apiHandler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { parseObjectId } from "@/lib/ids";
import { deleteRule } from "@/modules/categorization/service";
import { audit } from "@/modules/audit/service";

export const DELETE = apiHandler(async (request, { params }) => {
  const { user } = await requireUser();
  const { id } = await params;

  await deleteRule(user._id, parseObjectId(id));
  await audit("category_rule.deleted", { userId: user._id, request, metadata: { ruleId: id } });
  return json({ ok: true });
});