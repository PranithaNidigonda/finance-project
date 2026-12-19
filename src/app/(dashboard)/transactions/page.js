import { Upload } from "lucide-react";
import { requireUserPage } from "@/lib/auth";
import { getAccountOptions } from "@/modules/transactions/service";
import { listCategories } from "@/modules/categorization/service";
import { PageHeader } from "@/components/ui/PageHeader";
import { ButtonLink } from "@/components/ui/ButtonLink";
import TransactionsView from "@/components/transactions/TransactionsView";

export const metadata = { title: "Transactions" };
export const instant = false;

export default async function TransactionsPage() {
  const user = await requireUserPage();
  const [accounts, categories] = await Promise.all([
    getAccountOptions(user._id),
    listCategories(user._id),
  ]);

  return (
    <>
      <PageHeader
        title="Transactions"
        description="Every transaction from all your accounts in one place."
        actions={
          <ButtonLink href="/transactions/import">
            <Upload className="h-4 w-4" /> Import statement
          </ButtonLink>
        }
      />
      <TransactionsView
        accounts={accounts}
        categories={categories}
        hasDemoAccounts={accounts.some((a) => a.source === "demo" && a.status === "ACTIVE")}
      />
    </>
  );
}