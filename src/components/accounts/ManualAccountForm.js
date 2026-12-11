"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { sendJson } from "@/lib/client-api";
import { BANK_SUGGESTIONS } from "@/lib/bankSuggestions";

export default function ManualAccountForm({ account, defaultHolder, onSaved, onCancel }) {
  const editing = Boolean(account);
  const [values, setValues] = useState({
    bankName: account?.bankName ?? "",
    accountType: account?.accountType ?? "SAVINGS",
    last4: account?.last4 ?? "",
    holderName: account?.holderName ?? defaultHolder ?? "",
    balance: account ? (account.balancePaise / 100).toFixed(2) : "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  const onChange = (e) => {
    let { name, value } = e.target;
    if (name === "last4") value = value.replace(/\D/g, "").slice(0, 4);
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((er) => ({ ...er, [name]: undefined }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    setFormError("");
    try {
      if (editing) await sendJson(`/api/accounts/${account.id}`, values, "PATCH");
      else await sendJson("/api/accounts", values);
      onSaved();
    } catch (err) {
      setErrors(err.fields || {});
      if (!err.fields || Object.keys(err.fields).length === 0) setFormError(err.message);
    } finally {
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

      <Input
        label="Bank name"
        name="bankName"
        list="bank-suggestions"
        autoComplete="off"
        hint="Pick a suggestion or type your own bank's name."
        value={values.bankName}
        onChange={onChange}
        error={errors.bankName}
        required
      />
      <datalist id="bank-suggestions">
        {BANK_SUGGESTIONS.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      <div>
        <label htmlFor="accountType" className="mb-1.5 block text-sm font-medium text-slate-700">
          Account type
        </label>
        <select
          id="accountType"
          name="accountType"
          value={values.accountType}
          onChange={onChange}
          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-brand-500"
        >
          <option value="SAVINGS">Savings</option>
          <option value="CURRENT">Current</option>
        </select>
      </div>

      <Input
        label="Last 4 digits of account number"
        name="last4"
        inputMode="numeric"
        maxLength={4}
        placeholder="1234"
        hint="We never store the full account number."
        value={values.last4}
        onChange={onChange}
        error={errors.last4}
        required
      />
      <Input label="Account holder" name="holderName" value={values.holderName}
        onChange={onChange} error={errors.holderName} required />
      <Input
        label="Current balance (₹)"
        name="balance"
        inputMode="decimal"
        placeholder="25000.00"
        hint="Use a minus sign for an overdraft. You can update this any time."
        value={values.balance}
        onChange={onChange}
        error={errors.balance}
        required
      />

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={loading}>{editing ? "Save changes" : "Add account"}</Button>
      </div>
    </form>
  );
}