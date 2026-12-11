import { FileCheck } from "lucide-react";
import { requireUserPage } from "@/lib/auth";
import { listConsents } from "@/modules/consents/service";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/ButtonLink";
import ConsentCard from "@/components/consents/ConsentCard";

export const metadata = { title: "Consents" };
export const instant = false;

export default async function ConsentsPage() {
  const user = await requireUserPage();
  const consents = await listConsents(user._id);

  return (
    <>
      <PageHeader
        title="Consents"
        description="Every data-sharing request you've made, and its current status."
      />
      {consents.length === 0 ? (
        <EmptyState
          icon={FileCheck}
          title="No consents yet"
          description="When you link a bank account, the consent request and its history appear here."
          action={<ButtonLink href="/accounts/link">Link bank account</ButtonLink>}
        />
      ) : (
        <div className="max-w-2xl space-y-4">
          {consents.map((c) => (
            <ConsentCard key={c.id} consent={c} />
          ))}
        </div>
      )}
    </>
  );
}