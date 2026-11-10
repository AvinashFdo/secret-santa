"use server";

import { redirect } from "next/navigation";
import { getCurrentUserEmail } from "@/lib/auth/session";
import { revealAssignment, type Reveal } from "@/lib/assignment";

/** Records the signed-in user's ornament pick and returns their recipient.
 *  The only path that sends the recipient's name and wishes to a client that
 *  hasn't revealed yet. Takes no identity from the client: the session decides who. */
export async function revealPick(pickedIndex: unknown): Promise<Reveal | null> {
  if (!(await getCurrentUserEmail())) redirect("/signin");
  if (typeof pickedIndex !== "number") return null;
  return revealAssignment(pickedIndex);
}
