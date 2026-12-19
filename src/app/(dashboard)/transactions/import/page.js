import { FileSpreadsheet } from "lucide-react";
import { requireUserPage } from "@/lib/auth";
import { getManualAccountOptions, listRecentImports } from "@/modules/ingestion/service";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/ButtonLink";
import ImportWizard from "@/components/import/ImportWizard";
import RecentImports from "@/components/import/RecentImports";

export const metadata = { title: "Import statement" };
export const instant = false;

export default async function ImportPage() {
  const user = await requireUserPage();
  const [accounts, jobs] = await Promise.all([
    getManualAccountOptions(user._id),
    listRecentImports(user._id),
  ]);

  return (
    <>
      <PageHeader
        title="Import statement"
        description="Upload a CSV statement from your bank to add your real transactions."
      />

      {accounts.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="Add a manual account first"
          description="Statements are imported into accounts you added yourself. Demo accounts only use demo data."
          action={<ButtonLink href="/accounts">Go to Accounts</ButtonLink>}
        />
      ) : (
        <div className="space-y-8">
          <ImportWizard accounts={accounts} />
          {jobs.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold">Recent imports</h2>
              <div className="max-w-3xl">
                <RecentImports jobs={jobs} />
              </div>
            </section>
          )}
        </div>
      )}
    </>
  );
}