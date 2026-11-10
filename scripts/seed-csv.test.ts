// Seed CSV validation tests. Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { rowsFromCsv, SeedInputError, validateRows } from "./seed-csv";

const OLD_CSV = [
  "name,email,recipientName,recipientEmail",
  "Alice Kim,alice@nexteducationgroup.com,Bob Reyes,bob@next.lk",
  "Bob Reyes,bob@next.lk,Alice Kim,alice@nexteducationgroup.com",
].join("\n");

const WISH = (n: number, ch = "w") => ch.repeat(n);
const withWishes = (aliceWishes: string[], bobWishes: string[] = []) =>
  [
    "name,email,recipientName,recipientEmail,recipientWish1,recipientWish2,recipientWish3",
    ["Alice Kim", "alice@nexteducationgroup.com", "Bob Reyes", "bob@next.lk", ...aliceWishes].map(q).join(","),
    ["Bob Reyes", "bob@next.lk", "Alice Kim", "alice@nexteducationgroup.com", ...bobWishes].map(q).join(","),
  ].join("\r\n");
const q = (s: string) => `"${s.replace(/"/g, '""')}"`;

test("old CSV without wish columns is accepted, with empty wishes", () => {
  const rows = rowsFromCsv(OLD_CSV);
  assert.deepEqual(validateRows(rows), []);
  assert.deepEqual(rows.map((r) => r.recipientWishes), [[], []]);
});

test("wish columns: trimmed, blanks dropped, order kept", () => {
  const rows = rowsFromCsv(withWishes([" Books ", "", "Tea, green"], ["", "", ""]));
  assert.deepEqual(validateRows(rows), []);
  assert.deepEqual(rows[0].recipientWishes, ["Books", "Tea, green"]);
  assert.deepEqual(rows[1].recipientWishes, []);
});

test("a wish of exactly 120 characters is accepted", () => {
  assert.deepEqual(validateRows(rowsFromCsv(withWishes([WISH(120), WISH(120), WISH(120)]))), []);
});

test("an over-length wish is rejected with the row and column only", () => {
  const secret = "SECRET-WISH-" + WISH(120);
  const errors = validateRows(rowsFromCsv(withWishes(["ok", secret], ["", "", WISH(121)])));
  assert.deepEqual(errors, [
    "row 2: recipientWish2 is longer than 120 characters",
    "row 3: recipientWish3 is longer than 120 characters",
  ]);
  for (const e of errors) {
    assert.ok(!e.includes("SECRET"), "never echoes the wish");
    assert.ok(!/@|Alice|Bob/.test(e), "never echoes names or emails");
  }
});

test("existing validation still applies (self-match, domain, duplicates)", () => {
  const csv = [
    "name,email,recipientName,recipientEmail",
    "Alice Kim,alice@nexteducationgroup.com,Alice Kim,alice@nexteducationgroup.com",
    "Bob Reyes,bob@gmail.com,Alice Kim,alice@nexteducationgroup.com",
  ].join("\n");
  const errors = validateRows(rowsFromCsv(csv));
  assert.ok(errors.includes("row 2: giver is assigned to themselves"));
  assert.ok(errors.some((e) => e.startsWith("row 3: email domain must be one of")));
  assert.ok(errors.includes("row 3: same recipientEmail as row 2"));
});

test("missing required columns is a structural error", () => {
  assert.throws(() => rowsFromCsv("name,email\nA,a@next.lk"), SeedInputError);
});
