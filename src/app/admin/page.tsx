import { AdminView } from "@/components/admin/AdminView";
import ui from "@/components/card-ui/cardUi.module.css";
import { getAdminOverview, requireAdmin } from "@/lib/admin";
import { signOutUser } from "@/app/auth-actions";

// Read-only admin overview. Rendered per request with no caching: the session
// read (getCurrentUserEmail → connection()) makes it request-time, and nothing
// here uses "use cache". (With Cache Components on, `dynamic = "force-dynamic"`
// is replaced by exactly this; Next.js says to remove that config.)
//
// Access: src/proxy.ts returns a real 404 to non-admins before rendering.
// requireAdmin() below is a second layer. The session is read at the top
// level (no Suspense), so the page blocks until it's known; opt out of
// instant-navigation validation for that.
export const instant = false;

// No `metadata` export: a page-specific <title> would also appear on the 404
// that non-admins get, and give the page away.

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const adminEmail = await requireAdmin();
  // Pairs are only read from the table into the response when asked for.
  const showPairs = (await searchParams).pairs === "1";
  const data = await getAdminOverview({ includePairs: showPairs });

  return (
    <AdminView
      data={data}
      adminEmail={adminEmail}
      showPairs={showPairs}
      footer={
        <form action={signOutUser}>
          <button type="submit" className={ui.quietLink}>
            Sign out
          </button>
        </form>
      }
    />
  );
}
