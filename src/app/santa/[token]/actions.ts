"use server";

import { revealAssignment, type Reveal } from "@/lib/assignment";

/** Records the ornament pick and returns the recipient. The only path that
 *  sends the recipient's name to a client that hasn't revealed yet. */
export async function revealPick(token: string, pickedIndex: number): Promise<Reveal | null> {
  // TODO(auth): check that the signed-in user owns `token` before revealing.
  if (typeof token !== "string" || typeof pickedIndex !== "number") return null;
  return revealAssignment(token, pickedIndex);
}
