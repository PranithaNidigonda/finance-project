import { apiHandler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { deleteCustomCategory } from "@/modules/categorization/service";
import { audit } from "@/modules/audit/service";

export const DELETE = apiHandler(async (request, { params }) => {
  const { user } = await requireUser();
  const { key } = await params;

  await deleteCustomCategory(user._id, key);
  await audit("category.deleted", { userId: user._id, request, metadata: { key } });
  return json({ ok: true });
});