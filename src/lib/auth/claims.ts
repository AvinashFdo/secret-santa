// Pure checks on Microsoft ID token claims. No I/O, so they're easy to test.
import { ALLOWED_EMAIL_DOMAINS, TENANT_EMAIL_DOMAINS } from "@/lib/constants";

/** ID token claims (or the provider profile built from them). */
type Claims = Readonly<Record<string, unknown>>;

/** Lowercased email, or null if it doesn't look like one. */
export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export function emailDomain(email: string): string {
  return email.slice(email.lastIndexOf("@") + 1);
}

export function isAllowedEmailDomain(email: string): boolean {
  return ALLOWED_EMAIL_DOMAINS.includes(emailDomain(email));
}

/** The identity key: the `email` claim, falling back to `preferred_username`. */
export function identityFromClaims(profile: object): string | null {
  const claims = profile as Claims;
  return normalizeEmail(claims.email) ?? normalizeEmail(claims.preferred_username);
}

/**
 * Tenant gate. Fails closed: allowed only when
 * - `tid` is one of our tenants,
 * - `iss` is that tenant's v2.0 issuer, and
 * - the identity's email domain is exactly one of THAT tenant's domains
 *   (so a guest account or the other tenant's domains are rejected, and so
 *   are look-alikes: no wildcard or "ends with" matching).
 */
export function isAllowedSignIn(profile: object): boolean {
  const claims = profile as Claims;
  const tid = claims.tid;
  if (typeof tid !== "string" || !Object.hasOwn(TENANT_EMAIL_DOMAINS, tid)) return false;
  if (claims.iss !== `https://login.microsoftonline.com/${tid}/v2.0`) return false;
  const email = identityFromClaims(claims);
  return email !== null && TENANT_EMAIL_DOMAINS[tid].includes(emailDomain(email));
}
