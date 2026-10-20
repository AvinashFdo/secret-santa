import { Suspense } from "react";
import ui from "@/components/card-ui/cardUi.module.css";
import { SignOutButton } from "@/components/card-ui/SignOutButton";
import { SecretSantaCard } from "@/components/secret-santa-card/SecretSantaCard";
import { getAssignmentForUser } from "@/lib/assignment";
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
  if (!assignment) return <NotOnList />;
  return (
    <SecretSantaCard
      employeeName={assignment.employeeName}
      initialReveal={assignment.reveal}
      onReveal={revealPick}
      footer={<SignOutButton />}
    />
  );
}

function NotOnList() {
  return (
    <main className={ui.page}>
      <div style={{ textAlign: "center" }}>
        <p style={{ margin: 0, font: "italic 400 20px/1.5 var(--serif)", color: "oklch(0.92 0.025 82)" }}>
          You&apos;re not on the Secret Santa list.
        </p>
        <p style={{ margin: "8px 0 0", font: "400 14px/1.5 var(--sans)", color: "oklch(0.84 0.03 80)" }}>
          Signed in with the wrong account? Sign out and try again.
        </p>
      </div>
      <SignOutButton />
    </main>
  );
}
