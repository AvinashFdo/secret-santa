"use client";

import { useState } from "react";

/** Copies emails as "a@x; b@y" for pasting into Outlook's To/Bcc field. */
export function CopyEmailsButton({ emails, className }: { emails: string[]; className?: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(emails.join("; "));
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 2500);
  };

  return (
    <button type="button" className={className} onClick={copy} disabled={emails.length === 0} aria-live="polite">
      {status === "copied"
        ? `Copied ${emails.length} email${emails.length === 1 ? "" : "s"}`
        : status === "failed"
          ? "Copy failed"
          : "Copy pending emails"}
    </button>
  );
}
