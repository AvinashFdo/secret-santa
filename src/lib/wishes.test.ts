// Wish shaping tests. Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_WISH_LENGTH, shapeWishes, wishesFromCells, wishLength } from "./wishes";

test("stored wishes: 3, 2, 1 and 0 come back exactly as stored", () => {
  assert.deepEqual(shapeWishes(["Books", " A plant ", "Tea"]), ["Books", " A plant ", "Tea"]);
  assert.deepEqual(shapeWishes(["Books", "Tea"]), ["Books", "Tea"]);
  assert.deepEqual(shapeWishes(["Books"]), ["Books"]);
  assert.deepEqual(shapeWishes([]), []);
});

test("quotes, emoji and typos come through unchanged", () => {
  const wishes = ['A "really" good book, by \u201cAuthor\u201d', "Chocolate \u{1F36B}\u{1F381} and tea", "Somthing for teh garden  "];
  assert.deepEqual(shapeWishes(wishes), wishes);
});

test("long stored wishes are never cut or rejected when read", () => {
  const long = "x".repeat(MAX_WISH_LENGTH + 50);
  assert.deepEqual(shapeWishes([long]), [long]);
});

test("missing attribute (older rows) behaves as an empty list", () => {
  assert.deepEqual(shapeWishes(undefined), []);
  assert.deepEqual(shapeWishes(null), []);
});

test("entries that can't be shown are skipped; at most 3 kept", () => {
  assert.deepEqual(shapeWishes("Books"), []);
  assert.deepEqual(shapeWishes({ 0: "Books" }), []);
  assert.deepEqual(shapeWishes(["Books", 42, null, "  ", "", "Tea"]), ["Books", "Tea"]);
  assert.deepEqual(shapeWishes(["a", "b", "c", "d"]), ["a", "b", "c"]);
});

test("CSV cells: trim, drop blanks, keep order", () => {
  assert.deepEqual(wishesFromCells([" Books ", "", "Tea"]), ["Books", "Tea"]);
  assert.deepEqual(wishesFromCells(["", "  ", ""]), []);
  assert.deepEqual(wishesFromCells([undefined, "Tea", "Books"]), ["Tea", "Books"]);
});

test("the limit is 200 and length counts characters, so emoji count once", () => {
  assert.equal(MAX_WISH_LENGTH, 200);
  assert.equal(wishLength("\u{1F381}".repeat(MAX_WISH_LENGTH)), MAX_WISH_LENGTH);
});
