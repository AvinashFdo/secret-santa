// CSV parsing and validation for scripts/seed.ts. Pure (no I/O, no exits) so it
// can be tested. Messages only ever mention row numbers, column names and
// counts: never names, emails or wishes.
import { emailDomain, normalizeEmail } from "../src/lib/auth/claims";
import { ALLOWED_EMAIL_DOMAINS } from "../src/lib/constants";
import { MAX_WISH_LENGTH, wishesFromCells, wishLength } from "../src/lib/wishes";

export interface SeedRow {
  line: number;
  name: string;
  email: string;
  recipientName: string;
  recipientEmail: string;
  /** recipientWish1..3 cells, trimmed ("" when blank or the column is absent). */
  wishCells: [string, string, string];
  /** The cells as stored: blanks dropped, order kept. */
  recipientWishes: string[];
}

/** A problem with the CSV as a whole (bad structure). */
export class SeedInputError extends Error {}

const REQUIRED_COLUMNS = ["name", "email", "recipientName", "recipientEmail"] as const;
export const WISH_COLUMNS = ["recipientWish1", "recipientWish2", "recipientWish3"] as const;

/** Minimal RFC 4180 parser (quoted fields, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (quoted) throw new SeedInputError("CSV has an unterminated quoted field");
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/** Rows from CSV text. The wish columns are optional (older files have none). */
export function rowsFromCsv(text: string): SeedRow[] {
  const [header, ...body] = parseCsv(text.replace(/^﻿/, ""));
  if (!header) throw new SeedInputError("CSV is empty");
  const cols = header.map((h) => h.trim());
  const missing = REQUIRED_COLUMNS.filter((c) => !cols.includes(c));
  if (missing.length) throw new SeedInputError(`CSV header is missing column(s): ${missing.join(", ")}`);
  const col = (name: string) => cols.indexOf(name);
  const cell = (cells: string[], name: string) => {
    const i = col(name);
    return i === -1 ? "" : (cells[i] ?? "").trim();
  };

  return body
    .map((cells, i) => ({ cells, line: i + 2 }))
    .filter(({ cells }) => cells.some((c) => c.trim() !== ""))
    .map(({ cells, line }) => {
      const wishCells = WISH_COLUMNS.map((w) => cell(cells, w)) as [string, string, string];
      return {
        line,
        name: cell(cells, "name"),
        email: cell(cells, "email").toLowerCase(),
        recipientName: cell(cells, "recipientName"),
        recipientEmail: cell(cells, "recipientEmail").toLowerCase(),
        wishCells,
        recipientWishes: wishesFromCells(wishCells),
      };
    });
}

/** All problems found (empty = valid). */
export function validateRows(rows: SeedRow[]): string[] {
  const errors: string[] = [];
  if (rows.length < 2) errors.push("need at least 2 rows");

  for (const r of rows) {
    if (!r.name) errors.push(`row ${r.line}: name is empty`);
    if (!r.recipientName) errors.push(`row ${r.line}: recipientName is empty`);
    for (const c of ["email", "recipientEmail"] as const) {
      const e = normalizeEmail(r[c]);
      if (!e) errors.push(`row ${r.line}: ${c} is not a valid email`);
      else if (!ALLOWED_EMAIL_DOMAINS.includes(emailDomain(e)))
        errors.push(`row ${r.line}: ${c} domain must be one of ${ALLOWED_EMAIL_DOMAINS.join(", ")}`);
    }
    if (r.email && r.email === r.recipientEmail) errors.push(`row ${r.line}: giver is assigned to themselves`);
    r.wishCells.forEach((w, i) => {
      if (wishLength(w) > MAX_WISH_LENGTH)
        errors.push(`row ${r.line}: ${WISH_COLUMNS[i]} is longer than ${MAX_WISH_LENGTH} characters`);
    });
  }

  const dupes = (key: "email" | "recipientEmail", label: string) => {
    const seen = new Map<string, number>();
    for (const r of rows) {
      const first = seen.get(r[key]);
      if (first !== undefined) errors.push(`row ${r.line}: same ${label} as row ${first}`);
      else seen.set(r[key], r.line);
    }
  };
  dupes("email", "giver email");
  dupes("recipientEmail", "recipientEmail");

  const byEmail = new Map(rows.map((r) => [r.email, r]));
  const receivers = new Set(rows.map((r) => r.recipientEmail));
  for (const r of rows) {
    const recipient = byEmail.get(r.recipientEmail);
    if (!recipient) errors.push(`row ${r.line}: recipientEmail isn't a giver anywhere in the file`);
    else if (recipient.name.toLowerCase() !== r.recipientName.toLowerCase())
      errors.push(`row ${r.line}: recipientName doesn't match the name on the recipient's own row`);
    if (!receivers.has(r.email)) errors.push(`row ${r.line}: this giver is never anyone's recipient`);
  }
  return errors;
}
