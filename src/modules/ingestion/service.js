import { BankAccount } from "@/modules/accounts/account.model";
import { Consent } from "@/modules/consents/consent.model";
import { Transaction } from "@/modules/transactions/transaction.model";
import {
  insertNewTransactions,
  detectInternalTransfers,
  releasePartners,
} from "@/modules/transactions/service";
import { detectChannel, extractReference } from "@/modules/transactions/channel";
import { generateDemoTransactions } from "@/integrations/aa/demoTransactions";
import { ImportJob } from "./importJob.model";
import { MAX_FILE_BYTES } from "./constants";
import { parseCsvText, splitStatement, suggestMapping, detectDateFormat, rowsToTransactions } from "./csv";
import { ApiError } from "@/lib/errors";

const DAY_MS = 86_400_000;
const iso = (d) => (d ? new Date(d).toISOString() : null);

/* ------------------------------ uploads ------------------------------ */

export async function readForm(request) {
  try {
    return await request.formData();
  } catch {
    throw new ApiError(400, "Upload a CSV file.");
  }
}

export async function readUploadedCsv(form) {
  const file = form.get("file");
  if (!file || typeof file === "string" || typeof file.text !== "function") {
    throw new ApiError(400, "Choose a CSV file to upload.");
  }
  if (file.size === 0) throw new ApiError(400, "That file is empty.");
  if (file.size > MAX_FILE_BYTES) throw new ApiError(413, "File is too large. The limit is 2 MB.");

  const text = await file.text();
  if (text.startsWith("%PDF")) {
    throw new ApiError(400, "This looks like a PDF. PDF import arrives in a later phase. For now, export a CSV from your bank.");
  }
  if (text.includes("\u0000") || text.startsWith("PK")) {
    throw new ApiError(400, "This isn't a CSV file. If it's an Excel file, save it as CSV first.");
  }
  return { text, fileName: String(file.name || "statement.csv").slice(0, 120) };
}

/* ------------------------------ CSV import ------------------------------ */

export function previewCsv(text) {
  const { headers, dataRows } = splitStatement(parseCsvText(text));
  const suggested = suggestMapping(headers);
  const dateSamples = dataRows
    .slice(0, 50)
    .map((r) => r[suggested.date ?? 0] ?? "")
    .filter(Boolean);
  suggested.dateFormat = detectDateFormat(dateSamples);

  return {
    headers: headers.slice(0, 40),
    sampleRows: dataRows.slice(0, 5).map((r) => r.slice(0, 40)),
    totalRows: dataRows.length,
    suggested,
  };
}

export async function importCsv({ userId, accountId, fileName, text, mapping }) {
  // Only manual accounts accept statements, so real data never mixes with demo data.
  const account = await BankAccount.findOne({ _id: accountId, userId, status: "ACTIVE", source: "manual" }).lean();
  if (!account) throw new ApiError(404, "Choose one of your manual accounts.");

  const { dataRows } = splitStatement(parseCsvText(text));
  const { transactions, invalid } = rowsToTransactions(dataRows, mapping);

  if (transactions.length === 0) {
    const why = invalid[0] ? ` First problem: row ${invalid[0].line}, ${invalid[0].reason}.` : "";
    throw new ApiError(400, `No valid transactions found. Check the column choices and date format.${why}`);
  }

  const job = await ImportJob.create({
    userId,
    accountId,
    fileName,
    rows: dataRows.length,
    invalidCount: invalid.length,
    invalidSamples: invalid.slice(0, 5).map((i) => `Row ${i.line}: ${i.reason}`),
  });

  let outcome;
  try {
    outcome = await insertNewTransactions({
      userId,
      accountId,
      source: "csv",
      importJobId: job._id,
      transactions,
    });
  } catch (err) {
    await Transaction.deleteMany({ userId, importJobId: job._id });
    await job.deleteOne();
    throw err;
  }

  const transfersLinked =
    outcome.inserted > 0 ? await detectInternalTransfers(userId, outcome.minDate, outcome.maxDate) : 0;

  job.status = "COMPLETED";
  job.imported = outcome.inserted;
  job.duplicates = outcome.duplicates;
  job.transfersLinked = transfersLinked;
  job.dateFrom = outcome.minDate;
  job.dateTo = outcome.maxDate;
  await job.save();

  return {
    jobId: String(job._id),
    fileName,
    rows: dataRows.length,
    imported: outcome.inserted,
    duplicates: outcome.duplicates,
    invalid: invalid.length,
    invalidSamples: job.invalidSamples,
    transfersLinked,
    dateFrom: iso(outcome.minDate),
    dateTo: iso(outcome.maxDate),
  };
}

