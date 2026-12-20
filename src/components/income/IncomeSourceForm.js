"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { sendJson } from "@/lib/client-api";
import { INCOME_TYPES } from "@/modules/cashflow/constants";

const selectClass =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-brand-500";

export default function IncomeSourceForm({ source, initial, merchantOptions, onCancel, onSaved }) {
  const editing = Boolean(source);
  const seed = source ?? initial ?? {};

  const [values, setValues] = useState({
    name: seed.name ?? "",
    type: seed.type ?? "salary",
    expectedAmount: seed.expectedPaise ? (seed.expectedPaise / 100).toFixed(2) : "",
    expectedDay: seed.expectedDay ? String(seed.expectedDay) : "",
    matchKey: seed.matchKey ?? "",
    active: seed.active ?? true,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  const options = useMemo(() => {
    const map = new Map(merchantOptions.map((o) => [o.key, o.name]));
    if (seed.matchKey && !map.has(seed.matchKey)) map.set(seed.matchKey, seed.matchName ?? seed.matchKey);
    return [...map].map(([key, name]) => ({ key, name }));
  }, [merchantOptions, seed.matchKey, seed.matchName]);

  const set = (name) => (e) => {
    const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((er) => ({ ...er, [name]: undefined }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    setFormError("");
    const payload = {
      ...values,
      matchName: options.find((o) => o.key === values.matchKey)?.name ?? "",
    };
    try {
      if (editing) await sendJson(`/api/income-sources/${source.id}`, payload, "PATCH");
      else await sendJson("/api/income-sources", payload);
      onSaved();
    } catch (err) {
      setErrors(err.fields || {});
      if (!err.fields || Object.keys(err.fields).length === 0) setFormError(err.message);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {formError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </p>
      )}

      <Input label="Name" name="name" placeholder="Salary from Acme" value={values.name}
        onChange={set("name")} error={errors.name} maxLength={60} required />

      <label className="block text-sm font-medium text-slate-700">
        <span className="mb-1.5 block">Type</span>
        <select className={selectClass} value={values.type} onChange={set("type")}>
          {INCOME_TYPES.map((t) => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </select>
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Expected amount per month (₹)" name="expectedAmount" inputMode="decimal"
          placeholder="85000.00" value={values.expectedAmount} onChange={set("expectedAmount")}
          error={errors.expectedAmount} required />
        <Input label="Usual day of month" name="expectedDay" inputMode="numeric" placeholder="1"
          hint="Optional." value={values.expectedDay} onChange={set("expectedDay")} error={errors.expectedDay} />
      </div>

      <div>
        <label htmlFor="matchKey" className="mb-1.5 block text-sm font-medium text-slate-700">
          Track from transactions
        </label>
        <select id="matchKey" className={selectClass} value={values.matchKey} onChange={set("matchKey")}>
          <option value="">Don&apos;t track (enter expected amount only)</option>
          {options.map((o) => (
            <option key={o.key} value={o.key}>{o.name}</option>
          ))}
        </select>
        <p className="mt-1 text-xs text-slate-500">
          Pick the sender who pays you and each month shows whether it arrived.
        </p>
        {errors.matchKey && <p className="mt-1 text-xs text-red-600">{errors.matchKey}</p>}
      </div>

      {editing && (
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={values.active} onChange={set("active")} />
          Active (untick to pause this source)
        </label>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={loading}>{editing ? "Save changes" : "Add source"}</Button>
      </div>
    </form>
  );
}