import NextAuth from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import { identityFromClaims, isAllowedSignIn } from "@/lib/auth/claims";
import { ENTRA_ORGANIZATIONS_ISSUER } from "@/lib/constants";

// Auth.js v5 with Microsoft Entra ID, multi-tenant via the /organizations
// authority. Auth.js re-discovers the issuer from the ID token's `tid` and
// validates `iss` against that tenant (see README → "Sign-in"); the signIn
// callback then restricts sign-in to our two tenants.
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    MicrosoftEntraID({
      clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID,
      clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
      issuer: ENTRA_ORGANIZATIONS_ISSUER,
      // Default is PKCE only; nonce also binds the ID token to this sign-in attempt.
      checks: ["pkce", "state", "nonce"],
      // Always show Microsoft's account picker. Our sign-out only clears our own
      // session cookie, and Microsoft would otherwise silently reuse the
      // browser's signed-in account, so a wrong account could never be swapped.
      // Deep-merged with the provider's defaults (scope is kept).
      authorization: { params: { prompt: "select_account" } },
      // Replaces the default, which fetches the Graph profile photo into the session.
      profile(claims) {
        return { id: claims.sub, name: claims.name, email: identityFromClaims(claims), image: null };
      },
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    // `profile` is the validated ID token's claims.
    signIn({ account, profile }) {
      return account?.provider === "microsoft-entra-id" && !!profile && isAllowedSignIn(profile);
    },
    jwt({ token, profile }) {
      // Only set at sign-in; the encrypted JWT is the source of identity after that.
      if (profile) token.email = identityFromClaims(profile);
      return token;
    },
    session({ session, token }) {
      session.user.email = typeof token.email === "string" ? token.email : "";
      return session;
    },
  },
});
