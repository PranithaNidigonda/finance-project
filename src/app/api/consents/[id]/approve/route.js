import { apiHandler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { parseObjectId } from "@/lib/ids";
import { approveConsent, serializeConsent } from "@/modules/consents/service";
import { serializeAccount } from "@/modules/accounts/service";
import { audit } from "@/modules/audit/service";

export const POST = apiHandler(async (request, { params }) => {
  const { user } = await requireUser();
  const { id } = await params;

  const { consent, accounts } = await approveConsent({
    userId: user._id,
    consentId: parseObjectId(id),
    holderName: user.name,
  });

  await audit("consent.approved", {
    userId: user._id,
    request,
    metadata: { consentId: String(consent._id), accounts: accounts.length },
  });
  return json({
    consent: serializeConsent(consent),
    accounts: accounts.map((a) => serializeAccount(a.toObject())),
  });
});