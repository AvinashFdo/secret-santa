import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { isAdminEmail } from "@/lib/auth/admins";
import { normalizeEmail } from "@/lib/auth/claims";
import { devFakeUserEmail } from "@/lib/auth/devFakeUser";

// Admin gate for /admin and /admin/* (page + browser CSV export).
//
// Runs before rendering so non-admins get a real 404 *status*. A notFound()
// inside the page can't do that with Cache Components: the root layout has
// already started streaming with a 200 by then. The page and route still call
// requireAdmin() as a second layer.
//
// Identity: the Auth.js session cookie (encrypted JWT, decrypted and
// expiry-checked by getToken), or DEV_FAKE_USER_EMAIL under `next dev` only,
// the same rule getCurrentUserEmail() uses. Read-only on purpose: unlike the
// auth() wrapper, this sets no cookies, so a refused request looks like any
// unknown URL.
export async function proxy(request: NextRequest) {
  if (isAdminEmail(devFakeUserEmail() ?? (await sessionEmail(request)))) return NextResponse.next();
  // Rewrite to a path with no route: Next renders its normal not-found page
  // with a 404 status, the same body as any unknown URL.
  return NextResponse.rewrite(new URL("/__not_found", request.url));
}

async function sessionEmail(request: NextRequest): Promise<string | null> {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;
  // Only the Cookie header: getToken would otherwise also accept a Bearer token.
  const req = { headers: { cookie: request.headers.get("cookie") ?? "" } };
  // HTTPS uses the "__Secure-" cookie name; behind a CDN the protocol seen here
  // may differ from the browser's, so accept either (both need AUTH_SECRET).
  for (const secureCookie of [true, false]) {
    const token = await getToken({ req, secret, secureCookie });
    if (token) return normalizeEmail(token.email);
  }
  return null;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
