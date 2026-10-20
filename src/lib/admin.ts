// Server-only helpers for the admin page and CSV exports. Read-only: nothing
// here writes to the table. Never log what these return.
import "server-only";
import { notFound } from "next/navigation";
import { isAdminEmail } from "@/lib/auth/admins";
import { emailDomain } from "@/lib/auth/claims";
import { getCurrentUserEmail } from "@/lib/auth/session";
import { ALLOWED_EMAIL_DOMAINS } from "@/lib/constants";
import { scanAll, type AssignmentRow } from "@/lib/db/assignmentsTable";

export { isAdminEmail };

/** The signed-in admin's email, or notFound() for anyone else (incl. signed out).
 *  Second layer: src/proxy.ts already returns a real 404 before rendering. */
export async function requireAdmin(): Promise<string> {
  const email = await getCurrentUserEmail();
  if (!isAdminEmail(email)) notFound();
  return email!;
}

// ---- Admin page ------------------------------------------------------------

export interface Pair {
  recipientName: string;
  recipientEmail: string;
}

export interface PendingPerson {
  name: string;
  email: string;
  domain: string;
  /** Only present when pairs were explicitly requested. */
  pair?: Pair;
}

export interface OpenedPerson extends PendingPerson {
  revealedAt: string;
}

export interface DomainCount {
  domain: string;
  opened: number;
  total: number;
}

export interface AdminOverview {
  opened: number;
  total: number;
  byDomain: DomainCount[];
  pending: PendingPerson[];
  openedList: OpenedPerson[];
}

/**
 * Everything the admin page renders. Builds a narrow view of each row; the
 * recipient fields are copied ONLY when `includePairs` is true, so without it
 * no recipient data can reach the page's HTML or RSC payload.
 */
export async function getAdminOverview({ includePairs }: { includePairs: boolean }): Promise<AdminOverview> {
  const rows = await scanAll();

  const person = (r: AssignmentRow): PendingPerson => ({
    name: r.name,
    email: r.email,
    domain: emailDomain(r.email),
    ...(includePairs ? { pair: { recipientName: r.recipientName, recipientEmail: r.recipientEmail } } : {}),
  });

  const pending = rows
    .filter((r) => !r.hasRevealed)
    .map(person)
    .sort((a, b) => a.name.localeCompare(b.name) || a.email.localeCompare(b.email));

  const openedList = rows
    .filter((r) => r.hasRevealed)
    .map((r): OpenedPerson => ({ ...person(r), revealedAt: r.revealedAt ?? "" }))
    .sort((a, b) => b.revealedAt.localeCompare(a.revealedAt));

  // Our two domains first (fixed order), then anything unexpected.
  const domains = [...new Set([...ALLOWED_EMAIL_DOMAINS, ...rows.map((r) => emailDomain(r.email))])];
  const byDomain = domains
    .map((domain) => {
      const inDomain = rows.filter((r) => emailDomain(r.email) === domain);
      return { domain, total: inDomain.length, opened: inDomain.filter((r) => r.hasRevealed).length };
    })
    .filter((d) => d.total > 0 || ALLOWED_EMAIL_DOMAINS.includes(d.domain));

  return { opened: openedList.length, total: rows.length, byDomain, pending, openedList };
}

// ---- CSV export (shared by /admin/export and /api/admin/export) -------------

export type ExportView = "all" | "unrevealed";

/** Parses `?view=`; null means an unknown view (callers return 404). */
export function parseExportView(value: string | null): ExportView | null {
  if (value === null || value === "all") return "all";
  if (value === "unrevealed") return "unrevealed";
  return null;
}

/** CSV response: giver,receiver,hasRevealed,revealedAt (emails), sorted by giver. */
export async function exportCsvResponse(view: ExportView): Promise<Response> {
  const rows = (await scanAll())
    .filter((r) => view === "all" || !r.hasRevealed)
    .sort((a, b) => a.email.localeCompare(b.email));
  const csv = [
    "giver,receiver,hasRevealed,revealedAt",
    ...rows.map((r) =>
      [r.email, r.recipientEmail, r.hasRevealed ? "true" : "false", r.revealedAt ?? ""].map(csvCell).join(","),
    ),
  ].join("\r\n");

  return new Response(csv + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="secret-santa-${view}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

/** Quotes a CSV cell and defuses spreadsheet formula injection. */
function csvCell(value: string): string {
  const v = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${v.replace(/"/g, '""')}"`;
}
