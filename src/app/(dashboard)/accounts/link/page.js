import { requireUserPage } from "@/lib/auth";
import { getAAProvider } from "@/integrations";
import { expireStale, getBlockedBankIds } from "@/modules/consents/service";
import { PageHeader } from "@/components/ui/PageHeader";
import { DemoBadge } from "@/components/ui/Badge";
import LinkBankFlow from "@/components/accounts/LinkBankFlow";

export const metadata = { title: "Link bank account" };
export const instant = false;

export default async function LinkAccountPage() {
  const user = await requireUserPage();
  const provider = getAAProvider();
  await expireStale(user._id);
  const blockedBankIds = await getBlockedBankIds(user._id);

  return (
    <>
      <PageHeader
        title="Link bank account"
        description="Share your account data through a consent request. You stay in control and can revoke it any time."
        actions={provider.isDemo ? <DemoBadge /> : null}
      />
      <LinkBankFlow
        banks={provider.listBanks().map(({ id, name }) => ({ id, name }))}
        blockedBankIds={blockedBankIds}
      />
    </>
  );
}