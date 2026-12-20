"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Banknote, RefreshCw, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Stat } from "@/components/ui/Stat";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/Table";
import CategorySelect from "./CategorySelect";
import CategoryChangeForm from "./CategoryChangeForm";
import CashEntryForm from "./CashEntryForm";
import { getJson, sendJson } from "@/lib/client-api";
import { formatINR } from "@/lib/money";
import { formatTxnDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const DEFAULTS = {
  accountId: "",
  direction: "",
  source: "",
  category: "",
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

export default function TransactionsView({ accounts, categories, hasDemoAccounts, initialCategory = "" }) {
const [filters, setFilters] = useState(() => ({ ...DEFAULTS, category: initialCategory }));
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState(null);
  const [editTxn, setEditTxn] = useState(null);
  const [cashOpen, setCashOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const catName = useMemo(() => Object.fromEntries(categories.map((c) => [c.key, c.name])), [categories]);
  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(qInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [qInput]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    Object.entries({ ...filters, q }).forEach(([k, v]) => v !== "" && params.set(k, v));
    params.set("page", String(page));

    getJson(`/api/transactions?${params}`, { signal: controller.signal })
      .then((data) => setState({ status: "ok", data }))
      .catch((err) => {
        if (err.name === "AbortError") return;
        setState({ status: "error", message: err.message });
      });
    return () => controller.abort();
  }, [filters, q, page, reloadKey]);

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
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setSyncing(false);
    }
  }

  async function unlink(id) {
    try {
      await sendJson(`/api/transactions/${id}/unlink`);
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    }
  }

  async function removeCash() {
    setDeleting(true);
    try {
      await sendJson(`/api/transactions/${deleteTarget.id}`, undefined, "DELETE");
      setDeleteTarget(null);
      reload();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  function onCategorySaved({ similarUpdated }) {
    setEditTxn(null);
    setNotice({
      type: "ok",
      text:
        similarUpdated > 0
          ? `Category updated. ${similarUpdated} similar transaction${similarUpdated === 1 ? "" : "s"} also changed, and future imports will follow this rule.`
          : "Category updated.",
    });
    reload();
  }

  const data = state.status === "ok" ? state.data : null;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => setCashOpen(true)}>
          <Banknote className="h-4 w-4" /> Add cash entry
        </Button>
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
            <Labeled label="Category">
              <CategorySelect
                categories={categories}
                value={filters.category}
                onChange={(v) => setFilter("category", v)}
                autoLabel="All categories"
              />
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
                <option value="cash">Cash entry</option>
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

      {state.status === "loading" && (
        <Card>
          <CardContent className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </CardContent>
        </Card>
      )}

      {state.status === "error" && (
        <ErrorState title="Couldn't load transactions" message={state.message} onRetry={reload} />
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
                description="Import a bank statement CSV, sync demo data, or add a cash entry."
                action={<ButtonLink href="/transactions/import">Import statement</ButtonLink>}
              />
            )
          ) : (
            <Card className={cn(state.refreshing && "opacity-60 transition-opacity")}>
              <Table>
                <THead>
                  <TR>
                    <TH>Date</TH>
                    <TH>Description</TH>
                    <TH>Account</TH>
                    <TH>Category</TH>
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
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {t.merchant && <span className="text-xs text-slate-500">{t.merchant}</span>}
                          {t.channel !== "OTHER" && <Badge>{t.channel}</Badge>}
                          {t.isInternalTransfer && <Badge variant="brand">Internal transfer</Badge>}
                          {t.source === "demo" && <DemoBadge />}
                        </div>
                      </TD>
                      <TD className="whitespace-nowrap text-slate-500">{t.accountLabel}</TD>
                      <TD className="whitespace-nowrap">
                        <button
                          onClick={() => setEditTxn(t)}
                          title="Change category"
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-medium hover:ring-2 hover:ring-brand-200",
                            t.category === "uncategorized" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"
                          )}
                        >
                          {catName[t.category] ?? "Uncategorized"}
                        </button>
                      </TD>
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
                      <TD className="whitespace-nowrap text-right">
                        {t.isInternalTransfer && (
                          <button onClick={() => unlink(t.id)} className="text-xs font-medium text-brand-600 hover:underline">
                            Not a transfer
                          </button>
                        )}
                        {t.source === "cash" && (
                          <button onClick={() => setDeleteTarget(t)} className="text-xs font-medium text-red-600 hover:underline">
                            Delete
                          </button>
                        )}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>

              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
                <span className="text-slate-500">Page {data.page} of {pages}</span>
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

      <Modal open={Boolean(editTxn)} onClose={() => setEditTxn(null)} title="Change category">
        {editTxn && (
          <CategoryChangeForm
            transaction={editTxn}
            categories={categories}
            onCancel={() => setEditTxn(null)}
            onSaved={onCategorySaved}
          />
        )}
      </Modal>

      <Modal open={cashOpen} onClose={() => setCashOpen(false)} title="Add cash entry">
        <CashEntryForm
          categories={categories}
          onCancel={() => setCashOpen(false)}
          onSaved={() => {
            setCashOpen(false);
            setNotice({ type: "ok", text: "Cash entry added." });
            reload();
          }}
        />
      </Modal>

      <Modal open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Delete this cash entry?">
        <p className="mb-4 text-sm text-slate-600">
          “{deleteTarget?.narration}” will be removed from your records. This can&apos;t be undone.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button variant="danger" loading={deleting} onClick={removeCash}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}