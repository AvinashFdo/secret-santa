import { Suspense } from "react";
import { notFound } from "next/navigation";
import { SecretSantaCard } from "@/components/secret-santa-card/SecretSantaCard";
import { getAssignmentForUser } from "@/lib/assignment";
import { revealPick } from "./actions";

export const metadata = { robots: { index: false, follow: false } };

export default function SantaPage({ params }: PageProps<"/santa/[token]">) {
  return (
    <Suspense>
      {params.then(({ token }) => (
        <Assignment token={token} />
      ))}
    </Suspense>
  );
}

async function Assignment({ token }: { token: string }) {
  const assignment = await getAssignmentForUser(token);
  if (!assignment) notFound();
  return (
    <SecretSantaCard
      token={token}
      employeeName={assignment.employeeName}
      initialReveal={assignment.reveal}
      onReveal={revealPick}
    />
  );
}
