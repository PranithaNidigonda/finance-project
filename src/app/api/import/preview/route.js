import { apiHandler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { readForm, readUploadedCsv, previewCsv } from "@/modules/ingestion/service";

export const POST = apiHandler(async (request) => {
  const { user } = await requireUser();
  await rateLimit({ key: `import-preview:${user._id}`, limit: 60, windowSeconds: 3600 });

  const { text } = await readUploadedCsv(await readForm(request));
  return json(previewCsv(text));
});