"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/Table";
import { sendJson } from "@/lib/client-api";

const GROUPS = [
  ["expense", "Spending"],
  ["income", "Income"],
  ["other", "Other"],
];

export default function CategoriesManager({ categories, rules, stats }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [kind, setKind] = useState("expense");
  const [nameError, setNameError] = useState("");
  const [adding, setAdding] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [recategorizing, setRecategorizing] = useState(false);
  const [notice, setNotice] = useState(null);

  const catName = Object.fromEntries(categories.map((c) => [c.key, c.name]));
  const categorized = stats.total - stats.uncategorized;

  async function add(e) {
    e.preventDefault();
    setAdding(true);
    setNameError("");
    try {
      await sendJson("/api/categories", { name, kind });
      setName("");
      router.refresh();
    } catch (err) {
      setNameError(err.fields?.name || err.message);
    } finally {
      setAdding(false);
    }
  }

  async function remove() {
    setDeleting(true);
    try {
      await sendJson(`/api/categories/${deleteTarget.key}`, undefined, "DELETE");
      setDeleteTarget(null);
      router.refresh();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  async function removeRule(id) {
    try {
      await sendJson(`/api/categories/rules/${id}`, undefined, "DELETE");
      router.refresh();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    }
  }

  async function recategorize() {
    setRecategorizing(true);
    setNotice(null);
    try {
      const r = await sendJson("/api/categories/recategorize");
      setNotice({ type: "ok", text: `Checked ${r.scanned} transactions. Categories you set by hand were kept.` });
      router.refresh();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setRecategorizing(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      {notice && (
        <p
          role="status"
          className={`rounded-lg border px-3 py-2 text-sm ${
            notice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {notice.text}
        </p>
      )}

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold">
              {categorized} of {stats.total} transactions categorized
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              New transactions are categorized automatically. Run this after changing rules, or to categorize
              transactions imported before this feature existed. Categories you chose by hand are never changed.
            </p>
          </div>
          <Button loading={recategorizing} onClick={recategorize}>Re-categorize all</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Categories</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {GROUPS.map(([k, label]) => (
            <div key={k}>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
              <div className="flex flex-wrap gap-2">
                {categories.filter((c) => c.kind === k).map((c) =>
                  c.custom ? (
                    <span key={c.key} className="inline-flex items-center gap-1 rounded-full bg-brand-100 py-0.5 pl-2.5 pr-1 text-xs font-medium text-brand-700">
                      {c.name}
                      <button
                        onClick={() => setDeleteTarget(c)}
                        aria-label={`Delete ${c.name}`}
                        className="rounded-full p-0.5 hover:bg-brand-200"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ) : (
                    <Badge key={c.key}>{c.name}</Badge>
                  )
                )}
              </div>
            </div>
          ))}

          <form onSubmit={add} className="flex flex-wrap items-start gap-2 border-t border-slate-100 pt-4" noValidate>
            <div className="min-w-48 flex-1">
              <Input
                name="categoryName"
                placeholder="New category, e.g. Pets"
                aria-label="New category name"
                value={name}
                onChange={(e) => { setName(e.target.value); setNameError(""); }}
                error={nameError}
                maxLength={40}
              />
            </div>
            <select
              aria-label="Category type"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="expense">Spending</option>
              <option value="income">Income</option>
              <option value="other">Other</option>
            </select>
            <Button type="submit" loading={adding}>Add category</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Your rules</CardTitle></CardHeader>
        <CardContent>
          {rules.length === 0 ? (
            <p className="text-sm text-slate-500">
              No rules yet. When you change a transaction&apos;s category and tick “apply to all similar”, the rule
              appears here.
            </p>
          ) : (
            <>
              <Table>
                <THead>
                  <TR>
                    <TH>Merchant</TH>
                    <TH>Applies to</TH>
                    <TH>Category</TH>
                    <TH />
                  </TR>
                </THead>
                <TBody>
                  {rules.map((r) => (
                    <TR key={r.id}>
                      <TD className="font-medium">{r.merchantName}</TD>
                      <TD>{r.direction === "DEBIT" ? "Money out" : "Money in"}</TD>
                      <TD>{catName[r.categoryKey] ?? "Deleted category"}</TD>
                      <TD className="text-right">
                        <button onClick={() => removeRule(r.id)} className="text-xs font-medium text-red-600 hover:underline">
                          Delete
                        </button>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              <p className="mt-3 text-xs text-slate-500">
                Deleting a rule doesn&apos;t change transactions already categorized. It only stops it applying to new ones.
              </p>
            </>
          )}
        </CardContent>
      </Card>

      <Modal open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Delete this category?">
        <p className="mb-4 text-sm text-slate-600">
          Transactions in “{deleteTarget?.name}” will become Uncategorized, and rules pointing to it are removed.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button variant="danger" loading={deleting} onClick={remove}>Delete category</Button>
        </div>
      </Modal>
    </div>
  );
}