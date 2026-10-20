import { signOutUser } from "@/app/auth-actions";
import ui from "./cardUi.module.css";

/** The small "Sign out" control shown under the card. Signs out and returns to /signin. */
export function SignOutButton() {
  return (
    <form action={signOutUser}>
      <button type="submit" className={ui.quietLink}>
        Sign out
      </button>
    </form>
  );
}
