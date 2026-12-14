"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Stat } from "@/components/ui/Stat";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/Table";
// import { sendForm } from "@/lib/client-api";
import { sendForm } from "@/lib/client-api";
import { formatTxnDate } from "@/lib/format";
import { MAX_FILE_BYTES, DATE_FORMATS, AMOUNT_MODES } from "@/modules/ingestion/constants";

const selectClass =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-brand-500";
const str = (v) => (v == null ? "" : String(v));
const num = (v) => (v === "" ? null : Number(v));

function ColumnSelect({ label, value, onChange, headers, optional }) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      <span className="mb-1.5 block">
        {label}
        {optional && <span className="font-normal text-slate-400"> (optional)</span>}
      </span>
      <select className={selectClass} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{optional ? "None" : "Select a column"}</option>
        {headers.map((h, i) => (
          <option key={i} value={String(i)}>
            {h || `Column ${i + 1}`}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function ImportWizard({ accounts }) {
  const router = useRouter();
  const [step, setStep] = useState("select");
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [mapping, setMapping] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const setM = (key) => (value) => setMapping((m) => ({ ...m, [key]: value }));

  async function onPreview(e) {
    e.preventDefault();
    setError("");
    if (!file) return setError("Choose a CSV file first.");
    if (file.size > MAX_FILE_BYTES) return setError("File is too large. The limit is 2 MB.");

    setLoading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const data = await sendForm("/api/import/preview", body);
      const s = data.suggested;
      setPreview(data);
      setMapping({
        dateFormat: s.dateFormat,
        date: str(s.date),
        description: str(s.description),
        amountMode: s.amountMode ?? "split",
        debit: str(s.debit),
        credit: str(s.credit),
        amount: str(s.amount),
        type: str(s.type),
        balance: str(s.balance),
        reference: str(s.reference),
      });
      setStep("map");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }


  async function onImport() {
    setError("");
    const m = mapping;
    if (m.date === "" || m.description === "") return setError("Choose the date and description columns.");
    if (m.amountMode === "split" && (m.debit === "" || m.credit === "")) return setError("Choose the debit and credit columns.");
    if (m.amountMode !== "split" && m.amount === "") return setError("Choose the amount column.");
    if (m.amountMode === "typed" && m.type === "") return setError("Choose the Dr/Cr column.");

    setLoading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("accountId", accountId);
      body.append(
        "mapping",
        JSON.stringify({
          dateFormat: m.dateFormat,
          date: num(m.date),
          description: num(m.description),
          amountMode: m.amountMode,
          debit: m.amountMode === "split" ? num(m.debit) : null,
          credit: m.amountMode === "split" ? num(m.credit) : null,
          amount: m.amountMode !== "split" ? num(m.amount) : null,
          type: m.amountMode === "typed" ? num(m.type) : null,
          balance: num(m.balance),
          reference: num(m.reference),
        })
      );
      setResult(await sendForm("/api/import/commit", body));
      setStep("done");
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function restart() {
    setStep("select");
    setFile(null);
    setPreview(null);
    setMapping(null);
    setResult(null);
    setError("");
  }

  const errorBox = error && (
    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
      {error}
    </p>
  );

  if (step === "select") {
    return (
      <form onSubmit={onPreview} className="max-w-2xl space-y-4">
        <Card>
          <CardContent className="space-y-4">
            <h2 className="text-sm font-semibold">1. Choose account and file</h2>
            <label className="block text-sm font-medium text-slate-700">
              <span className="mb-1.5 block">Import into</span>
              <select className={selectClass} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              <span className="mb-1.5 block">Bank statement (CSV, up to 2 MB)</span>
              <input
                type="file"
                accept=".csv,.txt,text/csv"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-brand-700 hover:file:bg-brand-100"
              />
            </label>
            <p className="text-xs text-slate-500">
              The file is read on our server only to import it. It is not stored. We never need your bank
              login, PIN or OTP.
            </p>
            {errorBox}
            <Button type="submit" loading={loading}>
              Preview file
            </Button>
          </CardContent>
        </Card>
      </form>
    );
  }

  if (step === "map") {
    const headers = preview.headers;
    return (
      <div className="max-w-3xl space-y-4">
        <Card>
          <CardContent className="space-y-3">
            <h2 className="text-sm font-semibold">
              2. Check the columns{" "}
              <span className="font-normal text-slate-500">({preview.totalRows} rows found)</span>
            </h2>
            <p className="text-xs text-slate-500">We guessed the columns from your file. Correct anything that looks wrong.</p>
            <Table>
              <THead>
                <TR>
                  {headers.map((h, i) => (
                    <TH key={i}>{h || `Column ${i + 1}`}</TH>
                  ))}
                </TR>
              </THead>
              <TBody>
                {preview.sampleRows.map((r, ri) => (
                  <TR key={ri}>
                    {headers.map((_, ci) => (
                      <TD key={ci} className="whitespace-nowrap text-xs">
                        {r[ci] ?? ""}
                      </TD>
                    ))}
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <ColumnSelect label="Date column" value={mapping.date} onChange={setM("date")} headers={headers} />
              <label className="block text-sm font-medium text-slate-700">
                <span className="mb-1.5 block">Date format</span>
                <select className={selectClass} value={mapping.dateFormat} onChange={(e) => setM("dateFormat")(e.target.value)}>
                  {Object.entries(DATE_FORMATS).map(([id, f]) => (
                    <option key={id} value={id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
              <ColumnSelect label="Description column" value={mapping.description} onChange={setM("description")} headers={headers} />
            </div>

            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-medium text-slate-700">How are amounts shown?</legend>
              {AMOUNT_MODES.map((m) => (
                <label key={m.id} className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="radio"
                    name="amountMode"
                    checked={mapping.amountMode === m.id}
                    onChange={() => setM("amountMode")(m.id)}
                  />
                  {m.label}
                </label>
              ))}
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-3">
              {mapping.amountMode === "split" ? (
                <>
                  <ColumnSelect label="Debit / withdrawal column" value={mapping.debit} onChange={setM("debit")} headers={headers} />
                  <ColumnSelect label="Credit / deposit column" value={mapping.credit} onChange={setM("credit")} headers={headers} />
                </>
              ) : (
                <ColumnSelect label="Amount column" value={mapping.amount} onChange={setM("amount")} headers={headers} />
              )}
              {mapping.amountMode === "typed" && (
                <ColumnSelect label="Dr/Cr column" value={mapping.type} onChange={setM("type")} headers={headers} />
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <ColumnSelect optional label="Balance column" value={mapping.balance} onChange={setM("balance")} headers={headers} />
              <ColumnSelect optional label="Reference column" value={mapping.reference} onChange={setM("reference")} headers={headers} />
            </div>

            {errorBox}
            <div className="flex gap-2">
              <Button loading={loading} onClick={onImport}>
                Import {preview.totalRows} rows
              </Button>
              <Button variant="secondary" disabled={loading} onClick={restart}>
                Start over
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-4">
      <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        Import finished for {result.fileName}
        {result.dateFrom && ` (${formatTxnDate(result.dateFrom)} to ${formatTxnDate(result.dateTo)})`}.
      </p>
      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Imported" value={result.imported} />
        <Stat label="Duplicates skipped" value={result.duplicates} />
        <Stat label="Invalid rows" value={result.invalid} />
        <Stat label="Transfers linked" value={result.transfersLinked} />
      </div>
      {result.invalidSamples.length > 0 && (
        <Card>
          <CardContent>
            <p className="mb-2 text-sm font-semibold">Rows we couldn&apos;t read</p>
            <ul className="list-inside list-disc text-sm text-slate-600">
              {result.invalidSamples.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      <div className="flex gap-2">
        <ButtonLink href="/transactions">View transactions</ButtonLink>
        <Button variant="secondary" onClick={restart}>
          Import another file
        </Button>
      </div>
      <p className="text-xs text-slate-500">
        Your account balance isn&apos;t changed<Link href="/accounts" className="underline">Accounts</Link> page if needed.
      </p>
    </div>
  );
}