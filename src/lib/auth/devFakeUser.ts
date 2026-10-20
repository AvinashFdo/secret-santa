// DEV ONLY sign-in bypass, shared by getCurrentUserEmail() and the admin Proxy.
// Plain module (no "server-only") so Proxy can import it.
import { isAllowedEmailDomain, normalizeEmail } from "./claims";

/** DEV_FAKE_USER_EMAIL, honoured only under `next dev`. `next build` inlines
 *  `process.env.NODE_ENV` as "production", so this branch is compiled out of
 *  production bundles and the variable is ignored there. */
export function devFakeUserEmail(): string | null {
  if (process.env.NODE_ENV !== "development") return null;
  const email = normalizeEmail(process.env.DEV_FAKE_USER_EMAIL);
  return email && isAllowedEmailDomain(email) ? email : null;
}
