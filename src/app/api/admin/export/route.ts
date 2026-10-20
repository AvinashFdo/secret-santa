import { timingSafeEqual } from "node:crypto";
import { notFound } from "next/navigation";
import { exportCsvResponse, isAdminEmail, parseExportView } from "@/lib/admin";
import { getCurrentUserEmail } from "@/lib/auth/session";

// For scripted use (curl). The browser equivalent is /admin/export.
//
// GET /api/admin/export                  → giver,receiver,hasRevealed,revealedAt for everyone
// GET /api/admin/export?view=unrevealed  → only people who haven't picked yet
//
// Requires BOTH a signed-in user listed in ADMIN_EMAILS AND the
// `x-admin-secret` header matching ADMIN_SECRET. Anything else is a 404, so
// the route doesn't advertise that it exists.
export async function GET(request: Request) {
  if (!hasAdminSecret(request) || !isAdminEmail(await getCurrentUserEmail())) notFound();
  const view = parseExportView(new URL(request.url).searchParams.get("view"));
  if (!view) notFound();
  return exportCsvResponse(view);
}

function hasAdminSecret(request: Request): boolean {
  const secret = process.env.ADMIN_SECRET;
  const given = request.headers.get("x-admin-secret");
  if (!secret || secret.length < 16 || !given) return false;
  const x = Buffer.from(given), y = Buffer.from(secret);
  return x.length === y.length && timingSafeEqual(x, y);
}
