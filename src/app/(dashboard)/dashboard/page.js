import Link from "next/link";
import { ArrowRight, LayoutDashboard } from "lucide-react";
import { requireUserPage } from "@/lib/auth";
import { getDashboardData } from "@/modules/cashflow/service";
import { addMonths, currentMonthKey, monthLabel, resolveMonth } from "@/lib/dates";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { DemoBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Stat } from "@/components/ui/Stat";
import MonthNav from "@/components/ui/MonthNav";
import IncomeExpenseChart from "@/components/charts/IncomeExpenseChart";
import CategoryDonut from "@/components/charts/CategoryDonut";
import { formatINR } from "@/lib/money";
import { formatTxnDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

function change(cur, prev, label) {
  if (!prev) return null;
  const pct = Math.round(((cur - prev) * 100) / prev);
  return pct === 0 ? `Same as ${label}` : `${pct > 0 ? "+" : ""}${pct}% vs ${label}`;
}

export default async function DashboardPage({ searchParams }) {
  const user = await requireUserPage();
  const sp = await searchParams;
  const month = resolveMonth(sp?.month);
  const data = await getDashboardData(user._id, month);

  const { current, previous, accountSummary } = data;
  const hasPrevious = previous.income > 0 || previous.expenses > 0;
  const nextMonth = month < currentMonthKey() ? addMonths(month, 1) : null;
  const total = accountSummary.totalBalancePaise;

  const accountsCard = (
    <Card>
      <CardHeader>
        <CardTitle>Bank balance</CardTitle>
      </CardHeader>
      <CardContent>
        {data.accounts.length === 0 ? (
          <div>
            <p className="text-sm text-slate-500">No active accounts yet.</p>
            <ButtonLink href="/accounts" variant="secondary" className="mt-3">
              Add an account
            </ButtonLink>
          </div>
        ) : (
          <>
            <p className="text-2xl font-semibold tracking-tight">{formatINR(total)}</p>
            <p className="text-xs text-slate-500">
              across {accountSummary.activeAccounts} active account{accountSummary.activeAccounts === 1 ? "" : "s"}
              {accountSummary.hasManual && " · manual balances are as you entered them"}
            </p>
            <ul className="mt-4 divide-y divide-slate-100">
              {data.accounts.slice(0, 4).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 truncate">
                    {a.bankName} <span className="text-slate-400">••{a.last4}</span>
                  </span>
                  <span className="font-medium">{formatINR(a.balancePaise)}</span>
                </li>
              ))}
            </ul>
            <Link href="/accounts" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
              Manage accounts <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </>
        )}
      </CardContent>
    </Card>
  );

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`Your money in ${monthLabel(month)}.`}
        actions={
          <MonthNav
            basePath="/dashboard"
            label={monthLabel(month)}
            prevMonth={addMonths(month, -1)}
            nextMonth={nextMonth}
          />
        }
      />

      {data.includesDemo && (
        <p className="mb-4 flex items-center gap-2 text-xs text-slate-500">
          <DemoBadge /> Some figures include demo data.
        </p>
      )}

      {!data.hasTransactions ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <EmptyState
              icon={LayoutDashboard}
              title="Your dashboard starts with transactions"
              description="Import a bank statement, sync demo data or add a cash entry, and your income, spending and savings appear here."
              action={<ButtonLink href="/transactions/import">Import statement</ButtonLink>}
            />
          </div>
          {accountsCard}
        </div>
      ) : (
        <div className="space-y-6">
          {data.uncategorizedCount > 0 && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {data.uncategorizedCount} transaction{data.uncategorizedCount === 1 ? "" : "s"} this month{" "}
              {data.uncategorizedCount === 1 ? "is" : "are"} uncategorized.{" "}
              <Link href="/transactions?category=uncategorized" className="font-medium underline">
                Review them
              </Link>{" "}
              for more accurate totals.
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Income"
              value={formatINR(current.income)}
              hint={hasPrevious ? change(current.income, previous.income, previous.label) : undefined}
            />
            <Stat
              label="Spent"
              value={formatINR(current.netSpending)}
              hint={
                current.refunds > 0
                  ? `After ${formatINR(current.refunds)} refunds`
                  : hasPrevious
                    ? change(current.expenses, previous.expenses, previous.label)
                    : undefined
              }
            />
            <Stat
              label="Saved"
              value={formatINR(current.netSaved)}
              hint={current.invested > 0 ? `Includes ${formatINR(current.invested)} invested` : "Income minus spending"}
            />
            <Stat
              label="Savings rate"
              value={current.savingsRatePct == null ? "—" : `${current.savingsRatePct}%`}
              hint={current.savingsRatePct == null ? "No income recorded this month" : "of your income"}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Income vs spending, last 6 months</CardTitle>
              </CardHeader>
              <CardContent>
                <IncomeExpenseChart data={data.series} />
              </CardContent>
            </Card>
            {accountsCard}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>
                  Spending by category
                  {data.spending.totalPaise > 0 && (
                    <span className="ml-2 font-normal text-slate-500">
                      {formatINR(data.spending.totalPaise)}
                      {current.refunds > 0 && ` before ${formatINR(current.refunds)} refunds`}
                    </span>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {data.spending.items.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">No spending recorded in {monthLabel(month)}.</p>
                ) : (
                  <CategoryDonut items={data.spending.items} totalPaise={data.spending.totalPaise} />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Top merchants</CardTitle>
              </CardHeader>
              <CardContent>
                {data.topMerchants.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">No merchants identified this month.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {data.topMerchants.map((m) => (
                      <li key={m.key} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        <span className="min-w-0 truncate font-medium">
                          {m.name} <span className="font-normal text-slate-400">· {m.count}</span>
                        </span>
                        <span className="font-semibold">{formatINR(m.totalPaise)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <Link href="/merchants" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
                  All merchants <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Recent transactions</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-slate-100">
                {data.recent.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium" title={t.narration}>
                        {t.merchant ?? t.narration}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatTxnDate(t.date)} · {t.categoryName}
                        {t.isInternalTransfer && " · Internal transfer"}
                      </p>
                    </div>
                    <p
                      className={cn(
                        "whitespace-nowrap text-sm font-semibold",
                        t.isInternalTransfer
                          ? "text-slate-500"
                          : t.direction === "CREDIT"
                            ? "text-emerald-600"
                            : "text-slate-900"
                      )}
                    >
                      {t.direction === "CREDIT" ? "+" : "−"}
                      {formatINR(t.amountPaise)}
                    </p>
                  </li>
                ))}
              </ul>
              <Link href="/transactions" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
                All transactions <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>

          <details className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
            <summary className="cursor-pointer font-medium text-slate-800">How these numbers are calculated</summary>
            <ul className="mt-2 list-inside list-disc space-y-1">
              <li>Transfers between your own accounts are ignored.</li>
              <li>Income is money in under income categories such as Salary and Interest.</li>
              <li>Money in with no category isn&apos;t counted as income until you categorize it.</li>
<li>Spent is money out, minus refunds. Money you invested isn&apos;t counted as spending.</li>
              <li>Cash withdrawals count as spending when withdrawn.</li>
              <li>Saved is income minus spent. Savings rate is saved divided by income.</li>
            </ul>
          </details>
        </div>
      )}
    </>
  );
}