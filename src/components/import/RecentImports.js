"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { sendJson } from "@/lib/client-api";
import { formatDateTime, formatTxnDate } from "@/lib/format";

export default function RecentImports({ jobs }) {
  const router = useRouter();
  const [target, setTarget] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function undo() {
    setLoading(true);
    setError("");
    try {
      await sendJson(`/api/import/jobs/${target.id}`, undefined, "DELETE");
      setTarget(null);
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
        {jobs.map((j) => (
          <Card key={j.id}>
            <CardContent className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{j.fileName}</p>
                <p className="text-xs text-slate-500">
                  {j.accountLabel} · {formatDateTime(j.createdAt)}
                  {j.dateFrom && ` · ${formatTxnDate(j.dateFrom)} to ${formatTxnDate(j.dateTo)}`}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {j.imported} imported · {j.duplicates} duplicates · {j.invalid} invalid · {j.transfersLinked} transfers linked
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => { setError(""); setTarget(j); }}>
                Undo import
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal open={Boolean(target)} onClose={() => setTarget(null)} title="Undo this import?">
        <p className="mb-4 text-sm text-slate-600">
          The {target?.imported} transactions from {target?.fileName} will be deleted. You can import the file again later.
        </p>
        {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setTarget(null)}>Cancel</Button>
          <Button variant="danger" loading={loading} onClick={undo}>Undo import</Button>
        </div>
      </Modal>
    </>
  );
}