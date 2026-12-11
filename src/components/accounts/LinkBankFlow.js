"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import ConsentCard from "@/components/consents/ConsentCard";
import { sendJson } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import { PURPOSES, DURATION_OPTIONS, RANGE_OPTIONS } from "@/modules/consents/constants";

const selectClass =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-brand-500";

export default function LinkBankFlow({ banks, blockedBankIds }) {
  const router = useRouter();
  const [selected, setSelected] = useState([]);
  const [purpose, setPurpose] = useState(PURPOSES[0]);
  const [durationMonths, setDurationMonths] = useState(6);
  const [dataRangeMonths, setDataRangeMonths] = useState(12);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [consent, setConsent] = useState(null);

  const toggle = (id) => {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    setErrors({});
  };

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    setFormError("");
    try {
      const data = await sendJson("/api/consents", {
        bankIds: selected,
        purpose,
        durationMonths,
        dataRangeMonths,
      });
      setConsent(data.consent);
      router.refresh();
    } catch (err) {
      setErrors(err.fields || {});
      if (!err.fields || Object.keys(err.fields).length === 0) setFormError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (consent) {
    return (
      <div className="max-w-2xl space-y-4">
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          In a real integration you would approve this in your bank or Account Aggregator app. In
          demo mode, approving below simulates that step and generates sample accounts.
        </p>
      
          <ConsentCard
  consent={consent}
  onDone={(action) => {
    setConsent(null); // always clear the old consent from the screen
    if (action === "approve") {
      router.replace("/accounts"); // navigate once, with no refresh racing it
    } else {
      router.refresh(); // rejected: stay here and reload the bank list
    }
  }}
/>
        
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="max-w-2xl space-y-6" noValidate>
      <Card>
        <CardContent className="space-y-3">
          <h2 className="text-sm font-semibold">1. Choose banks</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {banks.map((bank) => {
              const blocked = blockedBankIds.includes(bank.id);
              const on = selected.includes(bank.id);
              return (
                <button
                  key={bank.id}
                  type="button"
                  disabled={blocked}
                  onClick={() => toggle(bank.id)}
                  aria-pressed={on}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left text-sm transition",
                    on ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:bg-slate-50",
                    blocked && "cursor-not-allowed opacity-60 hover:bg-white"
                  )}
                >
                  <span className="font-medium">{bank.name}</span>
                  {blocked ? (
                    <Badge>Linked or pending</Badge>
                  ) : on ? (
                    <Check className="h-4 w-4 text-brand-600" />
                  ) : null}
                </button>
              );
            })}
          </div>
          {errors.bankIds && <p className="text-xs text-red-600">{errors.bankIds}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4">
          <h2 className="text-sm font-semibold">2. Consent terms</h2>
          <div>
            <label htmlFor="purpose" className="mb-1.5 block text-sm font-medium text-slate-700">Purpose</label>
            <select id="purpose" className={selectClass} value={purpose} onChange={(e) => setPurpose(e.target.value)}>
              {PURPOSES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="range" className="mb-1.5 block text-sm font-medium text-slate-700">History to share</label>
              <select id="range" className={selectClass} value={dataRangeMonths}
                onChange={(e) => setDataRangeMonths(Number(e.target.value))}>
                {RANGE_OPTIONS.map((m) => <option key={m} value={m}>Last {m} months</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="duration" className="mb-1.5 block text-sm font-medium text-slate-700">Consent valid for</label>
              <select id="duration" className={selectClass} value={durationMonths}
                onChange={(e) => setDurationMonths(Number(e.target.value))}>
                {DURATION_OPTIONS.map((m) => <option key={m} value={m}>{m} months</option>)}
              </select>
            </div>
          </div>
          {(errors.purpose || errors.durationMonths || errors.dataRangeMonths) && (
            <p className="text-xs text-red-600">Check the consent terms and try again.</p>
          )}
        </CardContent>
      </Card>

      {formError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </p>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" loading={loading}>Request consent</Button>
        <p className="text-xs text-slate-500">
          Demo mode: no real bank is contacted. We never ask for banking passwords, PINs or OTPs.
        </p>
      </div>
    </form>
  );
}