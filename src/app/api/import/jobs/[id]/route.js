import { apiHandler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { parseObjectId } from "@/lib/ids";
import { undoImport } from "@/modules/ingestion/service";
import { audit } from "@/modules/audit/service";

export const DELETE = apiHandler(async (request, { params }) => {
  const { user } = await requireUser();
  const { id } = await params;

  const removed = await undoImport(user._id, parseObjectId(id));
  await audit("import.undone", { userId: user._id, request, metadata: { jobId: id, removed } });
  return json({ removed });
});