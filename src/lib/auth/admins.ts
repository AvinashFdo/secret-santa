// Who counts as an admin. Plain module (no "server-only") so the admin Proxy
// and the server-side helpers share exactly the same rule.
import { normalizeEmail } from "./claims";

/** ADMIN_EMAILS (comma-separated), lowercased. Unset or empty → nobody. */
function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map(normalizeEmail)
    .filter((e): e is string => e !== null);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return !!email && adminEmails().includes(email);
}
