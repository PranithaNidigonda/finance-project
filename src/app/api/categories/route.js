import { apiHandler, json, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { createCategorySchema } from "@/modules/categorization/validators";
import { createCustomCategory } from "@/modules/categorization/service";
import { audit } from "@/modules/audit/service";

export const POST = apiHandler(async (request) => {
  const { user } = await requireUser();
  await rateLimit({ key: `category-add:${user._id}`, limit: 40, windowSeconds: 3600 });

  const input = createCategorySchema.parse(await readJson(request));
  const category = await createCustomCategory(user._id, input);

  await audit("category.created", { userId: user._id, request, metadata: { categoryId: String(category._id) } });
  return json({ key: `c_${category._id}`, name: category.name, kind: category.kind }, { status: 201 });
});