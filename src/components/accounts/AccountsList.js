"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Landmark } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import ManualAccountForm from "./ManualAccountForm";
import { sendJson } from "@/lib/client-api";
import { formatINR } from "@/lib/money";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function AccountsList({ accounts, totalPaise, defaultHolder }) {
  const router = useRouter();
  const [removeTarget, setRemoveTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setLoading(true);
    setError("");
    try {
      await sendJson(`/api/accounts/${removeTarget.id}`, undefined, "DELETE");
      setRemoveTarget(null);
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="space-y-3">
        {accounts.map((a) => {
          const active = a.status === "ACTIVE";
          const manual = a.source === "manual";
          const share =
            active && totalPaise > 0
              ? Math.max(0, Math.round((a.balancePaise / totalPaise) * 100))
              : 0;

          return (
            <Card key={a.id} className={cn(!active && "bg-slate-50")}>
              <CardContent>
                <div className="flex flex-wrap items-center gap-4">
                  <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <Landmark className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{a.bankName}</p>
                      {a.source === "demo" && <DemoBadge />}
                      {manual && <Badge variant="brand">Manual</Badge>}
                      {!active && <Badge>Disconnected</Badge>}
                    </div>
                    <p className="text-xs text-slate-500">
                      {a.accountType === "SAVINGS" ? "Savings" : "Current"} · ••••{a.last4} · {a.holderName}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={cn("text-lg font-semibold", !active && "text-slate-400")}>
                      {formatINR(a.balancePaise)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {manual ? "Balance updated" : "Updated"} {formatDateTime(a.lastSyncedAt)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {active && (
                    <>
                      <div className="h-1.5 min-w-24 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-brand-500" style={{ width: `${share}%` }} />
                      </div>
                      <span className="text-xs text-slate-500">{share}% of total</span>
                    </>
                  )}
                  <div className="ml-auto flex items-center gap-2">
                    {active && !manual && (
                      <Link href="/consents" className="text-xs font-medium text-brand-600 hover:underline">
                        Manage consent
                      </Link>
                    )}
                    {!active && (
                      <Link href="/accounts/link" className="inline-flex h-8 items-center rounded-lg px-3 text-sm font-medium text-brand-600 hover:bg-brand-50">
                        Link again
                      </Link>
                    )}
                    {manual && (
                      <Button variant="secondary" size="sm" onClick={() => setEditTarget(a)}>
                        Edit
                      </Button>
                    )}
                    {(manual || !active) && (
                      <Button variant="secondary" size="sm" onClick={() => { setError(""); setRemoveTarget(a); }}>
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Modal open={Boolean(editTarget)} onClose={() => setEditTarget(null)} title="Edit account">
        {editTarget && (
          <ManualAccountForm
            account={editTarget}
            defaultHolder={defaultHolder}
            onCancel={() => setEditTarget(null)}
            onSaved={() => {
              setEditTarget(null);
              router.refresh();
            }}
          />
        )}
      </Modal>

      <Modal open={Boolean(removeTarget)} onClose={() => setRemoveTarget(null)} title="Remove this account?">
        <p className="mb-4 text-sm text-slate-600">
          {removeTarget?.bankName} (••••{removeTarget?.last4}) will be deleted from your records. This
          cannot be undone.
        </p>
        {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setRemoveTarget(null)}>Cancel</Button>
          <Button variant="danger" loading={loading} onClick={remove}>Remove account</Button>
        </div>
      </Modal>
    </>
  );
}