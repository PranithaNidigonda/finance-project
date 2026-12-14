import { apiHandler, json } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { requireUser } from "@/lib/auth";
import { parseObjectId } from "@/lib/ids";
import { rateLimit } from "@/lib/rateLimit";
import { mappingSchema } from "@/modules/ingestion/validators";
import { readForm, readUploadedCsv, importCsv } from "@/modules/ingestion/service";
import { audit } from "@/modules/audit/service";

export const POST = apiHandler(async (request) => {
  const { user } = await requireUser();
  await rateLimit({ key: `import-commit:${user._id}`, limit: 30, windowSeconds: 3600 });

  const form = await readForm(request);
  const { text, fileName } = await readUploadedCsv(form);
  const accountId = parseObjectId(String(form.get("accountId") ?? ""));

  let rawMapping;
  try {
    rawMapping = JSON.parse(String(form.get("mapping") ?? ""));
  } catch {
    throw new ApiError(400, "Invalid column mapping.");
  }
  const mapping = mappingSchema.parse(rawMapping);

  const result = await importCsv({ userId: user._id, accountId, fileName, text, mapping });
  await audit("transactions.import", {
    userId: user._id,
    request,
    metadata: {
      jobId: result.jobId,
      imported: result.imported,
      duplicates: result.duplicates,
      invalid: result.invalid,
    },
  });
  return json(result, { status: 201 });
});