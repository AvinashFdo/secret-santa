// Wish shaping tests. Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_WISH_LENGTH, shapeWishes, wishesFromCells, wishLength } from "./wishes";

test("stored wishes: 3, 2, 1 and 0 come back as-is (trimmed)", () => {
  assert.deepEqual(shapeWishes(["Books", " A plant ", "Tea"]), ["Books", "A plant", "Tea"]);
  assert.deepEqual(shapeWishes(["Books", "Tea"]), ["Books", "Tea"]);
  assert.deepEqual(shapeWishes(["Books"]), ["Books"]);
  assert.deepEqual(shapeWishes([]), []);
});

test("missing attribute (older rows) behaves as an empty list", () => {
  assert.deepEqual(shapeWishes(undefined), []);
  assert.deepEqual(shapeWishes(null), []);
});

test("malformed stored values are ignored, never shown", () => {
  assert.deepEqual(shapeWishes("Books"), []);
  assert.deepEqual(shapeWishes({ 0: "Books" }), []);
  assert.deepEqual(shapeWishes(["Books", 42, null, "  ", "Tea"]), ["Books", "Tea"]);
  assert.deepEqual(shapeWishes(["a", "b", "c", "d"]), ["a", "b", "c"], "at most 3");
});

test("CSV cells: trim, drop blanks, keep order", () => {
  assert.deepEqual(wishesFromCells([" Books ", "", "Tea"]), ["Books", "Tea"]);
  assert.deepEqual(wishesFromCells(["", "  ", ""]), []);
  assert.deepEqual(wishesFromCells([undefined, "Tea", "Books"]), ["Tea", "Books"]);
});

test("length counts characters, so emoji count once", () => {
  assert.equal(wishLength("🎁".repeat(MAX_WISH_LENGTH)), MAX_WISH_LENGTH);
});
