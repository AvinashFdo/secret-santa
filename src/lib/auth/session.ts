// The single source of "who is this request?" on the server. Never accept an
// identity from the client (URL, form field, action argument).
import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { auth } from "@/auth";
import { normalizeEmail } from "./claims";
import { devFakeUserEmail } from "./devFakeUser";

/** Lowercased email of the signed-in user, or null. */
export const getCurrentUserEmail = cache(async (): Promise<string | null> => {
  // Identity is per request, even in dev-fake mode where no cookie is read:
  // never let anything derived from it be prerendered.
  await connection();
  const fake = devFakeUserEmail();
  if (fake) return fake;
  const session = await auth();
  return normalizeEmail(session?.user?.email);
});
