import { Suspense } from "react";
import ui from "@/components/card-ui/cardUi.module.css";
import { SecretSantaCard } from "@/components/secret-santa-card/SecretSantaCard";
import { getAssignmentForUser } from "@/lib/assignment";
import { signOutUser } from "@/app/auth-actions";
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

function NotOnList() {
  return (
    <main className={ui.page}>
      <p style={{ margin: 0, font: "italic 400 20px/1.5 var(--serif)", color: "oklch(0.92 0.025 82)", textAlign: "center" }}>
        You&apos;re not on the Secret Santa list.
      </p>
    </main>
  );
}
