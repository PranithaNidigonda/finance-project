"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { sendJson } from "@/lib/client-api";
import { formatDate, formatDateTime } from "@/lib/format";

const STATUS = {
  PENDING: { label: "Awaiting approval", variant: "warning" },
  ACTIVE: { label: "Active", variant: "success" },
  REJECTED: { label: "Rejected", variant: "neutral" },
  REVOKED: { label: "Revoked", variant: "neutral" },
  EXPIRED: { label: "Expired", variant: "danger" },
};

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-3 gap-3 py-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="col-span-2 text-slate-800">{children}</dd>
    </div>
  );
}

export default function ConsentCard({ consent, onDone }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const status = STATUS[consent.status];

  async function act(action) {
    setBusy(action);
    setError("");
    try {
      await sendJson(`/api/consents/${consent.id}/${action}`);
      setConfirmRevoke(false);
      if (onDone) onDone(action);
      else router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  return (
    <Card>
      <CardContent>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold">
            {consent.banks.map((b) => b.name).join(", ")}
          </h3>
          <Badge variant={status.variant}>{status.label}</Badge>
          {consent.isDemo && <DemoBadge />}
        </div>

        <dl className="divide-y divide-slate-100">
          <Row label="Purpose">{consent.purpose}</Row>
          <Row label="Data requested">Balance and transaction history of deposit accounts</Row>
          <Row label="Data period">
            {consent.dataRangeFrom
              ? `${formatDate(consent.dataRangeFrom)} to ${formatDate(consent.dataRangeTo)}`
              : `Last ${consent.dataRangeMonths} months from approval`}
          </Row>
          <Row label="Consent valid">
            {consent.expiresAt
              ? `Until ${formatDate(consent.expiresAt)}`
              : `${consent.durationMonths} months from approval`}
          </Row>
          <Row label="Requested">{formatDateTime(consent.createdAt)}</Row>
          {consent.status === "PENDING" && (
            <Row label="Request expires">{formatDateTime(consent.requestExpiresAt)}</Row>
          )}
          {consent.revokedAt && <Row label="Revoked">{formatDateTime(consent.revokedAt)}</Row>}
        </dl>

        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        {consent.status === "PENDING" && (
          <div className="mt-4 space-y-2">
            <p className="text-xs text-slate-500">
              Your bank login, PIN and OTP are never requested. You can revoke access at any time.
            </p>
            <div className="flex gap-2">
              <Button loading={busy === "approve"} disabled={Boolean(busy)} onClick={() => act("approve")}>
                Approve
              </Button>
              <Button variant="secondary" loading={busy === "reject"} disabled={Boolean(busy)} onClick={() => act("reject")}>
                Reject
              </Button>
            </div>
          </div>
        )}

        {consent.status === "ACTIVE" && (
          <div className="mt-4">
            <Button variant="danger" size="sm" onClick={() => setConfirmRevoke(true)}>
              Revoke consent
            </Button>
          </div>
        )}
      </CardContent>

      <Modal open={confirmRevoke} onClose={() => setConfirmRevoke(false)} title="Revoke this consent?">
        <p className="mb-4 text-sm text-slate-600">
          Accounts linked through this consent will be disconnected and removed from your total
          balance. You can link them again later.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmRevoke(false)}>Cancel</Button>
          <Button variant="danger" loading={busy === "revoke"} onClick={() => act("revoke")}>
            Revoke consent
          </Button>
        </div>
      </Modal>
    </Card>
  );
}