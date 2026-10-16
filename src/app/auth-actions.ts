"use server";

import { signIn, signOut } from "@/auth";

export async function signInWithMicrosoft() {
  await signIn("microsoft-entra-id", { redirectTo: "/santa" });
}

/** Clears the session cookie and returns to the sign-in page. */
export async function signOutUser() {
  await signOut({ redirectTo: "/signin" });
}
