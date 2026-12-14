import Papa from "papaparse";
import { ApiError } from "@/lib/errors";
import { DATE_FORMATS, MAX_ROWS } from "./constants";
import { detectChannel, extractReference } from "@/modules/transactions/channel";

const DAY_MS = 86_400_000;
const MAX_PAISE = 100_000_000_000; // ₹100 crore sanity limit
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DATE_HEADER = /date/i;
const DESC_HEADER = /narration|description|particulars|details|remarks/i;

const truncate = (s, n = 30) => (s.length > n ? `${s.slice(0, n)}…` : s);

export function parseCsvText(text) {
  const result = Papa.parse(text.replace(/^\uFEFF/, ""), { skipEmptyLines: "greedy" });
  const rows = result.data.map((r) => r.map((c) => String(c ?? "").trim()));
  if (rows.length < 2) throw new ApiError(400, "This file has no transaction rows.");
  return rows;
}

/** Banks often put account details above the table, so find the real header row. */
function findHeaderRow(rows) {
  const limit = Math.min(rows.length, 40);
  for (let i = 0; i < limit; i++) {
    const cells = rows[i];
    if (cells.filter(Boolean).length < 3) continue;
    const short = (c) => c.length > 0 && c.length <= 40;
    if (cells.some((c) => short(c) && DATE_HEADER.test(c)) && cells.some((c) => short(c) && DESC_HEADER.test(c))) {
      return i;
    }
  }
  return 0;
}

export function splitStatement(rows) {
  const headerRow = findHeaderRow(rows);
  const headers = rows[headerRow];
  const dataRows = rows.slice(headerRow + 1);
  if (dataRows.length === 0) throw new ApiError(400, "No transaction rows found below the header.");
  if (dataRows.length > MAX_ROWS) {
    throw new ApiError(400, `This file has ${dataRows.length} rows. The limit is ${MAX_ROWS}. Split it by date range and import the parts.`);
  }
  return { headers, dataRows };
}

export function suggestMapping(headers) {
  const idx = (re, skip = []) => headers.findIndex((h, i) => !skip.includes(i) && re.test(h));
  const none = (i) => (i >= 0 ? i : null);

  let date = idx(/^(transaction |txn |tran |posting )?date$/i);
  if (date < 0) date = headers.findIndex((h) => /date/i.test(h) && !/value/i.test(h));
  if (date < 0) date = idx(/date/i);

  const type = idx(/^(dr\s*\/\s*cr|cr\s*\/\s*dr|debit\s*\/\s*credit|(txn |transaction )?type)$/i);
  const balance = idx(/balance/i);
  const debit = idx(/withdraw|debit|\bdr\b/i, [type]);
  const credit = idx(/deposit|credit|\bcr\b/i, [type]);
  const amount = idx(/amount|amt/i, [debit, credit, balance, type]);
  const description = idx(DESC_HEADER);
  const reference = idx(/ref|chq|cheque|utr/i, [description]);

  let amountMode = null;
  if (debit >= 0 && credit >= 0) amountMode = "split";
  else if (amount >= 0 && type >= 0) amountMode = "typed";
  else if (amount >= 0) amountMode = "signed";

  return {
    date: none(date),
    description: none(description),
    amountMode,
    debit: none(debit),
    credit: none(credit),
    amount: none(amount),
    type: none(type),
    balance: none(balance),
    reference: none(reference),
  };
}

/** Returns a Date at UTC midnight, or null. */
export function parseDate(raw, formatId) {
  if (!raw) return null;
  const s = String(raw).trim().replace(/\s+\d{1,2}:\d{2}(:\d{2})?(\s*[AaPp][Mm])?$/, "");
  const parts = s.split(/[\/\-.\s]+/).filter(Boolean);
  if (parts.length !== 3) return null;

  const v = {};
  DATE_FORMATS[formatId].order.forEach((key, i) => (v[key] = parts[i]));

  let month;
  if (/^\d{1,2}$/.test(v.m)) month = Number(v.m);
  else if (/^[A-Za-z]{3,9}$/.test(v.m)) month = MONTHS.indexOf(v.m.slice(0, 3).toLowerCase()) + 1;
  else return null;

  if (!/^\d{1,2}$/.test(v.d) || !/^(\d{2}|\d{4})$/.test(v.y)) return null;
  const day = Number(v.d);
  const year = v.y.length === 2 ? 2000 + Number(v.y) : Number(v.y);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 2000) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

