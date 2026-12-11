import { apiHandler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { parseObjectId } from "@/lib/ids";
import { rejectConsent, serializeConsent } from "@/modules/consents/service";
import { audit } from "@/modules/audit/service";

export const POST = apiHandler(async (request, { params }) => {
  const { user } = await requireUser();
  const { id } = await params;

  const consent = await rejectConsent(user._id, parseObjectId(id));
  await audit("consent.rejected", {
    userId: user._id,
    request,
    metadata: { consentId: String(consent._id) },
  });
  return json({ consent: serializeConsent(consent) });
});
