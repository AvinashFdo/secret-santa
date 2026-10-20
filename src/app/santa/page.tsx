import { Suspense } from "react";
import ui from "@/components/card-ui/cardUi.module.css";
import { SignOutButton } from "@/components/card-ui/SignOutButton";
import { SecretSantaCard } from "@/components/secret-santa-card/SecretSantaCard";
import { getAssignmentForUser } from "@/lib/assignment";
import { getCurrentUserEmail } from "@/lib/auth/session";
import { revealPick } from "./actions";

export const metadata = { robots: { index: false, follow: false } };

export default function SantaPage() {
  // The session is read per request, so it streams in behind Suspense.
  return (
    <Suspense>
      <Assignment />
    </Suspense>
  );
}

async function Assignment() {
  // Redirects to /signin without a session.
  const assignment = await getAssignmentForUser();
  // Their own address from the session (cached per request), so they can
  // spot a wrong account.
  if (!assignment) return <NotOnList email={await getCurrentUserEmail()} />;
  return (
    <SecretSantaCard
      employeeName={assignment.employeeName}
      initialReveal={assignment.reveal}
      onReveal={revealPick}
      footer={<SignOutButton />}
    />
  );
}

function NotOnList({ email }: { email: string | null }) {
  return (
    <main className={ui.page}>
      <div style={{ textAlign: "center" }}>
        <p style={{ margin: 0, font: "italic 400 20px/1.5 var(--serif)", color: "oklch(0.92 0.025 82)" }}>
          You&apos;re not on the Secret Santa list.
        </p>
        {email && (
          <p style={{ margin: "6px 0 0", font: "400 14px/1.5 var(--sans)", color: "oklch(0.84 0.03 80)" }}>
            Signed in as <strong style={{ fontWeight: 600, color: "oklch(0.97 0.015 85)" }}>{email}</strong>
          </p>
        )}
        <p style={{ margin: "8px 0 0", font: "400 14px/1.5 var(--sans)", color: "oklch(0.84 0.03 80)" }}>
          Signed in with the wrong account? Sign out and try again.
        </p>
      </div>
      <SignOutButton />
    </main>
  );
}
