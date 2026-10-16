import { timingSafeEqual } from "node:crypto";
import { notFound } from "next/navigation";
import { getCurrentUserEmail } from "@/lib/auth/session";
import { normalizeEmail } from "@/lib/auth/claims";
import { scanAll } from "@/lib/db/assignmentsTable";

// GET /api/admin/export                  → giver,receiver,hasRevealed for everyone
// GET /api/admin/export?view=unrevealed  → only people who haven't picked yet
//
// Requires BOTH a signed-in user listed in ADMIN_EMAILS AND the
// `x-admin-secret` header matching ADMIN_SECRET. Anything else is a 404, so
// the route doesn't advertise that it exists.
export async function GET(request: Request) {
  if (!(await isAdminRequest(request))) notFound();

  const view = new URL(request.url).searchParams.get("view");
  if (view !== null && view !== "unrevealed") notFound();

  const rows = (await scanAll())
    .filter((r) => view !== "unrevealed" || !r.hasRevealed)
    .sort((a, b) => a.email.localeCompare(b.email));
  const csv = [
    "giver,receiver,hasRevealed",
    ...rows.map((r) => [r.email, r.recipientEmail, r.hasRevealed ? "true" : "false"].map(csvCell).join(",")),
  ].join("\r\n");

  return new Response(csv + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="secret-santa-${view ?? "all"}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

async function isAdminRequest(request: Request): Promise<boolean> {
  const secret = process.env.ADMIN_SECRET;
  const given = request.headers.get("x-admin-secret");
  if (!secret || secret.length < 16 || !given || !safeEqual(given, secret)) return false;

  const email = await getCurrentUserEmail();
  if (!email) return false;
  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map(normalizeEmail);
  return admins.includes(email);
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Quotes a CSV cell and defuses spreadsheet formula injection. */
function csvCell(value: string): string {
  const v = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${v.replace(/"/g, '""')}"`;
}
