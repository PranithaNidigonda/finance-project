"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import IncomeSourceForm from "./IncomeSourceForm";
import { sendJson } from "@/lib/client-api";
import { formatINR } from "@/lib/money";
import { formatTxnDate } from "@/lib/format";
import { INCOME_TYPES } from "@/modules/cashflow/constants";

const STATUS = {
  received: { label: "Received", variant: "success" },
  partial: { label: "Partly received", variant: "warning" },
  upcoming: { label: "Expected later", variant: "neutral" },
  missing: { label: "Not received", variant: "danger" },
  untracked: { label: "Not tracked", variant: "neutral" },
  inactive: { label: "Paused", variant: "neutral" },
};
const TYPE_LABEL = Object.fromEntries(INCOME_TYPES.map((t) => [t.id, t.label]));

export default function IncomeSources({ sources, detected, merchantOptions }) {
  const router = useRouter();
  const [modal, setModal] = useState(null); // { source?, initial? }
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setDeleting(true);
    setError("");
    try {
      await sendJson(`/api/income-sources/${deleteTarget.id}`, undefined, "DELETE");
      setDeleteTarget(null);
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {detected.length > 0 && (
        <Card className="border-brand-200 bg-brand-50/40">
          <CardHeader>
            <CardTitle>We noticed regular income</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {detected.map((d) => (
              <div key={d.key} className="flex flex-wrap items-center gap-3 rounded-lg bg-white px-3 py-2.5">
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">{d.name}</p>
                  <p className="text-xs text-slate-500">
                    About {formatINR(d.typicalPaise)} a month, seen in {d.months} months, usually around day{" "}
                    {d.typicalDay}. Last received {formatTxnDate(d.lastDate)}.
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() =>
                    setModal({
                      initial: {
                        name: d.name,
                        type: "salary",
                        expectedPaise: d.typicalPaise,
                        expectedDay: d.typicalDay,
                        matchKey: d.key,
                        matchName: d.name,
                      },
                    })
                  }
                >
                  Add as source
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex items-center justify-between gap-3">
          <CardTitle>Your income sources</CardTitle>
          <Button size="sm" onClick={() => setModal({})}>
            <Plus className="h-4 w-4" /> Add source
          </Button>
        </CardHeader>
        <CardContent>
          {sources.length === 0 ? (
            <p className="text-sm text-slate-500">
              Add your salary or other regular income. Linking it to a sender lets the app check each month
              whether it arrived.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {sources.map((s) => {
                const status = STATUS[s.status];
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold">{s.name}</p>
                        <Badge>{TYPE_LABEL[s.type]}</Badge>
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Expected {formatINR(s.expectedPaise)}
                        {s.expectedDay && ` around day ${s.expectedDay}`}
                        {s.receivedPaise != null && ` · received this month ${formatINR(s.receivedPaise)}`}
                        {s.matchName && ` · from ${s.matchName}`}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setModal({ source: s })}>
                        Edit
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => { setError(""); setDeleteTarget(s); }}>
                        Delete
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title={modal?.source ? "Edit income source" : "Add income source"}
      >
        {modal && (
          <IncomeSourceForm
            key={modal.source?.id ?? modal.initial?.matchKey ?? "new"}
            source={modal.source}
            initial={modal.initial}
            merchantOptions={merchantOptions}
            onCancel={() => setModal(null)}
            onSaved={() => {
              setModal(null);
              router.refresh();
            }}
          />
        )}
      </Modal>

      <Modal open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Delete this income source?">
        <p className="mb-4 text-sm text-slate-600">
          “{deleteTarget?.name}” will be removed. Your transactions are not affected.
        </p>
        {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button variant="danger" loading={deleting} onClick={remove}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}