/** DMY wins ties, since it's the Indian default. */
export function detectDateFormat(samples) {
  let best = "DMY";
  let bestScore = -1;
  for (const id of ["DMY", "MDY", "YMD"]) {
    const score = samples.filter((s) => parseDate(s, id)).length;
    if (score > bestScore) {
      best = id;
      bestScore = score;
    }
  }
  return best;
}

/** "1,234.50" | "₹1,234.50" | "(1,234.50)" | "-50" -> integer paise. Returns null if unreadable. */
export function parseAmountToPaise(raw) {
  if (raw == null) return null;
  let s = String(raw).trim();
  if (s === "") return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/₹|,|\s|INR|Rs\.?/gi, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return null;
  const paise = Math.round(Number(s) * 100);
  return negative ? -paise : paise;
}

const cellAmount = (raw) => (String(raw ?? "").trim() === "" ? 0 : parseAmountToPaise(raw));

export function rowsToTransactions(dataRows, mapping, now = new Date()) {
  const latest = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + DAY_MS;
  const transactions = [];
  const invalid = [];

  dataRows.forEach((row, i) => {
    const line = i + 1;
    const cell = (idx) => (idx == null ? "" : row[idx] ?? "");
    const fail = (reason) => invalid.push({ line, reason });

    const dateRaw = cell(mapping.date);
    const descRaw = cell(mapping.description);
    if (!dateRaw && !descRaw) return; // blank or footer row

    const date = parseDate(dateRaw, mapping.dateFormat);
    if (!date) return fail(dateRaw ? `Unreadable date "${truncate(dateRaw)}"` : "Missing date");
    if (date.getTime() > latest) return fail("Date is in the future");

    let direction;
    let amountPaise;

    if (mapping.amountMode === "split") {
      const d = cellAmount(cell(mapping.debit));
      const c = cellAmount(cell(mapping.credit));
      if (d === null || c === null) return fail("Unreadable amount");
      const dAbs = Math.abs(d);
      const cAbs = Math.abs(c);
      if (dAbs > 0 && cAbs > 0) return fail("Both debit and credit have values");
      if (dAbs > 0) [direction, amountPaise] = ["DEBIT", dAbs];
      else if (cAbs > 0) [direction, amountPaise] = ["CREDIT", cAbs];
      else return fail("No amount");
    } else {
      const a = parseAmountToPaise(cell(mapping.amount));
      if (a === null) return fail("Unreadable amount");
      if (a === 0) return fail("No amount");
      if (mapping.amountMode === "signed") {
        [direction, amountPaise] = [a < 0 ? "DEBIT" : "CREDIT", Math.abs(a)];
      } else {
        const t = cell(mapping.type).toLowerCase();
        if (/dr|debit|withdraw/.test(t)) direction = "DEBIT";
        else if (/cr|credit|deposit/.test(t)) direction = "CREDIT";
        else return fail(`Can't tell debit from credit ("${truncate(t) || "empty"}")`);
        amountPaise = Math.abs(a);
      }
    }

    if (amountPaise > MAX_PAISE) return fail("Amount is unrealistically large");

    const narration =
      descRaw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 300) || "(no description)";

    const refCell = cell(mapping.reference).trim().slice(0, 60);
    const balance = mapping.balance != null ? parseAmountToPaise(cell(mapping.balance)) : null;

    const tx = {
      date,
      direction,
      amountPaise,
      narration,
      channel: detectChannel(narration),
    };
    const reference = refCell || extractReference(narration);
    if (reference) tx.reference = reference;
    if (balance !== null) tx.balanceAfterPaise = balance;
    transactions.push(tx);
  });

  return { transactions, invalid };
}