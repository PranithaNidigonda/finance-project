"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { sendJson } from "@/lib/client-api";
import CategorySelect from "./CategorySelect";

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in your local time

export default function CashEntryForm({ categories, onCancel, onSaved }) {
  const [values, setValues] = useState(() => ({
    direction: "DEBIT",
    amount: "",
    date: today(),
    description: "",
    category: "",
  }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (name) => (valueOrEvent) => {
    const value = valueOrEvent?.target ? valueOrEvent.target.value : valueOrEvent;
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((er) => ({ ...er, [name]: undefined }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    setFormError("");
    try {
      await sendJson("/api/transactions", values);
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

      <label className="block text-sm font-medium text-slate-700">
        <span className="mb-1.5 block">Type</span>
        <select
          value={values.direction}
          onChange={set("direction")}
          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-brand-500"
        >
          <option value="DEBIT">Cash spent</option>
          <option value="CREDIT">Cash received</option>
        </select>
      </label>

      <Input label="Amount (₹)" name="amount" inputMode="decimal" placeholder="250.00"
        value={values.amount} onChange={set("amount")} error={errors.amount} required />
      <Input label="Date" name="date" type="date" max={today()}
        value={values.date} onChange={set("date")} error={errors.date} required />
      <Input label="What was it for?" name="description" placeholder="Auto fare to office"
        value={values.description} onChange={set("description")} error={errors.description} maxLength={120} required />

      <div>
        <label htmlFor="cash-category" className="mb-1.5 block text-sm font-medium text-slate-700">Category</label>
        <CategorySelect id="cash-category" categories={categories} value={values.category}
          onChange={set("category")} autoLabel="Detect automatically" />
        {errors.category && <p className="mt-1 text-xs text-red-600">{errors.category}</p>}
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={loading}>Add entry</Button>
      </div>
    </form>
  );
}