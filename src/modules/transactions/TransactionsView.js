"use client";

import { useEffect, useState } from "react";
import { ArrowLeftRight, RefreshCw, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Stat } from "@/components/ui/Stat";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/Table";
import { getJson, sendJson } from "@/lib/client-api";
import { formatINR } from "@/lib/money";
import { formatTxnDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const DEFAULTS = {
  accountId: "",
  direction: "",
  source: "",
  transfers: "include",
  from: "",
  to: "",
  minAmount: "",
  maxAmount: "",
};

const field =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-brand-500";

function Labeled({ label, children }) {
  return (
    <label className="block text-xs font-medium text-slate-600">
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}

export default function TransactionsView({ accounts, hasDemoAccounts }) {
  const [filters, setFilters] = useState(DEFAULTS);
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState(null);

  const params = new URLSearchParams();
  Object.entries({ ...filters, q }).forEach(([k, v]) => v !== "" && params.set(k, v));
  params.set("page", String(page));
  const query = params.toString();
  const requestKey = `${query}:${reloadKey}`;

  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(qInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [qInput]);

  useEffect(() => {
    const controller = new AbortController();
    getJson(`/api/transactions?${query}`, { signal: controller.signal })
      .then((data) => setState({ status: "ok", data, requestKey }))
      .catch((err) => {
        if (err.name === "AbortError") return;
        setState({ status: "error", message: err.message, requestKey });
      });
    return () => controller.abort();
  }, [query, requestKey]);

  const setFilter = (name, value) => {
    setFilters((f) => ({ ...f, [name]: value }));
    setPage(1);
  };
  const reset = () => {
    setFilters(DEFAULTS);
    setQInput("");
    setQ("");
    setPage(1);
  };
  const filtersActive = q !== "" || JSON.stringify(filters) !== JSON.stringify(DEFAULTS);

  async function sync() {
    setSyncing(true);
    setNotice(null);
    try {
      const r = await sendJson("/api/transactions/sync");
      setNotice({
        type: "ok",
        text: `Demo sync finished: ${r.inserted} new, ${r.duplicates} already saved, ${r.transfersLinked} transfer${r.transfersLinked === 1 ? "" : "s"} linked.`,
      });
      setReloadKey((k) => k + 1);
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setSyncing(false);
    }
  }

  async function unlink(id) {
    try {
      await sendJson(`/api/transactions/${id}/unlink`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    }
  }

  const isLoading =
    state.status === "loading" || (state.status === "error" && state.requestKey !== requestKey);
  const isRefreshing = state.status === "ok" && state.requestKey !== requestKey;
  const data = state.status === "ok" ? state.data : null;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {hasDemoAccounts && (
          <Button variant="secondary" loading={syncing} onClick={sync}>
            <RefreshCw className="h-4 w-4" /> Sync demo transactions
          </Button>
        )}
        {hasDemoAccounts && <DemoBadge />}
      </div>

      {notice && (
        <p
          role="status"
          className={cn(
            "rounded-lg border px-3 py-2 text-sm",
            notice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          )}
        >
          {notice.text}
        </p>
      )}

      <Card>
        <CardContent className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              placeholder="Search descriptions, e.g. swiggy"
              aria-label="Search transactions"
              className={cn(field, "pl-9")}
              maxLength={60}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Labeled label="Account">
              <select className={field} value={filters.accountId} onChange={(e) => setFilter("accountId", e.target.value)}>
                <option value="">All accounts</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                    {a.status === "DISCONNECTED" ? " (disconnected)" : ""}
                  </option>
                ))}
              </select>
            </Labeled>
            <Labeled label="Type">
              <select className={field} value={filters.direction} onChange={(e) => setFilter("direction", e.target.value)}>
                <option value="">Money in and out</option>
                <option value="DEBIT">Money out (debits)</option>
                <option value="CREDIT">Money in (credits)</option>
              </select>
            </Labeled>
            <Labeled label="Internal transfers">
              <select className={field} value={filters.transfers} onChange={(e) => setFilter("transfers", e.target.value)}>
                <option value="include">Show all</option>
                <option value="exclude">Hide internal transfers</option>
                <option value="only">Only internal transfers</option>
              </select>
            </Labeled>
            <Labeled label="Source">
              <select className={field} value={filters.source} onChange={(e) => setFilter("source", e.target.value)}>
                <option value="">All sources</option>
                <option value="csv">CSV import</option>
                <option value="demo">Demo sync</option>
              </select>
            </Labeled>
            <Labeled label="From date">
              <input type="date" className={field} value={filters.from} onChange={(e) => setFilter("from", e.target.value)} />
            </Labeled>
            <Labeled label="To date">
              <input type="date" className={field} value={filters.to} onChange={(e) => setFilter("to", e.target.value)} />
            </Labeled>
            <Labeled label="Min amount (₹)">
              <input type="number" min="0" step="0.01" className={field} value={filters.minAmount} onChange={(e) => setFilter("minAmount", e.target.value)} />
            </Labeled>
            <Labeled label="Max amount (₹)">
              <input type="number" min="0" step="0.01" className={field} value={filters.maxAmount} onChange={(e) => setFilter("maxAmount", e.target.value)} />
            </Labeled>
          </div>

          {filtersActive && (
            <Button variant="ghost" size="sm" onClick={reset}>
              Clear filters
            </Button>
          )}
        </CardContent>
      </Card>

      {isLoading && (
        <Card>
          <CardContent className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </CardContent>
        </Card>
      )}

      {state.status === "error" && state.requestKey === requestKey && (
        <ErrorState
          title="Couldn't load transactions"
          message={state.message}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      )}

      {data && (
        <>
          {data.totals && (
            <div className="grid gap-4 sm:grid-cols-3">
              <Stat label="Money in" value={formatINR(data.totals.creditPaise)} hint="Excludes internal transfers" />
              <Stat label="Money out" value={formatINR(data.totals.debitPaise)} hint="Excludes internal transfers" />
              <Stat label="Net" value={formatINR(data.totals.creditPaise - data.totals.debitPaise)} hint={`${data.total} matching transactions`} />
            </div>
          )}

          {data.total === 0 ? (
            filtersActive ? (
              <EmptyState
                icon={Search}
                title="No transactions match"
                description="Try different filters or a shorter search."
                action={<Button variant="secondary" onClick={reset}>Clear filters</Button>}
              />
            ) : (
              <EmptyState
                icon={ArrowLeftRight}
                title="No transactions yet"
                description="Import a bank statement CSV into one of your manual accounts, or sync demo data for a demo account."
                action={<ButtonLink href="/transactions/import">Import statement</ButtonLink>}
              />
            )
          ) : (
            <Card className={cn(isRefreshing && "opacity-60 transition-opacity")}>
              <Table>
                <THead>
                  <TR>
                    <TH>Date</TH>
                    <TH>Description</TH>
                    <TH>Account</TH>
                    <TH className="text-right">Amount</TH>
                    <TH />
                  </TR>
                </THead>
                <TBody>
                  {data.items.map((t) => (
                    <TR key={t.id}>
                      <TD className="whitespace-nowrap">{formatTxnDate(t.date)}</TD>
                      <TD>
                        <p className="max-w-xs truncate font-medium text-slate-800 sm:max-w-md" title={t.narration}>
                          {t.narration}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {t.channel !== "OTHER" && <Badge>{t.channel}</Badge>}
                          {t.isInternalTransfer && <Badge variant="brand">Internal transfer</Badge>}
                          {t.source === "demo" && <DemoBadge />}
                        </div>
                      </TD>
                      <TD className="whitespace-nowrap text-slate-500">{t.accountLabel}</TD>
                      <TD
                        className={cn(
                          "whitespace-nowrap text-right font-semibold",
                          t.isInternalTransfer
                            ? "text-slate-500"
                            : t.direction === "CREDIT"
                              ? "text-emerald-600"
                              : "text-slate-900"
                        )}
                      >
                        {t.direction === "CREDIT" ? "+" : "−"}
                        {formatINR(t.amountPaise)}
                      </TD>
                      <TD className="text-right">
                        {t.isInternalTransfer && (
                          <button
                            onClick={() => unlink(t.id)}
                            className="text-xs font-medium text-brand-600 hover:underline"
                          >
                            Not a transfer
                          </button>
                        )}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>

              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
                <span className="text-slate-500">
                  Page {data.page} of {pages}
                </span>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    Previous
                  </Button>
                  <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}