// Recipient wishes: shaping rules shared by the server, the seed script and tests.
// Plain module (no "server-only") so scripts/seed.ts can use it. It holds no
// data; wishes themselves are protected like the recipient's name (only ever
// returned by lib/assignment.ts once a pick is recorded).

export const MAX_WISHES = 3;
export const MAX_WISH_LENGTH = 120;

/** The stored `recipientWishes` attribute as a clean list. Older rows without
 *  the attribute, or malformed values, behave as an empty list. */
export function shapeWishes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((w): w is string => typeof w === "string")
    .map((w) => w.trim())
    .filter((w) => w !== "")
    .slice(0, MAX_WISHES);
}

/** CSV cells (recipientWish1..3) as a list: trim, drop blanks, keep order. */
export function wishesFromCells(cells: readonly (string | undefined)[]): string[] {
  return cells.map((c) => (c ?? "").trim()).filter((w) => w !== "");
}

/** Length in characters (code points, so emoji count once). */
export function wishLength(wish: string): number {
  return [...wish].length;
}
