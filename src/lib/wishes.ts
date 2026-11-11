// Recipient wishes: shaping rules shared by the server, the seed script and tests.
// Plain module (no "server-only") so scripts/seed.ts can use it. It holds no
// data; wishes themselves are protected like the recipient's name (only ever
// returned by lib/assignment.ts once a pick is recorded).

export const MAX_WISHES = 3;

/** The one wish length limit (characters). Enforced when seeding only;
 *  reading from the table never rejects or shortens a wish. */
export const MAX_WISH_LENGTH = 200;

/** The stored `recipientWishes` attribute as a list for the card. Each wish
 *  is returned exactly as stored (no trimming, rewording or length check).
 *  Only entries that can't be shown are skipped: non-strings and blank or
 *  whitespace-only strings. At most MAX_WISHES are kept. Older rows without
 *  the attribute, or a non-list value, behave as an empty list. */
export function shapeWishes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((w): w is string => typeof w === "string" && w.trim() !== "")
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
