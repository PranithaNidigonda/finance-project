import { Upload } from "lucide-react";
import { requireUserPage } from "@/lib/auth";
import { getAccountOptions } from "@/modules/transactions/service";
import { listCategories } from "@/modules/categorization/service";
import { PageHeader } from "@/components/ui/PageHeader";
import { ButtonLink } from "@/components/ui/ButtonLink";
import TransactionsView from "@/components/transactions/TransactionsView";

export const metadata = { title: "Transactions" };

export default async function TransactionsPage({ searchParams }) {
  const user = await requireUserPage();
  const sp = await searchParams;
  const [accounts, categories] = await Promise.all([
    getAccountOptions(user._id),
    listCategories(user._id),
  ]);

  const requested = typeof sp?.category === "string" ? sp.category.slice(0, 60) : "";
  const initialCategory = categories.some((c) => c.key === requested) ? requested : "";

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
        initialCategory={initialCategory}
        hasDemoAccounts={accounts.some((a) => a.source === "demo" && a.status === "ACTIVE")}
      />
    </>
  );
}