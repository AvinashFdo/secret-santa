import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SignInCard } from "@/components/signin/SignInCard";
import { getCurrentUserEmail } from "@/lib/auth/session";
import { signInWithMicrosoft } from "@/app/auth-actions";

export const metadata = { title: "Sign in · Secret Santa", robots: { index: false, follow: false } };

export default function SignInPage({ searchParams }: PageProps<"/signin">) {
  return (
    <Suspense>
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}

async function SignIn({ searchParams }: Pick<PageProps<"/signin">, "searchParams">) {
  if (await getCurrentUserEmail()) redirect("/santa");
  const { error } = await searchParams;
  // Auth.js sends rejected sign-ins (wrong tenant / domain) here as ?error=AccessDenied.
  const message = !error
    ? null
    : error === "AccessDenied"
      ? "That account can't be used here. Sign in with your NEXT or NEXT Campus work account."
      : "Sign-in didn't work. Please try again.";
  return <SignInCard action={signInWithMicrosoft} message={message} />;
}
