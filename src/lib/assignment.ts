// Data access layer for Secret Santa assignments. Server-only: the recipient's
// name must never reach the client before the employee has picked.
//
// `getAssignmentForUser` and `revealAssignment` are the two places to swap in
// the real API / database calls. Everything downstream only sees the
// `AssignmentView` / `Reveal` shapes.
import "server-only";

/** What the card page may know on first load. Never contains the recipient
 *  unless the reveal has already happened. */
export interface AssignmentView {
  /** The person opening the card (resolved from their personal link token). */
  employeeName: string;
  /** Present only if this employee already revealed their pick. */
  reveal: Reveal | null;
}

export interface Reveal {
  /** The colleague they're buying for. Pre-assigned on the server; the ornament
   *  they tap is purely a ritual and doesn't affect who this is. */
  recipientName: string;
  pickedIndex: number;
  revealedAt: string;
}

const ORNAMENT_COUNT = 10;

// ---- MOCK DATA (replace with the real backend) -----------------------------

const MOCK_ASSIGNMENT = {
  employeeName: "Alice Kim",
  recipientName: "Bob Reyes",
};

// PLACEHOLDER for the real server-side lock (`revealedAt` + ornament index in
// the database). In-memory, so it resets when the server restarts and isn't
// shared across server instances. Kept on globalThis so dev hot reloads don't
// wipe it.
const reveals: Map<string, { pickedIndex: number; revealedAt: string }> =
  ((globalThis as { __santaReveals?: Map<string, { pickedIndex: number; revealedAt: string }> }).__santaReveals ??= new Map());

// ---------------------------------------------------------------------------

/**
 * Resolve what the card page may show for a personal link token.
 * Returns `null` for an unknown token (the page renders a 404).
 *
 * MOCK: every token maps to the same assignment.
 */
export async function getAssignmentForUser(token: string): Promise<AssignmentView | null> {
  if (!token) return null;
  const lock = reveals.get(token);
  return {
    employeeName: MOCK_ASSIGNMENT.employeeName,
    reveal: lock ? { recipientName: MOCK_ASSIGNMENT.recipientName, ...lock } : null,
  };
}

/**
 * Lock in the pick and return the recipient. The first pick wins: later calls
 * return the original reveal unchanged.
 * Returns `null` for an unknown token or invalid ornament index.
 */
export async function revealAssignment(token: string, pickedIndex: number): Promise<Reveal | null> {
  if (!token || !Number.isInteger(pickedIndex) || pickedIndex < 0 || pickedIndex >= ORNAMENT_COUNT) return null;
  let lock = reveals.get(token);
  if (!lock) {
    lock = { pickedIndex, revealedAt: new Date().toISOString() };
    reveals.set(token, lock);
  }
  return { recipientName: MOCK_ASSIGNMENT.recipientName, ...lock };
}
