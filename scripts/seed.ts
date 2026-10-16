// Seeds the assignments table from a CSV with columns:
//   name,email,recipientName,recipientEmail
//
// Usage:
//   npm run seed -- path/to/assignments.csv [--dry-run] [--force]
//
//   --dry-run  validate only, write nothing
//   --force    overwrite rows that already exist (this RESETS their reveal state)
//
// Reads SANTA_TABLE_NAME / SANTA_AWS_REGION from the environment or .env.local
// and uses your local AWS credentials (default provider chain).
//
// Never prints assignments: messages only mention row numbers and counts.
import { readFileSync, existsSync } from "node:fs";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { BatchGetCommand, DynamoDBDocumentClient, PutCommand, type BatchGetCommandOutput } from "@aws-sdk/lib-dynamodb";
import { emailDomain, normalizeEmail } from "../src/lib/auth/claims";
import { ALLOWED_EMAIL_DOMAINS } from "../src/lib/constants";

interface Row {
  line: number;
  name: string;
  email: string;
  recipientName: string;
  recipientEmail: string;
}

const COLUMNS = ["name", "email", "recipientName", "recipientEmail"] as const;

function fail(message: string): never {
  console.error(`seed: ${message}`);
  process.exit(1);
}

/** Minimal RFC 4180 parser (quoted fields, escaped quotes, CRLF). */
function parseCsv(text: string): string[][] {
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
  if (quoted) fail("CSV has an unterminated quoted field");
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function readRows(path: string): Row[] {
  const [header, ...body] = parseCsv(readFileSync(path, "utf8").replace(/^﻿/, ""));
  if (!header) fail("CSV is empty");
  const cols = header.map((h) => h.trim());
  const idx = Object.fromEntries(COLUMNS.map((c) => [c, cols.indexOf(c)])) as Record<(typeof COLUMNS)[number], number>;
  const missing = COLUMNS.filter((c) => idx[c] === -1);
  if (missing.length) fail(`CSV header is missing column(s): ${missing.join(", ")}`);

  return body
    .map((cells, i) => ({ cells, line: i + 2 }))
    .filter(({ cells }) => cells.some((c) => c.trim() !== ""))
    .map(({ cells, line }) => ({
      line,
      name: (cells[idx.name] ?? "").trim(),
      email: (cells[idx.email] ?? "").trim().toLowerCase(),
      recipientName: (cells[idx.recipientName] ?? "").trim(),
      recipientEmail: (cells[idx.recipientEmail] ?? "").trim().toLowerCase(),
    }));
}

function validate(rows: Row[]): string[] {
  const errors: string[] = [];
  if (rows.length < 2) errors.push("need at least 2 rows");

  for (const r of rows) {
    if (!r.name) errors.push(`row ${r.line}: name is empty`);
    if (!r.recipientName) errors.push(`row ${r.line}: recipientName is empty`);
    for (const col of ["email", "recipientEmail"] as const) {
      const e = normalizeEmail(r[col]);
      if (!e) errors.push(`row ${r.line}: ${col} is not a valid email`);
      else if (!ALLOWED_EMAIL_DOMAINS.includes(emailDomain(e)))
        errors.push(`row ${r.line}: ${col} domain must be one of ${ALLOWED_EMAIL_DOMAINS.join(", ")}`);
    }
    if (r.email && r.email === r.recipientEmail) errors.push(`row ${r.line}: giver is assigned to themselves`);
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

async function existingEmails(db: DynamoDBDocumentClient, TableName: string, emails: string[]): Promise<Set<string>> {
  const found = new Set<string>();
  for (let i = 0; i < emails.length; i += 100) {
    let keys: Record<string, unknown>[] | undefined = emails.slice(i, i + 100).map((email) => ({ email }));
    while (keys?.length) {
      const res: BatchGetCommandOutput = await db.send(
        new BatchGetCommand({ RequestItems: { [TableName]: { Keys: keys, ProjectionExpression: "email", ConsistentRead: true } } }),
      );
      for (const item of res.Responses?.[TableName] ?? []) found.add(item.email as string);
      keys = res.UnprocessedKeys?.[TableName]?.Keys;
    }
  }
  return found;
}

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const dryRun = args.includes("--dry-run");
  const path = args.find((a) => !a.startsWith("--"));
  if (!path) fail("usage: npm run seed -- <file.csv> [--dry-run] [--force]");
  if (!existsSync(path)) fail("CSV file not found");

  const rows = readRows(path);
  const errors = validate(rows);
  if (errors.length) {
    console.error(`seed: ${errors.length} problem(s) found, nothing written:`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(`seed: ${rows.length} rows are valid.`);
  if (dryRun) return;

  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const TableName = process.env.SANTA_TABLE_NAME;
  const region = process.env.SANTA_AWS_REGION;
  if (!TableName || !region) fail("SANTA_TABLE_NAME and SANTA_AWS_REGION must be set");
  const endpoint = process.env.SANTA_DYNAMODB_ENDPOINT; // local emulator only
  const db = DynamoDBDocumentClient.from(new DynamoDBClient({ region, ...(endpoint ? { endpoint } : {}) }));

  const existing = await existingEmails(db, TableName, rows.map((r) => r.email));
  if (existing.size && !force)
    fail(`${existing.size} of ${rows.length} rows already exist in ${TableName}. Nothing written. Re-run with --force to overwrite them (this resets their reveal state).`);

  for (const r of rows) {
    await db.send(
      new PutCommand({
        TableName,
        Item: { email: r.email, name: r.name, recipientName: r.recipientName, recipientEmail: r.recipientEmail, hasRevealed: false },
        // Without --force, never overwrite (also covers rows created since the check above).
        ...(force ? {} : { ConditionExpression: "attribute_not_exists(email)" }),
      }),
    );
  }
  console.log(`seed: wrote ${rows.length} rows to ${TableName}${existing.size ? ` (${existing.size} overwritten)` : ""}.`);
}

main().catch((err: unknown) => {
  // Print the error type/message only; SDK errors don't include item data.
  fail(err instanceof Error ? `${err.name}: ${err.message}` : "unexpected error");
});
