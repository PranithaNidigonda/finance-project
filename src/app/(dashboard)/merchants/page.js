import Link from "next/link";
import { Store } from "lucide-react";
import { requireUserPage } from "@/lib/auth";
import { getSpendingAnalysis } from "@/modules/merchants/service";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Stat } from "@/components/ui/Stat";
import { EmptyState } from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/Table";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata = { title: "Merchants" };
export const instant = false;

const PERIODS = { "30d": 30, "90d": 90, "12m": 365, all: null };
const LABELS = { "30d": "Last 30 days", "90d": "Last 90 days", "12m": "Last 12 months", all: "All time" };

function Bar({ pct }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max(pct, 1)}%` }} />
    </div>
  );
}

export default async function MerchantsPage({ searchParams }) {
  const user = await requireUserPage();
  const sp = await searchParams;
  const period = Object.hasOwn(PERIODS, sp?.period) ? sp.period : "90d";

  let from = null;
  if (PERIODS[period]) {
    const now = new Date();
    from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - PERIODS[period] * 86_400_000);
  }

  const a = await getSpendingAnalysis(user._id, { from });

  return (
    <>
      <PageHeader
        title="Merchants"
        description="Where your money goes. Money out only, excluding transfers between your own accounts."
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {Object.keys(PERIODS).map((p) => (
          <Link
            key={p}
            href={`/merchants?period=${p}`}
            className={cn(
              "rounded-full border px-3 py-1 text-sm font-medium",
              p === period
                ? "border-brand-500 bg-brand-50 text-brand-700"
                : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
            )}
          >
            {LABELS[p]}
          </Link>
        ))}
      </div>

      {a.totalPaise === 0 ? (
        <EmptyState
          icon={Store}
          title="No spending in this period"
          description="Import a statement or add cash entries, or pick a longer period."
          action={<ButtonLink href="/transactions/import">Import statement</ButtonLink>}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Total spent" value={formatINR(a.totalPaise)} hint={LABELS[period]} />
            <Stat label="Merchants found" value={a.merchants.filter((m) => m.key !== "__none__").length} hint="Top 50 shown below" />
            <Stat
              label="No merchant identified"
              value={`${a.unidentifiedPct}%`}
              hint={`${formatINR(a.unidentifiedPaise)} of spending`}
            />
          </div>

          <Card>
            <CardHeader><CardTitle>By category</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {a.categories.map((c) => (
                <div key={c.key}>
                  <div className="mb-1 flex items-baseline justify-between text-sm">
                    <span className="font-medium">
                      {c.name} <span className="font-normal text-slate-400">· {c.count}</span>
                    </span>
                    <span>
                      {formatINR(c.totalPaise)} <span className="text-xs text-slate-500">({c.sharePct}%)</span>
                    </span>
                  </div>
                  <Bar pct={c.sharePct} />
                </div>
              ))}
              {a.categories.some((c) => c.key === "uncategorized") && (
                <p className="pt-1 text-xs text-slate-500">
                  Uncategorized spending can be fixed on the <Link href="/transactions?category=uncategorized" className="underline">Transactions</Link> page.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>By merchant</CardTitle></CardHeader>
            <Table>
              <THead>
                <TR>
                  <TH>Merchant</TH>
                  <TH>Category</TH>
                  <TH className="text-right">Payments</TH>
                  <TH className="w-40">Share</TH>
                  <TH className="text-right">Spent</TH>
                </TR>
              </THead>
              <TBody>
                {a.merchants.map((m) => (
                  <TR key={m.key}>
                    <TD className="font-medium text-slate-800">{m.name}</TD>
                    <TD className="text-slate-500">{m.categoryName}</TD>
                    <TD className="text-right">{m.count}</TD>
                    <TD>
                      <div className="flex items-center gap-2">
                        <Bar pct={m.sharePct} />
                        <span className="w-9 text-right text-xs text-slate-500">{m.sharePct}%</span>
                      </div>
                    </TD>
                    <TD className="whitespace-nowrap text-right font-semibold">{formatINR(m.totalPaise)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>
        </div>
      )}
    </>
  );
}