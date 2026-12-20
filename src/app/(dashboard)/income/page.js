import Link from "next/link";
import { requireUserPage } from "@/lib/auth";
import { getIncomePageData } from "@/modules/cashflow/service";
import { addMonths, currentMonthKey, monthLabel, resolveMonth } from "@/lib/dates";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Stat } from "@/components/ui/Stat";
import MonthNav from "@/components/ui/MonthNav";
import IncomeSources from "@/components/income/IncomeSources";
import { formatINR } from "@/lib/money";

export const metadata = { title: "Income" };
export const instant = false;

function Bar({ pct }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(pct, 1)}%` }} />
    </div>
  );
}

export default async function IncomePage({ searchParams }) {
  const user = await requireUserPage();
  const sp = await searchParams;
  const month = resolveMonth(sp?.month);
  const d = await getIncomePageData(user._id, month);

  const nextMonth = month < currentMonthKey() ? addMonths(month, 1) : null;
  const salary = d.incomeBreakdown.items.find((i) => i.key === "salary")?.totalPaise ?? 0;
  const maxIncome = Math.max(...d.series.map((s) => s.income), 1);

  return (
    <>
      <PageHeader
        title="Income"
        description={`What came in during ${monthLabel(month)}.`}
        actions={
          <MonthNav
            basePath="/income"
            label={monthLabel(month)}
            prevMonth={addMonths(month, -1)}
            nextMonth={nextMonth}
          />
        }
      />

      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Income received" value={formatINR(d.current.income)} hint="Excludes transfers and refunds" />
          <Stat
            label="Expected from your sources"
            value={formatINR(d.expectedTotalPaise)}
            hint={d.activeSourceCount === 0 ? "Add income sources below" : `${d.activeSourceCount} active source${d.activeSourceCount === 1 ? "" : "s"}`}
          />
          <Stat label="Salary received" value={formatINR(salary)} hint="Transactions categorized as Salary" />
          <Stat
            label="Unclassified money in"
            value={formatINR(d.current.unclassifiedIn)}
            hint={
              d.current.unclassifiedIn > 0 ? (
                <Link href="/transactions?category=uncategorized" className="underline">
                  Categorize to count as income
                </Link>
              ) : (
                "Nothing waiting"
              )
            }
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Income by category</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {d.incomeBreakdown.items.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No income recorded in {monthLabel(month)}.</p>
              ) : (
                d.incomeBreakdown.items.map((i) => (
                  <div key={i.key}>
                    <div className="mb-1 flex items-baseline justify-between text-sm">
                      <span className="font-medium">
                        {i.name} <span className="font-normal text-slate-400">· {i.count}</span>
                      </span>
                      <span>
                        {formatINR(i.totalPaise)} <span className="text-xs text-slate-500">({i.sharePct}%)</span>
                      </span>
                    </div>
                    <Bar pct={i.sharePct} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Income, last 6 months</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {d.series.map((s) => (
                <div key={s.month}>
                  <div className="mb-1 flex items-baseline justify-between text-sm">
                    <span className="font-medium">{s.label}</span>
                    <span>{formatINR(s.income)}</span>
                  </div>
                  <Bar pct={Math.round((s.income * 100) / maxIncome)} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <IncomeSources sources={d.sources} detected={d.detected} merchantOptions={d.merchantOptions} />

        <p className="text-xs text-slate-500">
          Income counts money in under income categories (Salary, Interest, Other income). Refunds reduce spending
          instead, and transfers between your own accounts are ignored.
        </p>
      </div>
    </>
  );
}