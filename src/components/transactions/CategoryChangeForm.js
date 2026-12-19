"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { sendJson } from "@/lib/client-api";
import { formatINR } from "@/lib/money";
import CategorySelect from "./CategorySelect";

export default function CategoryChangeForm({ transaction: t, categories, onCancel, onSaved }) {
  const [category, setCategory] = useState(t.category);
  const [apply, setApply] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setLoading(true);
    setError("");
    try {
      const result = await sendJson(`/api/transactions/${t.id}`, { category, applyToSimilar: apply && Boolean(t.merchant) }, "PATCH");
      onSaved(result);
    } catch (err) {
      setError(err.fields?.category || err.message);
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
        <p className="truncate font-medium" title={t.narration}>{t.narration}</p>
        <p className="text-xs text-slate-500">
          {t.direction === "CREDIT" ? "+" : "−"}{formatINR(t.amountPaise)}
          {t.merchant && ` · Merchant: ${t.merchant}`}
        </p>
      </div>

      <label className="block text-sm font-medium text-slate-700">
        <span className="mb-1.5 block">Category</span>
        <CategorySelect categories={categories} value={category} onChange={setCategory} />
      </label>

      {t.merchant ? (
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" className="mt-1" checked={apply} onChange={(e) => setApply(e.target.checked)} />
          <span>
            Apply to all {t.direction === "CREDIT" ? "incoming" : "outgoing"} <b>{t.merchant}</b> transactions,
            including future imports.
          </span>
        </label>
      ) : (
        <p className="text-xs text-slate-500">
          No merchant was recognized for this transaction, so this change applies to it only.
        </p>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button loading={loading} onClick={save}>Save</Button>
      </div>
    </div>
  );
}