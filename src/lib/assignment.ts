// Data access layer for Secret Santa assignments. Server-only: the recipient's
// name and wishes must never reach the client before the employee has picked.
//
// Identity always comes from the server-side session (getCurrentUserEmail),
// never from a URL or an argument the client controls. Storage is DynamoDB
// (lib/db/assignmentsTable.ts).
import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUserEmail } from "@/lib/auth/session";
import { ORNAMENT_COUNT } from "@/lib/constants";
import { getRow, recordPick, type AssignmentRow } from "@/lib/db/assignmentsTable";
import { shapeWishes } from "@/lib/wishes";

/** What the card page may know on first load. Never contains the recipient
 *  unless the reveal has already happened. */
export interface AssignmentView {
  /** The signed-in employee's display name. */
  employeeName: string;
  /** Present only if this employee already revealed their pick. */
  reveal: Reveal | null;
}

export interface Reveal {
  /** The colleague they're buying for. Pre-assigned in the table; the ornament
   *  they tap is purely a ritual and doesn't affect who this is. */
  recipientName: string;
  /** The recipient's wishes (0 to 3, plain text). Same protection as
   *  recipientName: only returned once a pick is recorded. */
  recipientWishes: string[];
  pickedIndex: number;
  revealedAt: string;
}

function toReveal(row: AssignmentRow): Reveal | null {
  return row.revealedAt && typeof row.pickedIndex === "number"
    ? {
        recipientName: row.recipientName,
        recipientWishes: shapeWishes(row.recipientWishes),
        pickedIndex: row.pickedIndex,
        revealedAt: row.revealedAt,
      }
    : null;
}

/**
 * What the card page may show the signed-in user.
 * Redirects to /signin when there's no session; returns `null` when the user
 * isn't on the Secret Santa list.
 */
export async function getAssignmentForUser(): Promise<AssignmentView | null> {
  const email = await getCurrentUserEmail();
  if (!email) redirect("/signin");
  const row = await getRow(email);
  if (!row) return null;
  return { employeeName: row.name, reveal: toReveal(row) };
}

/**
 * Lock in the signed-in user's pick and return their recipient. The first pick
 * wins (enforced by DynamoDB): later calls return the original reveal unchanged.
 * Returns `null` without a session, for someone not on the list, or for an
 * invalid ornament index.
 */
export async function revealAssignment(pickedIndex: number): Promise<Reveal | null> {
  if (!Number.isInteger(pickedIndex) || pickedIndex < 0 || pickedIndex >= ORNAMENT_COUNT) return null;
  const email = await getCurrentUserEmail();
  if (!email) return null;
  const row = await recordPick(email, pickedIndex);
  return row ? toReveal(row) : null;
}
