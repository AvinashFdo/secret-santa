// Shared constants. Plain module (no "server-only") so scripts/seed.ts can use it too.

/** Entra ID tenants allowed to sign in, each mapped to the ONLY email domains
 *  it may use. Domains are matched exactly (the whole part after the @), so a
 *  domain is only valid together with its own tenant. */
export const TENANT_EMAIL_DOMAINS: Readonly<Record<string, readonly string[]>> = {
  // NEXT
  "a7cf7fea-aba1-434b-bb71-a2dba8ee2cfc": ["nexteducationgroup.com", "leadershiplab.me"],
  // NEXT Campus
  "68b3ba5d-fab9-4be9-af7a-d2032800fd0b": ["next.lk", "londonmet.next.lk"],
};

export const ALLOWED_TENANT_IDS: readonly string[] = Object.keys(TENANT_EMAIL_DOMAINS);

/** Every domain across all tenants (for checks with no tenant, e.g. the seed CSV). */
export const ALLOWED_EMAIL_DOMAINS: readonly string[] = Object.values(TENANT_EMAIL_DOMAINS).flat();

/** Multi-tenant ("work or school accounts in any directory") authority. The
 *  tenant allow-list above is what limits sign-in to our two directories.
 *  No trailing slash: Auth.js compares it exactly against Microsoft's metadata. */
export const ENTRA_ORGANIZATIONS_ISSUER = "https://login.microsoftonline.com/organizations/v2.0";

// ---- Revealed card text (change here only) ---------------------------------

/** Last line of the revealed card. */
export const GIFT_BUDGET_TEXT = "Gift budget: Rs.5000";

/** Heading above the recipient's wishes, when they shared at least one. */
export const WISHES_HEADING_TEXT = "Pick one of these wishes";

/** Shown instead of the wishes list when the recipient shared none. */
export const NO_WISHES_TEXT =
  "No wishes were shared. They would love to be surprised, so choose a gift you think they would enjoy.";

/** Number of baubles on the tree (see components/santa-tree). */
export const ORNAMENT_COUNT = 10;
