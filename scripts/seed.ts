// Seeds the assignments table from a CSV with columns:
//   name,email,recipientName,recipientEmail[,recipientWish1,recipientWish2,recipientWish3]
//
// The three wish columns are optional (older CSVs without them still work).
// They hold the RECIPIENT's wishes for that row's giver: each is trimmed,
// blanks are dropped, order is kept, and each may be at most MAX_WISH_LENGTH
// (src/lib/wishes.ts) characters.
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
// Never prints assignments or wishes: messages only mention row numbers,
// column names and counts. Parsing and validation live in ./seed-csv.ts.
import { readFileSync, existsSync } from "node:fs";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { BatchGetCommand, DynamoDBDocumentClient, PutCommand, type BatchGetCommandOutput } from "@aws-sdk/lib-dynamodb";
import { rowsFromCsv, SeedInputError, validateRows } from "./seed-csv";

function fail(message: string): never {
  console.error(`seed: ${message}`);
  process.exit(1);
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

  let rows;
  try {
    rows = rowsFromCsv(readFileSync(path, "utf8"));
  } catch (err) {
    if (err instanceof SeedInputError) fail(err.message);
    throw err;
  }
  const errors = validateRows(rows);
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
        Item: {
          email: r.email,
          name: r.name,
          recipientName: r.recipientName,
          recipientEmail: r.recipientEmail,
          recipientWishes: r.recipientWishes,
          hasRevealed: false,
        },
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
