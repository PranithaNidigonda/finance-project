import { apiHandler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { parseObjectId } from "@/lib/ids";
import { revokeConsent, serializeConsent } from "@/modules/consents/service";
import { audit } from "@/modules/audit/service";

export const POST = apiHandler(async (request, { params }) => {
  const { user } = await requireUser();
  const { id } = await params;

  const consent = await revokeConsent(user._id, parseObjectId(id));
  await audit("consent.revoked", {
    userId: user._id,
    request,
    metadata: { consentId: String(consent._id) },
  });
  return json({ consent: serializeConsent(consent) });
});