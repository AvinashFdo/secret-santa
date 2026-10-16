// The single source of "who is this request?" on the server. Never accept an
// identity from the client (URL, form field, action argument).
import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { auth } from "@/auth";
import { isAllowedEmailDomain, normalizeEmail } from "./claims";

/** DEV ONLY: sign-in bypass for local work. `next build` inlines
 *  `process.env.NODE_ENV` as "production", so this branch is compiled out of
 *  production bundles and the variable is ignored there. */
function devFakeUserEmail(): string | null {
  if (process.env.NODE_ENV !== "development") return null;
  const email = normalizeEmail(process.env.DEV_FAKE_USER_EMAIL);
  return email && isAllowedEmailDomain(email) ? email : null;
}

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
