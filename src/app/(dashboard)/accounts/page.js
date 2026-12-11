import Link from "next/link";
import { Landmark } from "lucide-react";
import { requireUserPage } from "@/lib/auth";
import { getAccountsOverview } from "@/modules/accounts/service";
import { PageHeader } from "@/components/ui/PageHeader";
import { Stat } from "@/components/ui/Stat";
import { DemoBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import AccountsList from "@/components/accounts/AccountsList";
import AccountActions from "@/components/accounts/AccountActions";
import { formatINR } from "@/lib/money";

export const metadata = { title: "Accounts" };
export const instant = false;

export default async function AccountsPage() {
  const user = await requireUserPage();
  const { accounts, summary } = await getAccountsOverview(user._id);

  const totalHint = summary.hasDemo
    ? "Includes demo data"
    : summary.hasManual
      ? "Based on balances you entered"
      : "Across active accounts";

  return (
    <>
      <PageHeader
        title="Accounts"
        description="All your bank accounts in one place."
        actions={<AccountActions defaultHolder={user.name} />}
      />

      {summary.pendingConsents > 0 && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          You have {summary.pendingConsents} consent request{summary.pendingConsents > 1 ? "s" : ""} waiting.{" "}
          <Link href="/consents" className="font-medium underline">Review and approve</Link>
        </p>
      )}

      {accounts.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title="Add your first bank account"
          description="Enter your bank and balance yourself, or try the demo consent flow with sample banks."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <AccountActions defaultHolder={user.name} />
            </div>
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Total balance" value={formatINR(summary.totalBalancePaise)} hint={totalHint} />
            <Stat label="Active accounts" value={summary.activeAccounts} />
            <Stat label="Active consents" value={summary.activeConsents} />
          </div>

          {summary.hasDemo && summary.hasManual && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Your total mixes demo and manual balances. To see only your real accounts, revoke the demo
              consents on the <Link href="/consents" className="font-medium underline">Consents</Link> page
              and remove the disconnected demo accounts.
            </p>
          )}
          {summary.hasDemo && (
            <p className="flex items-center gap-2 text-xs text-slate-500">
              <DemoBadge /> Demo balances are generated for demonstration, not from a real bank.
            </p>
          )}

          <AccountsList accounts={accounts} totalPaise={summary.totalBalancePaise} defaultHolder={user.name} />
        </div>
      )}
    </>
  );
}