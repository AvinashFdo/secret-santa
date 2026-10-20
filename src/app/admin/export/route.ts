import { notFound } from "next/navigation";
import { exportCsvResponse, parseExportView, requireAdmin } from "@/lib/admin";

// Browser CSV downloads for the /admin page. Uses the signed-in admin session
// (ADMIN_EMAILS) instead of the x-admin-secret header that /api/admin/export
// requires for scripted use. Anyone else gets a 404.
//
// GET /admin/export                  → everyone
// GET /admin/export?view=unrevealed  → pending only
export async function GET(request: Request) {
  await requireAdmin();
  const view = parseExportView(new URL(request.url).searchParams.get("view"));
  if (!view) notFound();
  return exportCsvResponse(view);
}
