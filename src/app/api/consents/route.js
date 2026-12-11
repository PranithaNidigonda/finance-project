import { apiHandler, json, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { requestConsentSchema } from "@/modules/consents/validators";
import { listConsents, requestConsent, serializeConsent } from "@/modules/consents/service";
import { audit } from "@/modules/audit/service";

export const GET = apiHandler(async () => {
  const { user } = await requireUser();
  return json({ consents: await listConsents(user._id) });
});

export const POST = apiHandler(async (request) => {
  const { user } = await requireUser();
  await rateLimit({ key: `consent:${user._id}`, limit: 20, windowSeconds: 3600 });

  const input = requestConsentSchema.parse(await readJson(request));
  const consent = await requestConsent(user._id, input);

  await audit("consent.requested", {
    userId: user._id,
    request,
    metadata: { consentId: String(consent._id), banks: input.bankIds.length },
  });
  return json({ consent: serializeConsent(consent) }, { status: 201 });
});