export async function undoImport(userId, jobId) {
  const job = await ImportJob.findOne({ _id: jobId, userId });
  if (!job) throw new ApiError(404, "Import not found.");

  const ids = await Transaction.distinct("_id", { userId, importJobId: job._id });
  await releasePartners(userId, ids);
  await Transaction.deleteMany({ userId, importJobId: job._id });
  await job.deleteOne();
  return ids.length;
}

export async function listRecentImports(userId) {
  const jobs = await ImportJob.find({ userId, status: "COMPLETED" }).sort({ createdAt: -1 }).limit(10).lean();
  const accounts = await BankAccount.find({ userId }).select("bankName last4").lean();
  const labels = Object.fromEntries(accounts.map((a) => [String(a._id), `${a.bankName} ••${a.last4}`]));

  return jobs.map((j) => ({
    id: String(j._id),
    fileName: j.fileName,
    accountLabel: labels[String(j.accountId)] ?? "Removed account",
    createdAt: iso(j.createdAt),
    imported: j.imported,
    duplicates: j.duplicates,
    invalid: j.invalidCount,
    transfersLinked: j.transfersLinked,
    dateFrom: iso(j.dateFrom),
    dateTo: iso(j.dateTo),
  }));
}

export async function getManualAccountOptions(userId) {
  const accounts = await BankAccount.find({ userId, source: "manual", status: "ACTIVE" })
    .sort({ createdAt: 1 })
    .lean();
  return accounts.map((a) => ({ id: String(a._id), label: `${a.bankName} ••${a.last4}` }));
}

/* ------------------------------ demo sync ------------------------------ */

export async function syncDemoTransactions(userId) {
  const accounts = await BankAccount.find({ userId, status: "ACTIVE", source: "demo" }).sort({ _id: 1 }).lean();
  if (accounts.length === 0) {
    throw new ApiError(409, "Link a demo bank first (Accounts → Try demo linking), then sync.");
  }

  const consents = await Consent.find({ _id: { $in: accounts.map((a) => a.consentId) } })
    .select("dataRangeFrom")
    .lean();

  const now = new Date();
  const toMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  let fromMs = toMs - 90 * DAY_MS;
  for (const c of consents) {
    if (c.dataRangeFrom) {
      const d = new Date(c.dataRangeFrom);
      fromMs = Math.max(fromMs, Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    }
  }

  const generated = generateDemoTransactions({
    accounts: accounts.map((a) => ({ id: String(a._id), last4: a.last4 })),
    fromMs,
    toMs,
  });

  let inserted = 0;
  let duplicates = 0;
  for (const account of accounts) {
    const transactions = (generated[String(account._id)] ?? []).map((t) => ({
      ...t,
      channel: detectChannel(t.narration),
      ...(extractReference(t.narration) ? { reference: extractReference(t.narration) } : {}),
    }));
    const outcome = await insertNewTransactions({
      userId,
      accountId: account._id,
      source: "demo",
      transactions,
    });
    inserted += outcome.inserted;
    duplicates += outcome.duplicates;
  }

  const transfersLinked = await detectInternalTransfers(userId, new Date(fromMs), new Date(toMs));
  return { accounts: accounts.length, inserted, duplicates, transfersLinked };
}